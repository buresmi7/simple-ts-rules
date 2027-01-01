import { createHash } from 'node:crypto'

// Fingerprint the reported syntax inside its scope. Moving lines does not reset a finding.
// Only a digest and its multiplicity are persisted. No snippets, values or absolute paths.
function fingerprint(file,issue) {
  const data=JSON.stringify([file,issue.scope,issue.code,issue.node],(k,v)=>{
    if (['start','end','loc','range','extra','parent'].includes(k)) return
    if (typeof v==='bigint') return v+'n'
    return v
  })
  return createHash('sha256').update(data).digest('hex')
}

export function createBaseline(findings) {
  const counts={}
  for (const {file,issue} of findings) {
    const id=fingerprint(file,issue)
    counts[id]=(counts[id]??0)+1
  }
  return {version:1,counts}
}

export function compareBaseline(findings,baseline) {
  const counts=baseline?.counts
  if (baseline?.version!==1 || !counts || typeof counts!=='object' || Array.isArray(counts) ||
      !Object.entries(counts).every(([k,n])=>/^[a-f0-9]{64}$/.test(k) && Number.isSafeInteger(n) && n>0))
    throw Error('Neplatný formát baseline.')
  const left=new Map(Object.entries(counts))
  const fresh=findings.filter(({file,issue})=>{
    const id=fingerprint(file,issue)
    const n=left.get(id)??0
    if (!n) return true
    left.set(id,n-1)
    return false
  })
  return {fresh,known:findings.length-fresh.length,unused:[...left.values()].reduce((a,b)=>a+b,0)}
}
