import {useDemoPaper} from './sample-paper.mjs'
import {serve} from './serve.mjs'
import {solve} from './solutions.mjs'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
if(process.argv.includes('--zotero')){useDemoPaper();process.env.EDGELAB_ZOTERO_PORT||='23119'}
const {stop,session,home,url}=await serve()
try{
  const {key,api}=await session()
  assert.equal((await fetch(url+'/api/init',{method:'POST'})).status,403)
  assert.equal((await fetch(url+'/api/init',{method:'POST',headers:{'x-edgelab':key,Origin:'https://example.org'}})).status,403)
  const data=await api('init'),l=data.lessons[0],id=l.id
  assert.equal(data.lessons.length>=20,true)
  assert.equal(data.source.code.split('\n').length,128)
  assert.equal(data.data.means.length,6)
  console.log('Boot, token, origin and materials passed')
  const doc=await api('lesson',{id})
  let r=await api('check',{id,rev:doc.rev})
  assert.equal(r.result.status,'fail')
  const previous=r.result.cases.find(t=>!t.pass)
  const q=await api('quiz',{id})
  assert.deepEqual(q.relatedTo.args,previous.args)
  assert.equal(q.relatedTo.changed.length,1)
  assert.notDeepEqual(q.args,previous.args)
  await api('hint',{id,count:2})
  const s=await api('save',{id,rev:doc.rev,code:solve(l),manual:true})
  assert.equal((await api('save',{id,rev:doc.rev,code:'test'})).conflict,true)
  r=await api('check',{id,rev:s.rev})
  assert.equal(r.result.status,'pass')
  assert.equal(r.progress[id].lastIndependent,false)
  assert.equal(r.result.cases.find(t=>t.replay).replay.actual,previous.actual)
  assert(r.result.cases.some(t=>t.variant&&t.replay))
  assert.equal((await api('preview',{id,rev:s.rev})).blocks,3)
  assert((await api('history',{id})).versions.length)
  const review=await api('review',{id})
  assert.equal(review.code,l.starter)
  const second=await api('save',{id,review:true,rev:review.rev,code:solve(l)})
  r=await api('check',{id,review:true,rev:second.rev})
  assert.equal(r.progress[id].lastIndependent,true)
  assert.equal(r.progress[id].interval,1)
  assert.equal((await api('original',{id})).code,solve(l))
  assert.equal(readFileSync(join(home,'practice',l.file),'utf8'),solve(l))
  assert.match((await api('snapshot')).body,/线程的全局索引/)
  await api('note',{key:'code:thread_index',value:'持久化测试'})
  assert.equal((await api('init')).notes['code:thread_index'],'持久化测试')
  console.log('Judge, optimistic writes, adaptive review and backup passed')
  if(process.argv.includes('--zotero')){
    const p=await api('papers')
    assert(p.online)
    for(const k of ['DEMOBOOK']){
      const opened=await api('paper',{key:k})
      if(opened.kind==='pdf'){
        const r=await fetch(url+opened.file,{headers:{'x-edgelab':key,range:'bytes=0-63'}})
        assert.equal(r.status,206)
        assert.match(await r.text(),/%PDF/)
      }else assert(opened.text?.length)
    }
    console.log('Zotero and PDF ranges passed',p.items.length)
  }
}finally{stop()}
