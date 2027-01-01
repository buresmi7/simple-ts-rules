import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { audit } from '../audit.mjs'
import { parseTS } from '../parser.mjs'
import { createBaseline, compareBaseline } from '../baseline.mjs'

const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url))
const run=(cwd,...args)=>spawnSync(process.execPath,[cli,...args],{cwd,encoding:'utf8'})
function workspace(t) {
  const dir=mkdtempSync(join(tmpdir(),'simple-ts-rules-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}
const findings=(code,file='f.ts')=>audit(parseTS(code)).map(issue=>({file,issue}))

test('TSX and strings are parsed as syntax, not matched by words',()=>{
  const src='const X=()=> <span title="throw any console.log()">{x!}</span> // try'
  assert.deepEqual(audit(parseTS(src,'x.tsx')).map(i=>i.code),['RT104'])
  const code='try{console.log(a as any)}catch{throw a!}'
  assert.deepEqual(audit(parseTS(code)).map(x=>x.code),['RT102','RT105','RT106','RT103','RT101','RT104'])
})
test('baseline survives line movement, detects added copies, changes of scope and file, counts removals',()=>{
  const old='function a(){throw Error("x")}'
  const baseline=createBaseline(findings(old))
  assert.equal(compareBaseline(findings('// note\n\n'+old),baseline).known,1)
  assert.equal(compareBaseline(findings(old.replace('a()','b()')),baseline).fresh.length,1)
  assert.equal(compareBaseline(findings(old,'other.ts'),baseline).fresh.length,1)
  assert.equal(compareBaseline(findings(old.replace('x','y')),baseline).fresh.length,1)
  assert.equal(compareBaseline(findings(old.replace('}', ';throw Error("x")}')),baseline).fresh.length,1)
  assert.equal(compareBaseline([],baseline).unused,1)
  assert.throws(()=>compareBaseline([],{version:1,counts:{x:-1}}))
})

test('CLI only suppresses old audit findings. Diagnostics and baseline contain no source text',t=>{
  const dir=workspace(t)
  const src=join(dir,'a.ts')
  const note='do-not-log-this'
  const code='function a(){ throw Error("'+note+'") }'
  writeFileSync(src,code)
  assert.equal(run(dir,'baseline','debt.json','--level','3','.').status,0)
  assert.equal(run(dir,'baseline','debt.json','--level','3','.').status,2)
  assert.equal(readFileSync(join(dir,'debt.json'),'utf8').includes(note),false)
  assert.equal(run(dir,'check','--level','3','--baseline','debt.json','.').status,0)
  writeFileSync(src,code+'\nfunction b(x:any){ return x }')
  const r=run(dir,'check','--json','--level','3','--baseline','debt.json','.','a.ts')
  assert.equal(r.status,1)
  assert.equal(r.stdout.includes(note),false)
  const d=JSON.parse(r.stdout)
  assert.equal(d.files,1)
  assert.equal(d.known,1)
  assert.equal(d.score.achieved,0)
  assert.equal(d.score.total,2)
  assert.deepEqual(d.issues.map(i=>[i.line,i.code]),[[2,'RT103']])
})
test('No inspected module is executed',t=>{
  const dir=workspace(t)
  writeFileSync(join(dir,'a.ts'),'import {writeFileSync} from "node:fs";writeFileSync("bad","oops")')
  assert.equal(run(dir,'check','.').status,0)
  assert.equal(existsSync(join(dir,'bad')),false)
})
test('empty scans, explicit generated files, invalid syntax, option typos and missing inputs fail closed',t=>{
  const dir=workspace(t)
  writeFileSync(join(dir,'x.generated.ts'),'throw Error()')
  assert.equal(run(dir,'check','.').status,2)
  assert.equal(run(dir,'check','x.generated.ts').status,2)
  writeFileSync(join(dir,'bad.ts'),'const x = ')
  assert.equal(run(dir,'check','.').status,2)
  assert.equal(run(dir,'check','--bl','bad.ts').status,2)
  assert.equal(run(dir,'check','missing.ts').status,2)
})
