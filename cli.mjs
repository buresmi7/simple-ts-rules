#!/usr/bin/env node
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { parseTS } from './parser.mjs'
import { explain, rules } from './rules.mjs'
import { loadProject } from './project.mjs'
import { audit } from './audit.mjs'
import { compareBaseline, createBaseline } from './baseline.mjs'
import { levelOf, levels, rating } from './levels.mjs'

const help = `simple-ts-rules report [--json] <soubor nebo adresář> ...
simple-ts-rules check [--level 1|2|3] [--baseline dluh.json] [--json] <cesty...>
simple-ts-rules baseline dluh.json [--level 1|2|3] <cesty...>
simple-ts-rules explain <RT103>
U report, check a baseline lze přidat --project tsconfig.json a vynechat cesty.`

const skipped = new Set(['node_modules','dist','build','coverage','.git','.next','.turbo'])
const suitable = file=>/\.tsx?$/.test(file) && !/\.(d|generated)\.tsx?$/.test(file)

function sources(paths) {
  const found=new Set()
  function scan(path) {
    const stat=lstatSync(path)
    if (stat.isDirectory()) {
      let count=0
      for (const entry of readdirSync(path,{withFileTypes:true})) {
        if (entry.isSymbolicLink() || entry.isDirectory() && skipped.has(entry.name)) continue
        if (entry.isDirectory() || entry.isFile() && suitable(entry.name)) count+=scan(join(path,entry.name))
      }
      return count
    }
    if (!stat.isFile() || !suitable(path)) throw Error('Očekávám adresář nebo zdrojový soubor .ts či .tsx. '+path)
    found.add(relative(process.cwd(),resolve(path)).split(sep).join('/'))
    return 1
  }
  for (const path of paths) {
    if (path.startsWith('-')) throw Error('Neznámá volba '+path)
    if (!scan(path)) throw Error('Žádný zdrojový TypeScript v '+path)
  }
  if (!found.size) throw Error(help)
  return [...found].sort()
}

function load(file) {
  const content=readFileSync(file,'utf8')
  try {return parseTS(content,file)}
  catch(e) {throw Error(`${file}:${e.loc?.line??1}:${(e.loc?.column??0)+1} RT001  TypeScript nelze načíst (${e.reasonCode??'syntax'}).`)}
}

function diagnostic({file,issue}) {
  const loc=issue.node.loc.start
  return {file,line:loc.line,column:loc.column+1,code:issue.code,message:issue.message}
}
const line=d=>`${d.file}:${d.line}:${d.column} ${d.code}  ${d.message}`

function run(cmd,...args) {
  if (!cmd || cmd==='--help') {console.log(help);return 0}
  if (cmd==='explain' && args.length===1) {console.log(explain(args[0].toUpperCase()));return 0}
  if (!['check','baseline','report'].includes(cmd)) throw Error(help)
  let baseline, config, target, json=false
  if (cmd==='baseline') baseline=args.shift()
  while (args[0]?.startsWith('-')) {
    const flag=args.shift()
    if (flag==='--json' && cmd!=='baseline' && !json) json=true
    else if (flag==='--level' && cmd!=='report' && !target) {
      const arg=args.shift()
      if (!/^[123]$/.test(arg??'')) throw Error('Úroveň musí být 1, 2 nebo 3.')
      target=Number(arg)
    } else if (flag==='--baseline' && cmd==='check' && !baseline) {
      baseline=args.shift()
      if (!baseline || baseline.startsWith('-')) throw Error(help)
    } else if (flag==='--project' && !config) {
      config=args.shift()
      if (!config || config.startsWith('-')) throw Error(help)
    } else throw Error(help)
  }
  target??=cmd==='report'?3:2
  const project=config && loadProject(config,suitable,skipped)
  const paths=project && !args.length ? project.files : sources(args)
  const extra=[]
  const findings=[]
  const perFile=[]
  for (const file of paths) {
    const results=audit(load(file))
    if (project) for (const issue of project.check(file)) extra.push({file,issue})
    perFile.push({file,...rating(results)})
    for (const issue of results) findings.push({file,issue})
  }
  const score=rating(findings.map(f=>f.issue))
  const selected=findings.filter(f=>levelOf[f.issue.code]<=target).concat(extra)
  const projectInfo=project && {total:extra.length,layers:project.counts}
  if (cmd==='baseline') {
    if (!baseline?.endsWith('.json') || baseline.startsWith('-')) throw Error(help)
    writeFileSync(baseline,JSON.stringify({...createBaseline(selected),target},null,2)+'\n',{flag:'wx'})
    console.log(`Uloženo ${selected.length} nálezů do ${baseline}. Úroveň ${target}.`)
    return 0
  }
  const debt=baseline?JSON.parse(readFileSync(baseline,'utf8')):null
  if (baseline && (!debt || debt.target!==undefined && debt.target>target))
    throw Error('Zkontroluj baseline a cílovou úroveň. Nepoužívej baseline přísnější kontroly.')
  const {fresh,known,unused}=baseline
    ? compareBaseline(selected,debt) : {fresh:selected,known:0,unused:0}
  const issues=fresh.map(diagnostic)
  if (json) console.log(JSON.stringify({mode:cmd,files:paths.length,score,perFile,project:projectInfo,target,known,unused,issues},null,2))
  else {
    console.log(`Dosažená úroveň ${score.achieved}/3 · soubory: ${paths.length} · nálezy před baseline: ${score.total}`)
    if (project) {
      console.log('Projekt · nálezy před baseline: '+extra.length+' · soubory podle vrstev: '+
        Object.entries(project.counts).map(([name,n])=>name+' '+n).join(', '))
      if (cmd==='report') for (const item of extra) console.log(line(diagnostic(item)))
    }
    if (cmd==='report') {
      for (const level of levels) {
        console.log('\n'+level.number+' · '+level.name)
        for (const code of level.codes) console.log(`  ${code}  ${String(score.counts[code]).padStart(4)}  ${rules[code][1]}`)
      }
      console.log('\nPro výpis řádků použij check --level 3. Podrobnosti získáš pomocí explain RT103.')
    } else {
      for (const d of issues) console.log(line(d))
      console.log(`Cíl ${target}/3 · mimo baseline: ${issues.length} · známé: ${known} · nepoužité výjimky: ${unused}`)
    }
  }
  return cmd==='check' && issues.length?1:0
}
try {process.exitCode=run(...process.argv.slice(2))}
catch(e) {console.error(e.message);process.exitCode=2}
