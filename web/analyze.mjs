import { parseTS } from '../parser.mjs'
import { audit } from '../audit.mjs'
import { rating,levelOf } from '../levels.mjs'

export function inspect(source,format,target) {
  if (!source.trim()) return {empty:true}
  if (source.length>80000) return {tooLong:true}
  try {
    const ast=parseTS(source,format==='TSX'?'editor.tsx':'editor.ts')
    if (!ast.body.length && !ast.comments?.length) return {empty:true}
    const all=audit(ast)
    const issues=all.filter(x=>levelOf[x.code]<=target).map(({node,code,message})=>({
      code,message,line:node.loc.start.line,column:node.loc.start.column+1,
      start:node.range?.[0]??node.start,end:node.range?.[1]??node.end,
    }))
    return {...rating(all),issues}
  } catch(e) {
    return {parseError:true,issues:[{code:'RT001',line:e.loc?.line??1,column:(e.loc?.column??0)+1,
      start:e.pos??0,end:(e.pos??0)+1,message:'Zkontroluj syntaxi a volbu TS nebo TSX.'}]}
  }
}
