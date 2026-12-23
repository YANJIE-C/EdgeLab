import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {serve} from './serve.mjs'
import {engineeringDemos} from '../content/engineering-demos.mjs'

import {guides,briefs} from '../src/data/engineering.js'
import {cppLessons} from '../content/cpp.mjs'
import {library} from '../content/lessons.mjs'
import {extras} from '../content/extra.mjs'
import {projects} from '../content/projects.mjs'
import {principles} from '../src/principles.js'

const expected={cpp_ref:'15 15',cpp_ptr:'-1 0',cpp_raii:'ba 2 0',cpp_vector:'1 7 -1 -1',cpp_move:'CMC',cpp_weak:'8 -1',thread_index:'11 7'}
const lessons=[...cppLessons,...library,...extras,...projects]
const meaningful=s=>typeof s==='string'&&s.trim()&&!/undefined|待补充/.test(s)
assert.equal(lessons.length,54)
assert.deepEqual(Object.keys(guides).sort(),lessons.map(x=>x.id).sort())
assert.deepEqual(Object.keys(briefs).sort(),Object.keys(expected).sort())
for(const l of lessons){
  const g=guides[l.id],b=briefs[l.id]||l
  const [,why,choice,limit]=principles[l.id]||[]
  const body=[g.question,g.intro,g.motive,g.problem,g.mechanism||l.why||why,g.fit||l.choice||choice,g.limit||l.limit||limit,g.example,g.title,g.check]
  assert(body.every(meaningful),l.id+' missing guide text')
  assert.equal(new Set(body).size,body.length,l.id+' repeated text')
  assert(meaningful(b.concept)&&meaningful(b.request))
  assert.equal(g.head.length,3)
  assert(g.rows.length>=2)
  assert(g.head.every(meaningful)&&g.rows.every(r=>r.length===3&&r.every(meaningful)),l.id)
  assert.equal(g.traps.length,2)
  assert(g.traps.every(r=>r.length===2&&r.every(meaningful)))
}
assert.deepEqual(guides.cpp_ptr.rows.map(r=>r.slice(1)),[['允许','允许'],['拒绝','允许'],['允许','拒绝'],['拒绝','拒绝']])
const code=readFileSync(new URL('../content/demo/stream.cu',import.meta.url),'utf8').split(/\r?\n/)
assert.deepEqual(guides.thread_index.source,[11,16])
assert.match(code[10],/routes.*slot/)
assert.match(code[11],/blockIdx\.x.*threadIdx\.x/)
assert.match(code[12],/slot\s*\+\s*s\s*\*\s*18/)
assert.match(code.slice(13,16).join(' '),/16.*return/)
console.log('44 main and 10 extension guides, 9 questions, 2 traps, verified pointer table and source range')
const {session,stop,home}=await serve(17554)
const progress=join(home,'progress.json')
const snapshot=()=>existsSync(progress)?readFileSync(progress,'utf8'):''
try{
  const {api}=await session()
  const prior=snapshot()
  assert.deepEqual(Object.keys(engineeringDemos).sort(),Object.keys(expected).sort())
  for(const [id,output] of Object.entries(expected)){
    const demo=engineeringDemos[id]
    assert.equal(new Set(demo.options).size,3)
    assert(demo.options.includes(output))
    const result=await api('engineering-run',{id})
    assert.deepEqual(result,{output,matched:true},id)
    console.log(id,output)
  }
  for(const payload of [{id:'cpp_ref',code:'int main(){}'},{id:'constructor'},{id:'__proto__'},{id:'unknown'},{}]){
    assert((await api('engineering-run',payload,false)).error)
  }
  assert.equal(snapshot(),prior)
  console.log('7 independent C++17 demos compiled, exact stdout, no grades or caller-provided programs')
}finally{stop()}
