// A discriminated union with both cases. A type alias merely named Result is insufficient.
export function isResult(checker,type,at) {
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
