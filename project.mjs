import { createRequire } from 'node:module'
import { lstatSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { checkFile } from './project-rules.mjs'

const folders={
  api:'api', application:'application', domain:'domain', schemas:'schemas',
  repository:'repository', connectors:'external-api-connectors', bootstrap:'bootstrap',
}
const localPath=(base,file)=>relative(base,file).split(sep).join('/')
const record=x=>x && typeof x==='object' && !Array.isArray(x)

function policy(root,options={}) {
  const {layers={},idFields=[],sdkModules=[]}=options
  const list=x=>Array.isArray(x) && x.every(item=>typeof item==='string' && item.trim())
  if (!record(options) || Object.keys(options).some(k=>!['layers','idFields','sdkModules'].includes(k)) ||
      !record(layers) || !list(idFields) || !list(sdkModules)) throw Error('Neplatné volby simpleTsRules.')
  const mappings=Object.entries(layers)
  for (const [layer,path] of mappings) {
    if (!Object.hasOwn(folders,layer) || typeof path!=='string' || path.split('/').some(s=>!s || s==='.' || s==='..'))
      throw Error('Zkontroluj simpleTsRules.layers.'+layer)
  }
  if (new Set(Object.values(layers)).size!==mappings.length) throw Error('Vrstvy mají shodnou cestu.')
  mappings.sort((a,b)=>b[1].length-a[1].length)
  function layerOf(file) {
    const path=localPath(root,file)
    if (path.split('/').includes('node_modules')) return
    for (const [layer,dir] of mappings) if (path.startsWith(dir+'/')) return layer
    for (const dir of path.split('/').reverse()) {
      for (const [layer,folder] of Object.entries(folders)) if (folder===dir) return layer
    }
  }
  return {layerOf,idFields:new Set(idFields),sdkModules}
}

function compiler() {
  // Resolve beside the CLI, including when copied to the consuming project's tools/.
  try {return createRequire(import.meta.url)('typescript')}
  catch {throw Error('Pro --project nainstaluj vedle CLI TypeScript (npm i -D typescript@5.9).')}
}

export function loadProject(path,suitable,skipped) {
  const ts=compiler()
  const config=resolve(path)
  const root=dirname(config)
  const fail=d=>{throw Error('Konfigurace '+path+' · TS'+d.code+' '+ts.flattenDiagnosticMessageText(d.messageText,' '))}
  const parsed=ts.getParsedCommandLineOfConfigFile(config,{noEmit:true,noCheck:false},{...ts.sys,onUnRecoverableConfigFileDiagnostic:fail})
  if (parsed.errors.length) fail(parsed.errors[0])
  const settings=policy(root,parsed.raw.simpleTsRules)
  const files=parsed.fileNames.filter(file=>{
    if (!suitable(file) || localPath(root,file).split('/').some(part=>skipped.has(part))) return false
    for (let p=file; p!==dirname(p) && p!==root; p=dirname(p)) {
      if (lstatSync(p).isSymbolicLink()) return false
    }
    return true
  }).map(file=>localPath(process.cwd(),file)).sort()
  if (!files.length) throw Error('Projekt neobsahuje žádné zdrojové soubory .ts nebo .tsx.')
  const allowed=new Set(files)
  const program=ts.createProgram({rootNames:parsed.fileNames,options:parsed.options,projectReferences:parsed.projectReferences})
  const checker=program.getTypeChecker()
  for (const error of [...program.getOptionsDiagnostics(),...program.getGlobalDiagnostics()]) fail(error)
  const counts={}
  function check(file) {
    if (!allowed.has(file)) throw Error('Soubor není mezi zdroji projektu '+path+': '+file)
    const source=program.getSourceFile(resolve(file))
    const layer=settings.layerOf(source.fileName)??'other'
    counts[layer]=(counts[layer]??0)+1
    return checkFile({ts,checker,program,source,layer,...settings})
  }
  return {files,counts,check}
}
