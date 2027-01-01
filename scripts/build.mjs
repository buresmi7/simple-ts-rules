import {existsSync, readFileSync, writeFileSync, chmodSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'

const read=file=>readFileSync(file,'utf8').trim()
const samples={
  before:['legacy/find.ts','find-account.ts','3'],
  after:['app/domain/find-account.ts','find-account.ts','3'],
  branch:['legacy/branch.ts','permission.ts','2'],
  tsx:['legacy/account.tsx','account.tsx','2'],
}
const examples=Object.fromEntries(Object.entries(samples).map(([key,[path,name,level]])=>
  [key,{name,level,code:read('examples/'+path),format:path.endsWith('tsx')?'TSX':'TS'}]))
const license=read('node_modules/@babel/parser/LICENSE')
const version=JSON.parse(read('node_modules/@babel/parser/package.json')).version
const notice='/* Includes @babel/parser '+version+'\n'+license+'\n*/\n'
const esbuild=resolve('node_modules/.bin/esbuild')
const args=['--bundle','--preserve-symlinks','--charset=utf8','--minify','--legal-comments=inline']
function bundle(file,extra,source) {
  const cmd=[...args,...extra]
  const opts={input:source,encoding:'utf8',maxBuffer:3000000}
  const out=existsSync(esbuild)&&process.platform!=='win32'
    ?execFileSync(esbuild,cmd,opts)
    :execFileSync(process.execPath,[process.env.npm_execpath,'exec','--yes','--package=esbuild@0.28.2','--','esbuild',...cmd],opts)
  const data=out.startsWith('#!')?out.replace('\n','\n'+notice):notice+out
  writeFileSync(file,data)
}
bundle('docs/check.js',['--platform=browser','--format=iife','--target=es2022','--sourcefile=web/main.mjs'],
  read('web/main.mjs').replaceAll("from './","from './web/").replaceAll("from '../","from './").replace('__EXAMPLES__',()=>JSON.stringify(examples)))
bundle('standalone/simple-ts-rules.mjs',['cli.mjs','--platform=node','--format=esm','--target=node22'])
chmodSync('standalone/simple-ts-rules.mjs',0o755)
writeFileSync('standalone/Babel-LICENSE.txt',license+'\n')
