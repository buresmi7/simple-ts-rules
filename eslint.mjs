// Optional flat-config plugin. Reuse the parser and the TS Program owned by ESLint.
import { policies } from './audit.mjs'

const rule=create=>({meta:{type:'problem',schema:[]},create})
const syntax=kind=>rule(context=>({
  [kind](node) {
    const [code,message]=policies[kind]
    context.report({node,message:code+' '+message})
  },
}))

function typed(context) {
  const services=context.sourceCode.parserServices
  const checker=services?.program?.getTypeChecker()
  if (!checker || !services.esTreeNodeToTSNodeMap)
    throw Error('Simple Rules for TypeScript potřebuje typescript-eslint s parserOptions.projectService pro typová pravidla.')
  const tsNode=node=>services.esTreeNodeToTSNodeMap.get(node)

  // A discriminated union with both cases. A type alias merely named Result is insufficient.
  function result(type,at) {
    const value=checker.getAwaitedType(type)
    if (!value?.isUnion()) return false
    const tags=new Set()
    for (const part of value.types) {
      const field=k=>checker.getPropertyOfType(part,k)
      const required=s=>s && !s.getDeclarations()?.some(d=>d.questionToken)
      const ok=field('ok')
      if (!required(ok)) return false
      const tag=checker.typeToString(checker.getTypeOfSymbolAtLocation(ok,at))
      if (tag!=='true' && tag!=='false') return false
      if (!required(field(tag==='true'?'value':'error'))) return false
      tags.add(tag)
    }
    return tags.size===2
  }
  return {
    resultOf(fn) {
      const ts=tsNode(fn)
      const signature=checker.getSignatureFromDeclaration(ts)
      return signature && result(checker.getReturnTypeOfSignature(signature),ts)
    },
    expression(node) {
      const ts=tsNode(node)
      return result(checker.getTypeAtLocation(ts),ts)
    },
  }
}

const requireResult=rule(context=>{
  const types=typed(context)
  function check(fn) {
    if (!fn?.body || !['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(fn.type)) return
    if (!types.resultOf(fn))
      context.report({node:fn.id??fn,message:'RT301 Exportovaná doménová funkce má vracet Result nebo Promise<Result> s větvemi ok, value a error.'})
  }
  function inspect(node) {
    const d=node.declaration
    if (d?.type==='VariableDeclaration') for (const item of d.declarations) check(item.init)
    else check(d)
  }
  return {ExportNamedDeclaration:inspect,ExportDefaultDeclaration:inspect}
})

const noDiscarded=rule(context=>{
  const types=typed(context)
  return {
    ExpressionStatement(node) {
      let expr=node.expression
      while (expr.type==='UnaryExpression' && expr.operator==='void' ||
             ['AwaitExpression','ChainExpression','TSAsExpression','TSTypeAssertion','TSNonNullExpression'].includes(expr.type))
        expr=expr.argument??expr.expression
      if (expr.type==='CallExpression' && types.expression(expr))
        context.report({node:expr,message:'RT302 Volání zahazuje Result. Vyhodnoť obě větve nebo výsledek předej volajícímu.'})
    },
  }
})

export default {
  meta:{name:'simple-ts-rules',version:'0.2.0'},
  rules:{
    'no-throw':syntax('ThrowStatement'),
    'no-try':syntax('TryStatement'),
    'require-result':requireResult,
    'no-discarded-result':noDiscarded,
  },
}
