import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {checkSource} from '../core/course-sources.mjs'
import {chapters,chapterUrl,repositories,snapshotDate} from '../content/course-sources.mjs'
import {lessons,matches,recommended,topics} from '../content/toolkit-lessons.mjs'
import {demos} from '../content/toolkit-demos.mjs'
import {projectFiles} from '../content/toolkit-package.mjs'
import {serve} from './serve.mjs'

const keys=topics.flatMap(t=>t.units)
assert.equal(topics.length,7)
assert.equal(keys.length,14)
assert.deepEqual(new Set(keys),new Set(Object.keys(lessons)))
assert.deepEqual(new Set([...keys,'project']),new Set(Object.keys(demos)))
const known=new Set()
for(const t of topics){
  assert.equal(t.units.length,2)
  for(const id of t.units){
    const row=lessons[id]
    assert.equal(row.flow.length,3)
    assert.equal(row.code.split('___').length,2,id)
    for(const property of ['why','scenario','hint','transferHint','explain','build'])assert.ok(row[property].length>8,id+'/'+property)
    for(const choices of [row.accept,row.answers]){
      assert.ok(matches(choices,choices[0]))
      assert.ok(!matches(choices,'')&&!matches(choices,[])&&!matches(choices,'__proto__'))
    }
    for(const [ref,guide] of row.readings){
      assert.ok(guide&&Object.hasOwn(chapters,ref))
      known.add(ref)
    }
  }
}
assert.equal(known.size,22)
assert.deepEqual(known,new Set(Object.keys(chapters)))
assert.equal(Object.keys(repositories).length,11)
for(const ref of known){
  const chapter=chapters[ref],repo=repositories[chapter.repo]
  assert.ok(repo.stars>=10000&&repo.pushed<=snapshotDate&&repo.pushed>='2026-06-26')
  assert.ok(chapter.updated>='2026-06-26'&&chapter.updated<=snapshotDate)
  assert.match(chapter.rev,/^[a-f0-9]{40}$/)
  assert.match(chapter.path,/^[a-zA-Z0-9._/-]+$/)
  assert.equal(chapterUrl(ref),'https://github.com/'+chapter.repo+'/blob/'+repo.branch+'/'+chapter.path)
  assert.ok(chapterUrl(ref,true).includes('/blob/'+chapter.rev+'/'))
}
for(let n=1;n<=30;n++)assert.ok(keys.includes(recommended(n)))
for(const id of ['body','deadline','runtime','latency','graph','pack'])assert.equal(recommended(lessons[id].day),id)
const files=projectFiles()
assert.equal(Object.keys(files).length,20)
assert.ok(Object.keys(files).every(k=>!k.includes('..')&&!k.startsWith('/')))
for(const key of known)assert.ok(files['GUIDE.md'].includes(chapterUrl(key)))
assert.ok(files['edge_demo.py'].includes('def check()'))

// No real GitHub calls in the test suite. Only known chapter IDs are allowed.
const original=globalThis.fetch
const hits=[]
try{
  for(const bad of ['https://example.org','constructor','toString','__proto__',null,{path:'pack'}]){
    await assert.rejects(()=>checkSource(bad),/章节/)
  }
  globalThis.fetch=async(url,opts)=>{
    hits.push(url)
    assert.equal(opts.redirect,'error')
    assert.equal(opts.credentials,'omit')
    assert.deepEqual(Object.keys(opts.headers).sort(),['Accept','User-Agent'])
    assert.ok(opts.signal instanceof AbortSignal)
    const u=new URL(url)
    assert.equal(u.hostname,'api.github.com')
    const chapter=chapters.apiBody
    if(!u.pathname.endsWith('/commits'))return Response.json({full_name:chapter.repo,archived:false,stargazers_count:109685})
    assert.equal(u.searchParams.get('sha'),'master')
    assert.equal(u.searchParams.get('path'),chapter.path)
    assert.equal(u.searchParams.get('per_page'),'1')
    return Response.json([{sha:chapter.rev,commit:{committer:{date:chapter.updated+'T12:11:00Z'}}}])
  }
  const [a,b]=await Promise.all([checkSource('apiBody'),checkSource('apiBody')])
  assert.equal(a.ok,true)
  assert.equal(a.stars,109685)
  assert.equal(a.updated,chapters.apiBody.updated)
  assert.deepEqual(a,b)
  assert.deepEqual(await checkSource('apiBody'),b)
  assert.equal(hits.length,2)
  globalThis.fetch=async()=>new Response('',{status:403})
  assert.match((await checkSource('fused')).message,/限制/)
  globalThis.fetch=async()=>Response.json({})
  assert.equal((await checkSource('torchLab')).ok,false)
  globalThis.fetch=async()=>{throw Error('offline')}
  assert.equal((await checkSource('tinyTensor')).ok,false)
}finally{globalThis.fetch=original}

const {session,stop}=await serve(17527)
try{
  const {api}=await session()
  for(const answer of ['constructor','unknown',{code:'anything'}]){
    assert.match((await api('scaffold',{op:'kit-run',answer},false)).error,/示例/)
    assert.match((await api('scaffold',{op:'source-status',answer},false)).error,/章节/)
  }
  const open=await api('scaffold',{op:'open'})
  if(open.canDownload){
    const r=await api('scaffold',{op:'kit-archive',code:'not in package'})
    assert.ok(r.ok&&Buffer.from(r.zip,'base64').slice(0,2).toString()==='PK')
  }
  if(process.argv.includes('--cpu')){
    const python=process.env.EDGELAB_TOOLKIT_PYTHON||join('.local','tools','toolkit',...(process.platform==='win32'?['Scripts','python.exe']:['bin','python']))
    let count=0

    for(const [id,d] of Object.entries(demos)){
      const result=await api('scaffold',{op:'kit-run',answer:id,code:'ignored_user_code'})
      if(d.engine==='extra'&&!existsSync(python)){
        assert.match(result.message,/环境/)
        continue
      }
      assert.ok(result.ok&&result.output&&!result.output.includes('ignored_user_code'),id+' '+result.message)
      count++
    }
    console.log('Toolkit | '+count+'/15 runnable fixtures verified'+(count===15?'':' (optional environment unavailable)'))
  }
}finally{stop()}
console.log('Toolkit | 14 lessons, 22 recent chapters, cached public metadata, deliberate failures, ZIP and allowlists passed')
