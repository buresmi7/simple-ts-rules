// Příklad pro kořen cílového projektu s TypeScriptem, ESLint a typescript-eslint.
// Při instalaci lokálního balíčku použij import simpleRules from 'simple-ts-rules/eslint'.
import tseslint from 'typescript-eslint'
import simpleRules from 'simple-ts-rules/eslint'

export default [
  {ignores:['**/*.generated.ts','**/*.d.ts','**/dist/**']},
  {
    files:['src/**/*.{ts,tsx}'],
    plugins:{'@typescript-eslint':tseslint.plugin,'simple-ts-rules':simpleRules},
    languageOptions:{
      parser:tseslint.parser,
      parserOptions:{projectService:true,tsconfigRootDir:import.meta.dirname},
    },
    rules:{
      '@typescript-eslint/no-floating-promises':'error',
      '@typescript-eslint/no-explicit-any':'warn',
      '@typescript-eslint/no-non-null-assertion':'warn',
      'simple-ts-rules/no-discarded-result':'warn',
    },
  },
  {
    files:['src/domain/**/*.ts'],
    rules:{
      'simple-ts-rules/no-throw':'error',
      'simple-ts-rules/no-try':'error',
      'simple-ts-rules/require-result':'error',
      'simple-ts-rules/no-discarded-result':'error',
      'no-console':'warn',
    },
  },
]
