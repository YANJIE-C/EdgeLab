import assert from 'node:assert/strict'
import {cppLessons} from '../content/cpp.mjs'
import {labs,labSample} from '../content/cpp-labs.mjs'
import {experiment} from '../core/cpp-lab.mjs'
import {closeCompiler} from '../core/judge.mjs'
let yes=0,no=0
const done=new Set()
try{
  for(const [id,lab] of Object.entries(labs)){
    assert(cppLessons.some(l=>l.id===id))
    if(done.has(lab))continue
    done.add(lab)
    const cases=lab.controls.reduce((rows,control)=>rows.flatMap(r=>control.slice(1).map((_,i)=>[...r,i])),[[]])
    for(const picks of cases){
      const s=labSample(id,picks)
      const a=await experiment(id,picks)
      if(s.value===null){assert(a.error);assert(!a.accepted);no++}
      else {assert(a.accepted);assert.equal(a.value,s.value);yes++}
    }
    console.log(id,cases.length)
  }
  for(const picks of [[],[-1],[1,2,1],[2,null],[0,'0'],null])assert.throws(()=>labSample('cpp_ptr',picks))
  assert.throws(()=>labSample('constructor',[0]))
  console.log(yes,'executed and',no,'intentional compiler errors checked')
}finally{await closeCompiler()}
