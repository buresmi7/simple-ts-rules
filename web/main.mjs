import {inspect} from './analyze.mjs'
import {rules} from '../rules.mjs'
import {levels} from '../levels.mjs'

const examples=__EXAMPLES__
const el=id=>document.getElementById(id)
const all=selector=>Array.from(document.querySelectorAll(selector))
function make(tag,content,cls) {
  const x=document.createElement(tag)
  if(content!=null) x.textContent=content
  if(cls) x.className=cls
  return x
}
const source=el('source'), output=el('items'), format=el('format'),target=el('target')
let current='before',timer
const drafts={}
function promptMessage(title,message) {
  const box=make('div',null,'empty')
  box.append(make('strong',title),make('p',message))
  output.append(box)
}
function render() {
  clearTimeout(timer)
  const result=inspect(source.value,format.value,Number(target.value))
  el('filename').dataset.language=format.value
  const valid=result.achieved!==undefined
  const lines=source.value.split('\n').length
  el('lines').textContent=Array.from({length:Math.min(lines,80001)},(_,i)=>i+1).join('\n')
  el('lines').scrollTop=source.scrollTop
  el('size').textContent=lines+' ř. · '+source.value.length.toLocaleString('cs-CZ')+' znaků'
  el('score').textContent=(valid?result.achieved:'–')+' / 3'
  all('.meter i').forEach((x,index)=>x.classList.toggle('on',index<result.achieved))
  el('state').parentElement.classList.toggle('ok',valid && result.issues.length===0)
  output.replaceChildren()
  output.scrollTop=0
  if (result.empty || result.tooLong) {
    el('state').textContent='Bez hodnocení'
    promptMessage(result.tooLong?'Soubor je příliš dlouhý.':'Vlož kód do editoru.',
      result.tooLong?'Pro více než 80 000 znaků použij CLI.':'Pro kontrolu stačí i jedna funkce.')
    return
  }
  const found=result.issues.length
  el('state').textContent=result.parseError?'Chyba syntaxe':found?'Nálezy pro cíl '+target.value+' · '+found:'Cíl '+target.value+' splněn'
  if (!found) {
    const note=result.total?'Přísnější úrovně mají další nálezy ('+result.total+').':'Zkontroluj ještě typy a testy chování.'
    promptMessage('Žádný nález do zvolené úrovně.',note)
  }
  for(const item of result.issues.slice(0,100)) {
    const box=make('div',null,'issue')
    const button=make('button')
    button.append(make('span',item.code,'tag'),make('strong',rules[item.code][1]),
      make('span','Ř. '+item.line+' · '+item.message,'location'))
    button.onclick=()=>{
      source.focus()
      source.setSelectionRange(item.start,item.end)
      source.scrollTop=Math.max(0,(item.line-3)*parseFloat(getComputedStyle(source).lineHeight))
    }
    const a=make('a','Oprava ↘')
    a.href='#'+item.code
    a.setAttribute('aria-label','Jak opravit '+item.code)
    a.onclick=()=>{el(item.code).open=true}
    box.append(button,a)
    output.append(box)
  }
  if (found>100) promptMessage('Zobrazeno prvních 100 nálezů.','Úplný přehled získáš v CLI.')
}
function choose(key,reset=false) {
  drafts[current]={source:source.value,format:format.value,target:target.value}
  current=key
  if (reset) delete drafts[key]
  const sample=examples[key]
  source.value=drafts[key]?.source??sample.code
  format.value=drafts[key]?.format??sample.format
  target.value=drafts[key]?.target??sample.level
  el('filename').textContent=sample.name
  all('[data-sample]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.sample===key)))
  source.scrollTop=source.scrollLeft=0
  render()
}
all('[data-sample]').forEach(x=>x.onclick=()=>choose(x.dataset.sample))
all('[data-load]').forEach(x=>x.onclick=()=>choose(x.dataset.load))
el('reset').onclick=()=>choose(current,true)
el('run').onclick=render
el('apply-starter').onclick=()=>{
  target.value='1'
  render()
}
source.oninput=()=>{clearTimeout(timer);timer=setTimeout(render,180)}
source.onkeydown=e=>{if ((e.ctrlKey || e.metaKey) && e.key==='Enter') render()}
source.onscroll=()=>{el('lines').scrollTop=source.scrollTop}
target.onchange=format.onchange=render

function group(label,codes) {
  const root=el('catalog')
  root.append(make('h3',label))
  for (const code of codes) {
    const [,title,message]=rules[code]
    const entry=make('details')
    entry.id=code
    const heading=make('summary')
    heading.append(make('span',code,'tag'),document.createTextNode(title))
    entry.append(heading,make('p',message))
    root.append(entry)
  }
}
for(const level of levels) group(level.number+' · '+level.name,level.codes)
group('Načtení souboru',['RT001'])
group('Volitelná kontrola v ESLintu',['RT301','RT302'])
function reveal() {
  const key=location.hash.slice(1)
  if (!Object.hasOwn(rules,key)) return
  el(key).open=true
  el(key).scrollIntoView()
}
window.addEventListener('hashchange',reveal)
const checklist=all('fieldset input')
function count() {
  el('progress').textContent=checklist.filter(x=>x.checked).length+' z '+checklist.length+' bodů'
}
checklist.forEach(x=>x.onchange=count)
el('clear').onclick=()=>{for(const x of checklist)x.checked=false;count()}
if ('IntersectionObserver' in window) {
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting) {
      for(const a of all('.toc a')) {
        if(a.hash==='#'+entry.target.id) a.setAttribute('aria-current','location')
        else a.removeAttribute('aria-current')
      }
    }
  },{rootMargin:'-15% 0px -70% 0px'})
  all('article section').forEach(section=>observer.observe(section))
}
choose('before',true)
count()
reveal()
