import assert from 'node:assert/strict'
import {startCards} from '../content/cpp-start.mjs'
import {cppLessons} from '../content/cpp.mjs'
import {judge,closeCompiler} from '../core/judge.mjs'
import {walkCase} from '../src/explain.js'
import {principles} from '../src/principles.js'
import {library,lookup} from '../content/lessons.mjs'
import {extras} from '../content/extra.mjs'
import {projects} from '../content/projects.mjs'
import {cppRubric} from '../src/cppInterview.js'
import {projectReport} from '../src/report.js'
const ids=new Set()
try{
  for(const q of startCards){
    assert(lookup(q.id)?.cpp&&!ids.has(q.id))
    ids.add(q.id)
    assert(q.options.includes(q.value))
    const source=(q.headers||'')+'\ndouble measure(){\n'+q.code+'\n}\n'
    const result=await judge({id:'read_'+q.id,name:'measure',tests:[{args:[],expected:q.value}]},source)
    assert.equal(result.status,'pass',q.id+' '+result.raw)
  }
  for(const l of cppLessons){
    assert.equal(cppRubric(l).length,4)
    for(const [title,pattern] of cppRubric(l).slice(0,3))assert(title.length&&new RegExp(pattern,'i').source)
    for(const row of l.tests){
      const steps=walkCase(l.id,row)
      assert(steps.length>=2&&!steps.join('').match(/undefined|NaN/),l.id)
    }
    const md=projectReport(l,{code:l.starter},{decision:{correct:true,pick:1}})
    for(const info of [l.why,l.quiz[2],l.observe])assert(md.replaceAll('\\','').includes(info))
    assert(!md.includes('#line 1 "observe.cpp"'))
  }
  for(const l of [...library,...extras,...projects]){
    const row=principles[l.id]
    assert(row&&row.length===6&&row.slice(0,5).every(x=>x.length>=8),l.id)
    assert(lookup(row[5]).cpp)
  }
  console.log(ids.size,'compiled placement questions;',cppLessons.length,'case walkthroughs, interview rubrics and reports;',Object.keys(principles).length,'engineering guides OK')
}finally{await closeCompiler()}
