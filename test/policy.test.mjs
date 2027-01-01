import test from 'node:test'
import assert from 'node:assert/strict'
import { inspect } from '../web/analyze.mjs'
import { readFileSync } from 'node:fs'
import { levels,levelOf } from '../levels.mjs'
import { rules,explain } from '../rules.mjs'
import { accountId } from '../examples/app/use-case.ts'
import { loadAccount } from '../examples/app/adapters/load-account.ts'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const run=(...args)=>spawnSync(process.execPath,['cli.mjs',...args],{cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8'})
const check=code=>inspect(code,'TS',3)
const names=code=>check(code).issues.map(i=>i.code)
test('all nine syntax checks have actionable documentation and a single level',()=>{
  const snippets={
    RT101:'throw Error()',RT102:'try {} catch {}',RT103:'let a:any',RT104:'a!.b',
    RT105:'console.warn(0)',RT106:'x as string',RT107:'if(a) if(b) if(c) run()',
    RT108:'a ? b ? 2 : 3 : 1',RT109:'// @ts-ignore\nconst x = 1',
  }
  assert.equal(levels.flatMap(l=>l.codes).length,9)
  for(const [code,input] of Object.entries(snippets)) {
    assert.equal(check(input).achieved,levelOf[code]-1,code)
    assert.deepEqual(names(input),[code])
    assert.ok(explain(code).includes(rules[code][2]))
  }
  assert.throws(()=>explain('__proto__'))
})
test('new scope resets nesting. else-if chains, as const and safe negation remain valid',()=>{
  for (const code of ['if(a) {} else if(b) {} else if(c) {}',
      'if(a) if(b) { const go=()=>{if(c) run()} }','const a=1 as const','const b=!a',
      'const a=2 satisfies number','const c="// @ts-ignore"','// @ts-expect-error\nconst c=2'])
    assert.deepEqual(names(code),[],code)
  assert.deepEqual(names('<string>data'),['RT106'])
  assert.deepEqual(names('// @ts-nocheck\nconst a=4'),['RT109'])
})
test('report measures the whole file even for an easier target',()=>{
  const result=inspect('throw new Error()','TS',2)
  assert.equal(result.achieved,2)
  assert.deepEqual(result.issues,[])
  assert.equal(result.total,1)
  assert.equal(check('let a=1').achieved,3)
  assert.equal(check(' ').empty,true)
  assert.equal(check('let =').parseError,true)
  assert.equal(check('0'.repeat(80001)).tooLong,true)
})
test('matching CLI, browser and standalone assessments across all sample modules',()=>{
  const args=['report','--json','examples/legacy']
  const result=run(...args)
  assert.equal(result.status,0)
  const data=JSON.parse(result.stdout)
  const bin=spawnSync(process.execPath,['standalone/simple-ts-rules.mjs',...args],{cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8'})
  assert.equal(bin.status,0)
  assert.deepEqual(JSON.parse(bin.stdout),data)
  assert.equal(data.files,4)
  for (const row of data.perFile) {
    const source=readFileSync(new URL('../'+row.file,import.meta.url),'utf8')
    const result=inspect(source,row.file.endsWith('.tsx')?'TSX':'TS',3)
    assert.equal(result.achieved,row.achieved)
    assert.deepEqual(result.counts,row.counts)
  }
})
test('check gates, report only measures and the CLI explains each rule',()=>{
  assert.equal(run('check','--level','1','examples/legacy/branch.ts').status,0)
  assert.equal(run('check','--level','2','examples/legacy/branch.ts').status,1)
  assert.equal(run('check','--level','4','examples/legacy/branch.ts').status,2)
  assert.match(run('explain','RT106').stdout,/as const/)
  assert.equal(run('explain','nonsense').status,2)
})
test('account adapter handles missing, invalid and unavailable accounts without echoing data',async()=>{
  const account={id:'123',email:'secret@example.invalid'}
  assert.deepEqual(await accountId(async()=>account),{ok:true,value:'123'})
  assert.deepEqual(await accountId(async()=>null),{ok:false,error:'Missing'})
  assert.deepEqual(await accountId(async()=>({...account,email:'bad'})),{ok:false,error:'InvalidData'})
  assert.deepEqual(await accountId(async()=>{throw Error(account.email)}),{ok:false,error:'Unavailable'})
  const result=await loadAccount(async()=>account)
  assert.equal(JSON.parse(JSON.stringify(result.value)).email,'[REDACTED]')
  assert.equal(String(result.value.email),'[REDACTED]')
  assert.equal(account.email,'secret@example.invalid')
})
