import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {inspect} from '../web/analyze.mjs'
import {levels} from '../levels.mjs'
import {rules} from '../rules.mjs'

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const markup=read('docs/validator.html')
const practices=read('docs/index.html')

test('each level shows a failing and a clean example for every rule',()=>{
  const sections=[...markup.matchAll(/<section [^>]*><div class="eyebrow">Level (\d)<\/div><h2>(.*?)<\/h2>([\s\S]*?)<\/section>/g)]
  assert.equal(sections.length,levels.length)
  for(const [index,[,number,title,body]] of sections.entries()) {
    const level=levels[index]
    assert.equal(Number(number),level.number)
    assert.equal(title,level.name)
    const pairs=[...body.matchAll(/data-rule="(RT\d+)"[^>]*>([\s\S]*?)<\/div>\s*<p>/g)]
    assert.deepEqual(pairs.map(pair=>pair[1]),level.codes)
    for(const [,rule,html] of pairs) {
      const blocks=[...html.matchAll(/<strong>(.*?)<\/strong><pre><code>([\s\S]*?)<\/code><\/pre>/g)]
      assert.deepEqual(blocks.map(block=>block[1]),['Špatně','Lépe'])
      for(const [,label,source] of blocks) {
        const code=source.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
        const result=inspect(code,'TS',3)
        assert.deepEqual(result.issues.map(issue=>issue.code),label==='Lépe'?[]:[rule],rule)
        assert.equal(result.achieved,label==='Lépe'?3:level.number-1)
      }
    }
  }
})

function render(html,hash) {
  const nodes=Object.create(null)
  class Element {
    constructor(tag) { this.tagName=tag.toUpperCase() }
    append(){}
    set id(v){
      assert.ok(!nodes[v],v)
      nodes[v]=this
    }
    scrollIntoView(){}
  }
  for(const [,tag,id] of html.matchAll(/<(\w+)[^>]* id="([^"]+)"/g)) new Element(tag).id=id
  const boxes=Array.from(html.matchAll(/<input type="checkbox">/g),()=>new Element('input'))
  const document={querySelector:()=>null,getElementById:key=>nodes[key],createElement:tag=>new Element(tag),createTextNode:t=>t,
    querySelectorAll:query=>query==='fieldset input'?boxes:[]}
  const location={hash,replace(url){this.redirect=url}}
  const window={addEventListener(name,fn){this[name]=fn}}
  runInNewContext(read('docs/check.js'),{document,window,location},{timeout:4000})
  return {nodes,boxes,location,window}
}

test('built pages, README, catalog and old links agree',()=>{
  const pages={'index.html':practices,'validator.html':markup}
  const targets={'index.html':render(practices,'').nodes,'validator.html':render(markup,'#RT103').nodes}
  assert.equal(targets['validator.html'].RT103.open,true)
  for(const code of Object.keys(rules)) assert.ok(targets['validator.html'][code],code)
  for(const [name,html] of Object.entries(pages)) {
    for(const [,file,anchor] of html.matchAll(/ href="(?:\.\/(\w+\.html))?(?:#([^"]+))?"/g)) {
      const nodes=targets[file||name]
      assert.ok(nodes && (!anchor||nodes[anchor]),name+' → '+file+'#'+anchor)
    }
  }
  const readme=read('README.md')
  for(const [,file,key] of readme.matchAll(/simple-ts-rules\/(\w+\.html)?#([\w-]+)/g)) {
    assert.ok(targets[file||'index.html'][key],key)
  }
  for(const key of ['pruvodce','RT103','cli','typy','migrace','validator','vetveni','starter','urovne']) {
    assert.equal(render(practices,'#'+key).location.redirect,'./validator.html#'+({validator:'pruvodce',starter:'cli',urovne:'pruvodce'}[key]??key))
  }
})

test('BASIC checklist and examples',()=>{
  const {nodes,boxes,location,window}=render(practices,'')
  assert.equal(boxes.length,5)
  const topics=[...practices.matchAll(/<strong lang="en"><b>([A-Z])<\/b>/g)]
  assert.equal(topics.map(m=>m[1]).join(''),'BASIC')
  const links=[...practices.matchAll(/class="topic".*?href="#(.*?)"/g)].map(m=>m[1])
  assert.equal(links.length,5)
  assert.deepEqual(links,[...read('README.md').matchAll(/simple-ts-rules\/#(\w+)/g)].map(m=>m[1]))
  for(const key of links) {
    location.hash='#'+key
    window.hashchange()
    if(nodes[key].tagName==='DETAILS') assert.equal(nodes[key].open,true)
  }
  boxes[0].checked=true
  boxes[0].onchange()
  assert.equal(nodes.progress.textContent,'1 z 5 bodů')
  nodes.clear.onclick()
  assert.equal(nodes.progress.textContent,'0 z 5 bodů')
})
