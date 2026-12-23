import {strict as assert} from 'node:assert'
import {personalized,newQuiz,rememberFailures} from '../core/adapt.mjs'
import {library,version} from '../content/lessons.mjs'
import {projects} from '../content/projects.mjs'
import {normalize} from '../core/catalog.mjs'
import {judge,closeCompiler} from '../core/judge.mjs'
import {solve} from './solutions.mjs'
const exercises=[...library,...projects.map(l=>normalize(l))]
const key=v=>JSON.stringify(v)
for(const lesson of exercises){
  const p={cleared:1,interval:2}
  const base=key(lesson.tests)
  const cases=personalized(lesson,p,1).tests
  for(const [i,t] of cases.entries()){
    rememberFailures(lesson,p,{cases:[{...t,actual:9,pass:false}]},i)
    const active=personalized(lesson,p,500+i)
    const hits=active.tests.filter(a=>a.replay)
    assert(hits.length>=1&&hits.length<=3)
    assert(hits.some(h=>key(h.args)===key(t.args)&&h.replay.actual===9))
    assert.equal(new Set(active.tests.map(a=>key(a.args))).size,active.tests.length)
    const q=newQuiz(lesson,p,201+i)
    assert.deepEqual(q.relatedTo.args,t.args)
    assert.notDeepEqual(q.args,t.args)
    assert(!q.replay)
  }
  assert.equal(base,key(lesson.tests))
  p.recall.version=version+'-old'
  assert(!personalized(lesson,p,1).tests.some(t=>t.replay))
}
console.log(exercises.length,'lessons checked for mistake memory, valid quiz variants, version change and duplicate inputs.')
try{
  const l=library.find(l=>l.id==='energy')
  const p={cleared:1,interval:2}
  const missed=personalized(l,p,242).tests.find(t=>t.variant)
  const [power,s,n]=missed.args
  const wrong=solve(l).replace('{','{ if(watts=='+power+' && seconds=='+s+' && windows=='+n+')return -20;')
  const run1=await judge(personalized(l,p,242),wrong)
  assert.equal(run1.status,'fail')
  const fresh=personalized(l,p,876)
  assert.equal((await judge(fresh,wrong)).status,'pass')
  rememberFailures(l,p,run1,1)
  const active=personalized(l,p,876)
  const run2=await judge(active,wrong)
  assert.equal(run2.status,'fail')
  assert.equal(run2.cases.find(t=>!t.pass).replay.actual,-20)
  const run3=await judge(active,solve(l))
  assert.equal(run3.status,'pass')
  assert.equal(run3.cases.find(t=>t.replay).expected,missed.expected)
  console.log('An intermittent bug that escaped the next random seed was caught by replay and then fixed.')
}finally{closeCompiler()}
