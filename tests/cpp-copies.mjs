import assert from 'node:assert/strict'
import {cppLessons,demoCase} from '../content/cpp.mjs'
import {standalone} from '../content/cpp-program.mjs'
import {cppSolve} from './cpp-solutions.mjs'
import {runFile,closeCompiler} from '../core/compiler.mjs'
try{
  for(const l of cppLessons){
    for(const [lesson,expected] of [[standalone(l),demoCase(l.id).lesson.tests[0].expected],[standalone(l,cppSolve(l)),l.tests[0].expected]]){
      assert.equal(lesson.standalone,true)
      assert(lesson.name.endsWith('.cpp'))
      const t=await runFile(lesson.code,'')
      assert.equal(t.status,'ok',lesson.name+' '+t.raw)
      assert.notEqual(t.output.trim(),'')
      assert(Math.abs(+t.output.trim()-expected)<1e-6,l.id+' '+t.output)
    }
    console.log(l.id,'OK')
  }
  console.log(2*cppLessons.length,'standalone programs compiled, ran and printed expected first outputs')
}finally{await closeCompiler()}
