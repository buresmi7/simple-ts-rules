import {rules} from '../rules.mjs'
import {levels} from '../levels.mjs'

const el=id=>document.getElementById(id)
const all=selector=>Array.from(document.querySelectorAll(selector))
function make(tag,content,cls) {
  const x=document.createElement(tag)
  if(content!=null) x.textContent=content
  if(cls) x.className=cls
  return x
}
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
    const example=document.querySelector('[data-rule="'+code+'"],[data-project="'+code+'"]')
    if (example) {
      const link=make('a','Špatně → Lépe','inline')
      link.href='#'+example.id
      const row=make('p')
      row.append(link)
      entry.append(row)
    }
    root.append(entry)
  }
}
if (el('catalog')) {
  for(const level of levels) group(level.number+' · '+level.name,level.codes)
  group('Kontrola projektu',['RT201','RT202','RT203','RT204','RT205'])
  group('Načtení souboru',['RT001'])
  group('Projekt a ESLint',['RT301','RT302'])
}
function reveal() {
  const key=location.hash.slice(1)
  const target=el(key)
  const moved=['pruvodce','typy','citelnost','domena','pravidla','cli','migrace','validator','vetveni','urovne','starter','catalog']
  if (!el('catalog') && (moved.includes(key) || Object.hasOwn(rules,key))) {
    const aliases={validator:'pruvodce',urovne:'pruvodce',starter:'cli'}
    location.replace('./validator.html#'+(Object.hasOwn(aliases,key)?aliases[key]:key))
    return
  }
  if (target?.tagName!=='DETAILS') return
  target.open=true
  target.scrollIntoView()
}
window.addEventListener('hashchange',reveal)
const checklist=all('fieldset input')
function count() {
  el('progress').textContent=checklist.filter(x=>x.checked).length+' z '+checklist.length+' bodů'
}
checklist.forEach(x=>x.onchange=count)
if (el('clear')) {
  el('clear').onclick=()=>{for(const x of checklist)x.checked=false;count()}
  count()
}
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

reveal()
