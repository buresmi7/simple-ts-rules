import { rules } from './rules.mjs'
import { isResult } from './result-type.mjs'

const allowed={
  domain:['domain','schemas'],
  application:['application','domain','schemas'],
  schemas:['schemas'],
  api:['api','application','domain','schemas'],
  repository:['repository','application','domain','schemas'],
  connectors:['connectors','application','domain','schemas'],
}
const adapters=['repository','connectors']
const clients=['@aws-sdk','aws-sdk','@prisma/client','pg','mysql2','mongodb','axios','node:http','node:https','undici']
const http=['http-errors','express','fastify','@nestjs/common','@hapi/boom']
const matches=(list,name)=>list.some(prefix=>name===prefix || name.startsWith(prefix+'/'))

function imports({ts,checker,layer,layerOf,sdkModules},report) {
  function dependency(spec,bindings=[]) {
    if (!ts.isStringLiteralLike(spec)) return report('RT203',spec)
    const name=spec.text
    if (layer!=='api' && matches(http,name)) return report('RT204',spec)
    if (!adapters.includes(layer) && (matches(clients,name)||matches(sdkModules,name))) return report('RT203',spec)
    // Resolve the module and named exports. A barrel can be outside the mapped layers.
    for (const token of [spec,...bindings]) {
      let symbol=checker.getSymbolAtLocation(token)
      if (symbol?.flags & ts.SymbolFlags.Alias) symbol=checker.getAliasedSymbol(symbol)
      for (const d of symbol?.declarations??[]) {
        const to=layerOf(d.getSourceFile().fileName)
        if (to && !allowed[layer].includes(to)) return report('RT203',spec,layer+' → '+to)
      }
    }
  }
  return node=>{
    if (ts.isImportDeclaration(node)) {
      const clause=node.importClause
      const names=clause?.namedBindings?.elements?.map(e=>e.name)??[]
      if (clause?.name) names.push(clause.name)
      dependency(node.moduleSpecifier,names)
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      dependency(node.moduleSpecifier,node.exportClause?.elements?.map(e=>e.name))
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      dependency(node.argument.literal)
    } else if (ts.isExternalModuleReference(node)) {
      dependency(node.expression)
    } else if (ts.isCallExpression(node)) {
      const fn=node.expression
      if (node.arguments.length && (fn.kind===ts.SyntaxKind.ImportKeyword || ts.isIdentifier(fn) && fn.text==='require'))
        dependency(node.arguments[0])
      if (!adapters.includes(layer) && ts.isIdentifier(fn) && fn.text==='fetch' &&
          checker.getSymbolAtLocation(fn)?.declarations?.some(d=>d.getSourceFile().isDeclarationFile))
        report('RT203',fn)
    }
  }
}

function httpResponse(ts,node) {
  if (ts.isPropertyAssignment(node)) {
    if (node.name.text==='statusCode') return true
    if (node.name.text==='status' && (node.parent.properties.some(p=>p.name?.text==='body') ||
        ts.isNumericLiteral(node.initializer) && /^[1-5]\d{2}$/.test(node.initializer.text))) return true
  }
  if (ts.isNewExpression(node)) return ['Response','HttpException','HttpError'].includes(node.expression.text)
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    const {name,expression}=node.expression
    return ['res','response','reply'].includes(expression.text) && ['status','sendStatus','code'].includes(name.text)
  }
  return false
}

function identifiers({ts,checker,idFields},report) {
  const id=name=>name && (/^(id|ID)$|Id$|[a-z]ID$|_id$/.test(name) || idFields.has(name))
  function check(name,type,node) {
    if (!id(name)) return
    const base=checker.getNonNullableType(type)
    // A brand is narrower than its primitive. Look through aliases and optional fields.
    if (checker.isTypeAssignableTo(checker.getStringType(),base) ||
        checker.isTypeAssignableTo(checker.getNumberType(),base)) report('RT202',node,name,[name,node.parent.getText()])
  }
  return node=>{
    if (!node.name?.text) return
    const name=node.name.text
    if (ts.isParameter(node) || ts.isPropertySignature(node) || ts.isPropertyDeclaration(node) ||
        ts.isTypeAliasDeclaration(node) || ts.isVariableDeclaration(node)) {
      const type=checker.getTypeAtLocation(node)
      const zod=type.getProperty('_zod')
      const output=zod && checker.getTypeOfSymbolAtLocation(zod,node).getProperty('output')
      check(name,output?checker.getTypeOfSymbolAtLocation(output,node):type,node.name)
      if (output && ts.isVariableDeclaration(node)) {
        const data=checker.getTypeOfSymbolAtLocation(output,node)
        for (const field of data.getProperties()) {
          if (id(field.name)) check(field.name,checker.getTypeOfSymbolAtLocation(field,node),node.name)
        }
      }
    }
    if (ts.isFunctionLike(node) && id(name)) {
      const signature=checker.getSignatureFromDeclaration(node)
      if (signature) check(name,checker.getAwaitedType(signature.getReturnType())??signature.getReturnType(),node.name)
    }
  }
}

