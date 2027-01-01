// Listener contracts on real ESTree syntax and a simulated checker. Not a full ESLint run.
import test from 'node:test'
import assert from 'node:assert/strict'
import plugin from '../eslint.mjs'
import {parseTS} from '../parser.mjs'

const rules=plugin.rules
test('ESLint listener reports throw on the exact node',()=>{
  const issues=[]
  const context={report:r=>issues.push(r)}
  rules['no-throw'].create(context).ThrowStatement(parseTS('throw 0').body[0])
  assert.match(issues[0].message,/RT101/)
})
test('typed rules require parser services',()=>{
  for (const id of ['require-result','no-discarded-result'])
    assert.throws(()=>rules[id].create({sourceCode:{}}),/projectService/)
})
test('simulated TS checker accepts structural Result and flags direct ignored calls',()=>{
  const issues=[]
  const prop=t=>({type:t,getDeclarations:()=>[]})
  const result={isUnion:()=>true,types:[{ok:prop('true'),value:prop('string')},{ok:prop('false'),error:prop('string')}]}
  const bad={isUnion:()=>false,name:'Result'}
  const checker={
    getSignatureFromDeclaration:ts=>ts,
    getReturnTypeOfSignature:fn=>fn.fakeType,
    getTypeAtLocation:n=>n.fakeType,
    getAwaitedType:t=>t.awaited??t,
    getTypeOfSymbolAtLocation:s=>s.type,
    getPropertyOfType:(t,k)=>t[k],
    typeToString:t=>t,
  }
  const context={report:r=>issues.push(r),sourceCode:{parserServices:{
    esTreeNodeToTSNodeMap:{get:n=>n},program:{getTypeChecker:()=>checker},
  }}}
  const check=rules['require-result'].create(context).ExportNamedDeclaration
  const exported=parseTS('export function f(){return 1}').body[0]
  exported.declaration.fakeType={awaited:result}
  check(exported)
  assert.equal(issues.length,0)
  exported.declaration.fakeType=bad
  check(exported)
  assert.match(issues[0].message,/RT301/)
  const call=parseTS('void f()').body[0]
  call.expression.argument.fakeType={awaited:result}
  rules['no-discarded-result'].create(context).ExpressionStatement(call)
  assert.match(issues[1].message,/RT302/)
})
