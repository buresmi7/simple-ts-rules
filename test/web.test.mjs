import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

test('built Pages script, simulated DOM, examples, drafts, location selection, levels and recovery',()=>{
  const markup=readFileSync(new URL('../docs/index.html',import.meta.url),'utf8')
  const js=readFileSync(new URL('../docs/check.js',import.meta.url),'utf8')
  const nodes={}
  class Element {
    dataset={}
    children=[]
    value=''
    classList={toggle(){}}
    append(...items){this.children.push(...items)}
    set id(v){nodes[v]=this}
    replaceChildren(){this.children=[]}
    setAttribute(k,v){this[k]=v}
    setSelectionRange(a,b){this.selection=[a,b]}
    focus(){}
    scrollIntoView(){}
  }
  for(const [,id] of markup.matchAll(/ id="([^"]+)"/g)) nodes[id]=new Element()
  nodes.state.parentElement=new Element()
  const samples=Object.fromEntries([...markup.matchAll(/ data-sample="(\w+)"/g)].map(([,s])=>{
    const button=new Element();button.dataset.sample=s;return [s,button]
  }))
  const checkboxes=Array.from(markup.matchAll(/<input type="checkbox">/g),()=>new Element())
  assert.equal(checkboxes.length,5)
  const topics=[...markup.matchAll(/<strong lang="en"><b>([A-Z])<\/b>/g)]
  assert.equal(topics.map(m=>m[1]).join(''),'BASIC')
  for(const [,anchor] of markup.matchAll(/ href="#([^"]+)"/g)) assert.ok(nodes[anchor],anchor)
  const doc={getElementById:key=>nodes[key],createElement:()=>new Element(),createTextNode:t=>t,
    querySelectorAll:query=>query==='[data-sample]'?Object.values(samples):query==='fieldset input'?checkboxes:[]}
  const sandbox={document:doc,window:{addEventListener(){}},location:{hash:''},getComputedStyle:()=>({lineHeight:'24px'}),clearTimeout,setTimeout}
  runInNewContext(js,sandbox,{timeout:4000})
  assert.equal(nodes.score.textContent,'0 / 3')
  assert.equal(nodes.items.children.length,3)
  const first=nodes.items.children[0]
  first.children[0].onclick()
  assert.equal(nodes.source.value.slice(...nodes.source.selection),'any')
  first.children[1].onclick()
  assert.equal(nodes.RT103.open,true)
  const draft=nodes.source.value
  nodes['apply-starter'].onclick()
  assert.equal(nodes.target.value,'1')
  assert.equal(nodes.source.value,draft)
  assert.equal(nodes.items.children.length,1)
  samples.after.onclick()
  assert.equal(nodes.score.textContent,'3 / 3')
  samples.branch.onclick()
  assert.equal(nodes.score.textContent,'1 / 3')
  samples.tsx.onclick()
  assert.equal(nodes.format.value,'TSX')
  assert.equal(nodes.score.textContent,'0 / 3')
  nodes.source.value='const x = '
  nodes.run.onclick()
  assert.equal(nodes.state.textContent,'Chyba syntaxe')
  samples.before.onclick()
  assert.equal(nodes.target.value,'1')
  samples.tsx.onclick()
  assert.equal(nodes.source.value,'const x = ')
  nodes.reset.onclick()
  assert.equal(nodes.score.textContent,'0 / 3')
  checkboxes[0].checked=true
  checkboxes[0].onchange()
  assert.equal(nodes.progress.textContent,'1 z 5 bodů')
  nodes.clear.onclick()
  assert.equal(nodes.progress.textContent,'0 z 5 bodů')
})
