// Deliberately syntactic. The type-aware rules are separate ESLint listeners.
export const policies = {
  ThrowStatement:['RT101','Místo throw vrať chybovou větev Result.'],
  TryStatement:['RT102','Přesuň zachycení výjimky do adaptéru a vrať Result.'],
  TSAnyKeyword:['RT103','Nahraď explicitní any konkrétním typem nebo unknown s validací.'],
  TSNonNullExpression:['RT104','Před použitím ověř, že hodnota existuje.'],
  CallExpression:['RT105','Přímé volání console vyžaduje kontrolu výstupu. Použij projektový logger.'],
  TSAsExpression:['RT106','Typové tvrzení neověří data. Zuž typ nebo ověř vstup.'],
  TSTypeAssertion:['RT106','Typové tvrzení neověří data. Zuž typ nebo ověř vstup.'],
}

export function finding(node) {
  if (!Object.hasOwn(policies,node.type)) return
  if ((node.type==='TSAsExpression' || node.type==='TSTypeAssertion') &&
      node.typeAnnotation?.typeName?.name==='const') return
  if (node.type==='CallExpression') {
    const target=node.callee
    if (target.type!=='MemberExpression' || target.object.type!=='Identifier' ||
        target.object.name!=='console') return
  }
  return policies[node.type]
}

export function audit(program) {
  const issues=[]
  function visit(node,scope,ifDepth=0,ternary=0,parentKind,key) {
    if (!node || typeof node.type!=='string') return
    if (['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(node.type)) {
      ifDepth=0
      ternary=0
      scope+='/'+(node.id?.name ?? '<fn>')
    }
    if (['ClassDeclaration','VariableDeclarator'].includes(node.type)) scope+='/'+(node.id?.name ?? '<decl>')
    if (node.type==='MethodDefinition') scope+='/'+(node.key?.name ?? '<method>')
    const add=(code,message)=>issues.push({code,message,node,scope})
    const issue=finding(node)
    if (issue) add(...issue)
    if (node.type==='IfStatement') {
      if (!(parentKind==='IfStatement' && key==='alternate')) ifDepth++
      if (ifDepth===3 && !(parentKind==='IfStatement' && key==='alternate'))
        add('RT107','Zkrať vnořené podmínky pomocí časného návratu.')
    }
    if (node.type==='ConditionalExpression' && ++ternary===2)
      add('RT108','Rozděl vnořený ternární výraz na jednoduché větve.')
    for (const [k,v] of Object.entries(node)) {
      if (['parent','loc','tokens','comments'].includes(k)) continue
      const next=child=>visit(child,scope,ifDepth,ternary,node.type,k)
      if (Array.isArray(v)) v.forEach(next)
      else if (v && typeof v==='object') next(v)
    }
  }
  for (const node of program.comments??[]) {
    if (/^\s*\/?\s*@ts-(ignore|nocheck)\b/.test(node.value))
      issues.push({code:'RT109',message:'Prověř potlačenou kontrolu typu.',node,scope:'comments'})
  }
  const pos=node=>node.range?.[0]??node.start
  visit(program,'')
  return issues.sort((a,b)=>pos(a.node)-pos(b.node))
}
