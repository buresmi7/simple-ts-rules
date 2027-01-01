export const levels=[
  {number:1,name:'Typy',codes:['RT103','RT104','RT109']},
  {number:2,name:'Čitelnost',codes:['RT106','RT107','RT108']},
  {number:3,name:'Doména',codes:['RT101','RT102','RT105']},
]
export const levelOf=Object.fromEntries(levels.flatMap(l=>l.codes.map(code=>[code,l.number])))

// Always rate the actual code. The baseline only affects the CI decision.
export function rating(findings) {
  const counts=Object.fromEntries(Object.keys(levelOf).map(code=>[code,0]))
  let achieved=levels.length
  for (const {code} of findings) {
    if (!Object.hasOwn(levelOf,code)) throw Error('Nezařazené pravidlo '+code)
    counts[code]++
    achieved=Math.min(achieved,levelOf[code]-1)
  }
  return {achieved,counts,total:findings.length}
}
