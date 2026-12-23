import {serve} from './serve.mjs'
import {extras} from '../content/extra.mjs'
import {projects} from '../content/projects.mjs'
import {strict as assert} from 'node:assert'
import {library} from '../content/lessons.mjs'
import {solve} from './solutions.mjs'

const {session,stop}=await serve(17446)
try{
  const {api}=await session()
  const bad=async params=>(await api('draft',{mode:'import',raw:JSON.stringify(params)},false)).error
  const sample=extras[0]
  assert.match(await bad({...sample,id:'../folder'}),/题号/)
  assert.match(await bad({...sample,cases:sample.cases.map(t=>({...t,expected:t.expected+1}))}),/未通过/)
  assert.match(await bad({...sample,starter:sample.reference+'\n'}),/全对/)
  const l=library[0],before=await api('lesson',{id:l.id})
  await api('save',{id:l.id,rev:before.rev,code:solve(l)})
  let count=library.length
  for(const extra of [...extras,...projects]){
    const draft=await api('draft',{mode:projects.includes(extra)?'project':'local',id:extra.id})
    assert.equal(draft.passed,extra.cases.length)
    assert.equal(draft.reference,undefined)
    assert.equal((await api('init')).lessons.length,count)
    const after=await api('accept',{key:draft.key})
    assert.equal(after.lessons.length,++count)
    const copy=await api('lesson',{id:extra.id})
    const save=await api('save',{id:extra.id,rev:copy.rev,code:extra.reference})
    const report=await api('check',{id:extra.id,rev:save.rev})
    assert.equal(report.result.status,'pass')
    assert.match(await bad(extra),/题号|函数应接收/)
    console.log(extra.id,'verified')
  }
  assert.equal((await api('lesson',{id:l.id})).code,solve(l))
  console.log('Extension guards and',extras.length+projects.length,'new tasks passed.')
}finally{stop()}
