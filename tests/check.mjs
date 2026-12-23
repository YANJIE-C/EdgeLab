import assert from 'node:assert/strict'
import {library,free,extend,extraCase} from '../content/lessons.mjs'
import {judge,closeCompiler} from '../core/judge.mjs'
import {solve} from './solutions.mjs'
import {extras} from '../content/extra.mjs'
try{
  for(const l of library){
    const ex=extend(l,20261223,1)
    for(let seed=203;seed<215;seed++)ex.tests.push(extraCase(l.id,seed**3,seed%3))
    assert(ex.tests.every(t=>Number.isFinite(t.expected)),l.id)
    const response=await judge(ex,solve(l))
    if(response.status!=='pass')console.log(response.raw,response.cases?.filter(t=>!t.pass))
    assert.equal(response.status,'pass',l.id)
    const starter=await judge(l,l.starter)
    assert.equal(starter.status,'fail',l.id+' starter should be incorrect but compile')
    console.log(l.id,ex.tests.length,'✓')
  }
  const alignment=extras.find(l=>l.id==='plus_align16')
  const exhaustive=alignment.reference+'\n#include <cstdio>\nint main(){for(int i=0;i<=1024;i++) printf("%d ",padBytes(i));}'
  const actual=await judge(free,exhaustive)
  assert.deepEqual(actual.output.trim().split(/\s+/).map(Number),Array.from({length:1025},(_,i)=>Math.ceil(i/16)*16-i))
  console.log('Alignment reference exhaustively checked for 0..1024 bytes.')
  assert.equal((await judge(free,free.starter)).output,'Hello, EdgeLab!\n')
  const io=await judge(free,'#include <iostream>\nint main(){int a;std::cin>>a;std::cout<<a*2;}','21\n')
  assert.equal(io.output,'42')
  let result=await judge(library[0],library[0].starter.replace('threadId;','thradId;'))
  assert.equal(result.status,'compile')
  assert.equal(result.errorLine,4)
  assert.match(result.hint,/声明/)
  result=await judge(library[0],library[0].starter.replace('threadId;','threadId'))
  assert.match(result.hint,/分号/)
  result=await judge(free,'int main(){volatile int x=0;while(1)x=!x;}')
  assert.equal(result.status,'timeout')
  assert.equal((await judge(library[0],solve(library[0]))).status,'pass')
  console.log('C++17, stdio, dynamic test cases, Chinese diagnostics and timeout recovery passed.')
}finally{await closeCompiler()}