// Track symbols rather than matching the text of a call or the spelling of a schema.
function boundary({ts,checker},report) {
  const pending=new Map()
  const used=new Set()
  const refs=[]

  function requestField(node) {
    return node && ts.isPropertyAccessExpression(node) && ['req','request'].includes(node.expression.text) &&
      ['body','params','query'].includes(node.name.text)
  }
  function zodCall(node) {
    if (!node || !ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return false
    const method=node.expression.name
    if (!['parse','safeParse','parseAsync','safeParseAsync'].includes(method.text)) return false
    return checker.getSymbolAtLocation(method)?.declarations?.some(d=>
      /[/\\]node_modules[/\\]zod[/\\]/.test(d.getSourceFile().fileName))
  }
  function parsed(ref) {
    let value=ref
    while (ts.isParenthesizedExpression(value.parent)) value=value.parent
    const call=value.parent
    if (!zodCall(call) || call.arguments[0]!==value) return false
    value=call
    while (ts.isAwaitExpression(value.parent) || ts.isParenthesizedExpression(value.parent)) value=value.parent
    if (ts.isExpressionStatement(value.parent) || ts.isVoidExpression(value.parent)) return false
    if (ts.isVariableDeclaration(value.parent) && ts.isIdentifier(value.parent.name)) {
      return used.has(checker.getSymbolAtLocation(value.parent.name))
    }
    return true
  }
  function register(node) {
    if (!ts.isIdentifier(node.name)) return
    let init=node.initializer
    while (init && (ts.isAwaitExpression(init) || ts.isParenthesizedExpression(init))) init=init.expression
    if (zodCall(init)) return
    const type=checker.getTypeAtLocation(node)
    if (requestField(init) || type.flags & (ts.TypeFlags.Unknown|ts.TypeFlags.Any) || /^(raw|body|payload)$/.test(node.name.text)) {
      pending.set(checker.getSymbolAtLocation(node.name),{name:node.name,validated:false})
    }
  }
  function visit(node) {
    if (ts.isParameter(node) && node.parent.body || ts.isVariableDeclaration(node) && !ts.isCatchClause(node.parent))
      register(node)
    if (requestField(node)) {
      // For "const raw = req.body", follow raw instead of reporting the read twice.
      let value=node
      while (ts.isParenthesizedExpression(value.parent)) value=value.parent
      if (!ts.isVariableDeclaration(value.parent) || !ts.isIdentifier(value.parent.name)) refs.push([null,node])
    }
    if (!ts.isIdentifier(node) || node.parent.name===node && !ts.isShorthandPropertyAssignment(node.parent)) return
    const symbol=ts.isShorthandPropertyAssignment(node.parent)
      ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node)
    if (!symbol) return
    used.add(symbol)
    if (pending.has(symbol)) refs.push([pending.get(symbol),node])
  }
  function finish() {
    for (const [input,node] of refs) {
      if (!input) {
        if (!parsed(node)) report('RT205',node)
        continue
      }
      const p=node.parent
      if (ts.isBinaryExpression(p) && p.left===node &&
          (p.operatorToken.kind===ts.SyntaxKind.EqualsToken || p.right.kind===ts.SyntaxKind.NullKeyword &&
           [ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(p.operatorToken.kind))) continue
      if (parsed(node)) input.validated=true
      else input.unsafe??=node
    }
    for (const {name,unsafe,validated} of pending.values())
      if (!validated || unsafe) report('RT205',unsafe??name,name.text)
  }
  return {visit,finish}
}

function results({ts,checker,layer},node,report) {
  if (ts.isExpressionStatement(node)) {
    let expr=node.expression
    while (ts.isVoidExpression(expr) || ts.isAwaitExpression(expr) || ts.isParenthesizedExpression(expr) ||
           ts.isAsExpression(expr) || ts.isTypeAssertionExpression(expr) || ts.isNonNullExpression(expr)) expr=expr.expression
    if (ts.isCallExpression(expr) && isResult(checker,checker.getTypeAtLocation(expr),expr)) report('RT302',expr)
  }
  if (layer!=='domain' || !node.body ||
      !(ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node))) return
  const owner=ts.isVariableDeclaration(node.parent)?node.parent.parent.parent:node
  if (!owner.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword) && !ts.isExportAssignment(node.parent)) return
  const signature=checker.getSignatureFromDeclaration(node)
  if (signature && !isResult(checker,signature.getReturnType(),node)) report('RT301',node.name??node)
}

export function checkFile(context) {
  const {ts,program,source,layer}=context
  const issues=[]
  function report(code,at,detail='',identity=detail) {
    const {line,character}=source.getLineAndCharacterOfPosition(at.getStart(source))
    const scope=[]
    for (let p=at.parent;p;p=p.parent) {
      if (p.name?.text) scope.push(p.name.text)
    }
    const node={text:at.getText(source),identity,loc:{start:{line:line+1,column:character}}}
    const message=(detail?detail+' · ':'')+rules[code][2]
    issues.push({code,scope,node,message})
  }
  for (const diagnostic of [...program.getSyntacticDiagnostics(source),...program.getSemanticDiagnostics(source)]) {
    const token=ts.getTokenAtPosition(source,diagnostic.start??0)
    report('RT201',token,'TS'+diagnostic.code,[diagnostic.code,token.parent.getText(source),diagnostic.messageText])
  }
  const checkImport=allowed[layer] && imports(context,report)
  const checkId=['domain','application','schemas'].includes(layer) && identifiers(context,report)
  const input=(layer==='api'||adapters.includes(layer)) && boundary(context,report)
  function visit(node) {
    if (checkImport) {
      checkImport(node)
      if (layer!=='api' && httpResponse(ts,node)) report('RT204',node)
    }
    if (checkId) checkId(node)
    if (input) input.visit(node)
    results(context,node,report)
    ts.forEachChild(node,visit)
  }
  visit(source)
  if (input) input.finish()
  return issues
}
