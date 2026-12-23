import assert from 'node:assert/strict'
import {cppLessons,cppVariant,publicCpp,demoCase} from '../content/cpp.mjs'
import {library,lookup} from '../content/lessons.mjs'
import {cppSolve} from './cpp-solutions.mjs'
import {judge,closeCompiler} from '../core/judge.mjs'
import {customExample} from '../core/examples.mjs'
import {personalized} from '../core/adapt.mjs'
const units=process.argv.slice(2).map(Number)
const list=cppLessons.filter(l=>!units.length||units.includes(l.stage))
assert(list.length)
assert(!publicCpp().some(l=>l.blank||l.tests.length!==3))
assert(!JSON.stringify(publicCpp()).includes('cpp-solutions'))
for(const l of cppLessons){
  assert(l.cpp&&!l.gpu&&lookup(l.id)===l&&!library.some(v=>v.id===l.id))
  assert(l.stage>=0&&l.stage<=5&&l.terms.length>=3&&l.steps.length>=4&&l.tips.length===3,l.id)
  assert(l.columns.length===3&&l.steps.every(s=>s.length===5),l.id+' demo table')
  assert(l.quiz.length===5&&new Set(l.quiz).size===5,l.id+' decision')
  for(const k of ['goal','scene','why','limit','choice','observe','reason','interview','transfer','request','starter','harness'])assert(l[k]?.length>=7,l.id+' '+k)
  if(l.prev)assert(lookup(l.prev)?.cpp,l.prev)
  assert(lookup(l.link),l.link)
  assert(l.tests.length>=4)
  assert.throws(()=>customExample(l,l.params.map(()=>null)))
  assert.throws(()=>customExample(l,l.params.map(name=>l.domains[name][1]+1)))
  for(const row of [...l.tests,...Array.from({length:128},(_,n)=>cppVariant(l.id,n*1737+9))]){
    assert.equal(customExample(l,row.args).expected,row.expected,l.id)
    assert(Number.isFinite(row.expected))
  }
}
const expect=async(l,code,status,task)=>{
  const result=await judge(l,code)
  if(result.status!==status){
    console.log(l.id,task,result.raw?.slice(0,900),result.cases?.filter(t=>!t.pass).slice(0,2))
    assert.fail(l.id+' '+task+' returned '+result.status+' / expected '+status)
  }
  return result
}
try{
  for(const l of list){
    const active=personalized(l,{},182937)
    for(let i=0;i<7;i++)active.tests.push(cppVariant(l.id,920100+78293*i))
    await expect(active,cppSolve(l),'pass','regression')
    await expect(l,l.starter,'fail','starter')
    if(l.blank!==l.starter)await expect(l,l.blank,'fail','reconstruction')
    const {source,lesson}=demoCase(l.id)
    const r=await expect(lesson,source,'pass','demo')
    console.log(l.id,active.tests.length,'cases, demo =',r.cases[0].actual)
  }
  console.log(list.length,'C++ lessons: behavior, diagnostics, unseen inputs and compiled demo passed')
}finally{await closeCompiler()}
