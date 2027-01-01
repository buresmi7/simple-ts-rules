import { parse } from '@babel/parser'

export function parseTS(source,filename='module.ts') {
  const file=parse(source,{
    sourceType:'module',
    plugins:['typescript','estree',...(filename.endsWith('.tsx')?['jsx']:[]),'decorators-legacy'],
    attachComment:false,
    ranges:true,
    errorRecovery:false,
  })
  file.program.comments=file.comments
  return file.program
}
