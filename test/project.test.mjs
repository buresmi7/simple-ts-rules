import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const root=resolve(import.meta.dirname,'..')
const cli='cli.mjs'
const standalone='standalone/simple-ts-rules.mjs'

function project(t,settings={}) {
  const cwd=mkdtempSync(join(tmpdir(),'simple-ts-project-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  function write(file,text) {
    mkdirSync(dirname(join(cwd,file)),{recursive:true})
    writeFileSync(join(cwd,file),text)
  }
  write('tsconfig.json',JSON.stringify({
    compilerOptions:{
      strict:true,skipLibCheck:true,target:'ES2022',module:'ESNext',moduleResolution:'Bundler',
      moduleDetection:'force',types:[],
      paths:{zod:[join(root,'node_modules/zod')],'@db/*':['./repository/*']},
    },
    simpleTsRules:settings,
  }))
  function run(bin,expected,...args) {
    const {status,stdout,stderr}=spawnSync(process.execPath,[join(root,bin),...args],{cwd,encoding:'utf8'})
    assert.equal(status,expected,stderr||stdout)
    return args.includes('--json')?JSON.parse(stdout):stdout+stderr
  }
  return {write,run}
}
const config=['--project','tsconfig.json']

test('before and after snippets on the validator page produce exactly the documented project findings',t=>{
  const {write,run}=project(t)
  write('repository/users.ts','export declare function loadUser(input:unknown): Promise<unknown>')
  write('types.ts',`import {z} from "zod"
    export const UserId = z.string().length(40).brand<"UserId">()
    export type UserId = z.output<typeof UserId>
    export const CorporateId = z.string().length(40).brand<"CorporateId">()
    export type CorporateId = z.output<typeof CorporateId>
    export const Lookup = z.strictObject({userId:UserId,corporateId:CorporateId})
    export type Lookup = z.output<typeof Lookup>
    export type User = {id:UserId}
    export type Result<T,E> = {ok:true,value:T}|{ok:false,error:E}
    export type Ports = {loadUser(input:Lookup):Promise<unknown>}
    export declare const userId:UserId, corporateId:CorporateId
    export declare function save():Promise<Result<UserId,"Error">>`)
  const html=readFileSync(join(root,'docs/validator.html'),'utf8')
  const expected=[]
  const examples=[...html.matchAll(/data-project="(RT\d+)" data-layer="(\w+)">([\s\S]*?)<\/div>\s*<p>/g)]
  assert.deepEqual(examples.map(x=>x[1]),['RT201','RT202','RT203','RT204','RT205','RT301','RT302'])
  for (const [,code,layer,body] of examples) {
    const blocks=[...body.matchAll(/<strong>(.*?)<\/strong><pre><code>([\s\S]*?)<\/code><\/pre>/g)]
    assert.deepEqual(blocks.map(x=>x[1]),['Špatně','Lépe'])
    for (const [index,[,,snippet]] of blocks.entries()) {
      const file=layer+'/'+code+'-'+index+'.ts'
      const text=snippet.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
      write(file,'import {UserId,CorporateId,Lookup,User,Result,Ports,userId,corporateId,save} from "../types"\n'+text)
      if (index===0) {
        expected.push(file+':'+code)
        if (['RT201','RT202'].includes(code)) expected.push(file+':'+code)
      }
    }
  }
  const args=['check','--json',...config]
  const data=run(cli,1,...args)
  assert.deepEqual(data.issues.map(x=>x.file+':'+x.code).sort(),expected.sort())
  assert.equal(data.score.achieved,3)
  assert.equal(data.project.total,expected.length)
  assert.deepEqual(run(standalone,1,...args),data)
})

test('custom layers, aliases, SDK, HTTP, brands, Zod and Result checks are scoped',t=>{
  const {write,run}=project(t,{layers:{domain:'src/model',application:'src/service'},sdkModules:['@vendor/sdk'],idFields:['currency']})
  write('repository/users.ts','export const read = () => 1')
  write('barrel.ts','export { read } from "@db/users"')
  write('vendor.d.ts','declare module "@vendor/sdk" {export const call: () => void}')
  write('src/model/violations.ts',`import {read} from "@db/users"
    import {read as again} from "../../barrel"
    import {call} from "@vendor/sdk"
    type Value = string
    type Params = {currency:Value, userId?:string, name:string}
    export const broken = () => ({status:403,body:{}})
    async function dynamic(path:string) { return import(path) }
    const statuses = {Missing:404} satisfies Record<"Missing"|"Invalid",number>`)
  write('src/service/save.ts',`declare function save():Promise<{ok:true,value:string}|{ok:false,error:string}>
    void save()
    const result = save()`)
  write('schemas/request.ts',`import {z} from 'zod'
    export const Query = z.object({userId:z.string()})`)
  write('api/input.ts',`import {z} from 'zod'
    const fake={parse: (arg: string) => arg}
    function fakeSchema(raw:string){return fake.parse(raw)}
    function leak(body:unknown){const result=z.string().safeParse(body); return result.success ? body : null}
    function ignored(payload:unknown){const input=z.string().parse(payload); return true}
    function valid(raw:unknown){return z.string().parse(raw)}
    function unparsed(req:{body:string}) {return req.body}
    function handler(request:{body:unknown}) {return z.string().safeParse(request.body)}
    function generate(){return {statusCode:404}}`)
  write('external-api-connectors/ok.ts',`import {call} from "@vendor/sdk"
    const readStatus = (res:{status:number})=>res.status`)
  const report=run(cli,0,'report','--json',...config)
  assert.deepEqual(report.issues.map(i=>i.code).sort(),
    ['RT201','RT202','RT202','RT202','RT203','RT203','RT203','RT203','RT204','RT205','RT205','RT205','RT205','RT301','RT302'])
  assert(report.issues.every(i=>i.line>0 && i.column>0))
  assert.equal(report.project.layers.domain,1)
  assert.match(report.issues.find(i=>i.code==='RT201').message,/TS1360/)
  const clean=run(cli,0,'check','--json',...config,'external-api-connectors')
  assert.equal(clean.files,1)
})

test('project baseline tolerates a line move, rejects new debt and never persists source',t=>{
  const {write,run}=project(t)
  const code='function query(userId:string) { return "private-data" }'
  write('application/query.ts',code)
  run(cli,0,'baseline','debt.json',...config)
  write('application/query.ts','\n'+code+'\nfunction other(userId:string) {}')
  const data=run(standalone,1,'check','--json','--baseline','debt.json',...config)
  assert.equal(data.known,1)
  assert.deepEqual(data.issues.map(i=>[i.line,i.code]),[[3,'RT202']])
  assert.doesNotMatch(JSON.stringify(data),/private-data/)
  write('application/query.ts','\n'+code)
  run(cli,0,'check','--baseline','debt.json',...config)
  write('outside.ts','let ok=1')
  write('tsconfig.json','{"files":["application/query.ts"]}')
  assert.match(run(cli,2,'check',...config,'outside.ts'),/mezi zdroji projektu/)
  write('tsconfig.json','{ "simpleTsRules":{"layers":{"typo":"api"}} }')
  assert.match(run(cli,2,'check',...config),/layers.typo/)
  assert.match(run(cli,2,'check','--project','missing.json'),/TS5083/)
})

test('validate named request fields once and reject subsequent use of their raw values',t=>{
  const {write,run}=project(t)
  write('api/input.ts',`import {z} from 'zod'
    function named(req:{body:unknown}) {const raw=req.body; return z.string().parse(raw)}
    function leak(req:{body:unknown}) {const raw=req.body; const body=z.string().parse(raw); return {body,raw}}
    function missing(req:{query:string}) {const value=req.query; return value}
    function renamed(req:{params:unknown}) {const body=z.string().parse(req.params); return body}`)
  const data=run(cli,1,'check','--json',...config)
  assert.deepEqual(data.issues.map(i=>[i.code,i.line]),[['RT205',3],['RT205',4]])
})
