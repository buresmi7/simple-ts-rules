// Run separately with local eslint, typescript and typescript-eslint installed.
import { ESLint } from 'eslint'
import tseslint from 'typescript-eslint'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import simpleRules from '../eslint.mjs'

const cwd=resolve(import.meta.dirname,'..')
const options={
  cwd,overrideConfigFile:true,
  overrideConfig:[{
    files:['**/*.ts'],
    languageOptions:{parser:tseslint.parser,parserOptions:{project:'./test/tsconfig.json',tsconfigRootDir:cwd}},
    plugins:{'simple-ts-rules':simpleRules},
    rules:{
      'simple-ts-rules/require-result':'error',
      'simple-ts-rules/no-discarded-result':'error',
    },
  }],
}
const runner=new ESLint(options)
for (const result of await runner.lintFiles(['examples/app/domain/*.ts']))
  assert.deepEqual(result.messages,[],result.filePath)
const [bad]=await runner.lintFiles(['test/typed-fixture.ts'])
assert.deepEqual(bad.messages.map(m=>m.ruleId).sort(),[
  'simple-ts-rules/no-discarded-result','simple-ts-rules/require-result',
])
console.log('ESLint + TypeScript OK')
