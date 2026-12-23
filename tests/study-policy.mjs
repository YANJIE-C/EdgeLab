// Exercise real compiler results and durable scheduling through the local HTTP API.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {serve} from './serve.mjs'
import {solve} from './solutions.mjs'

const {stop,session,home}=await serve(17552)
try{
  const {api}=await session()
  const db=()=>JSON.parse(readFileSync(join(home,'progress.json'),'utf8'))
  const patch={theme:'light',pdfFilter:'warm',sessionMode:'interview',drawerOpen:false,wrap:true}
  await api('settings',patch)
  assert.deepEqual(db().settings,patch)
  const bad=[{theme:'Light',pdfFilter:'sepia',sessionMode:'errors',drawerOpen:'false',notASetting:1},
    {theme:false,pdfFilter:0,sessionMode:[],drawerOpen:0,last:'x'.repeat(65)},
    {theme:{value:'dark'},pdfFilter:null,drawerOpen:null,constructor:'bad',toString:'bad'}]
  for(const input of bad)assert.deepEqual(await api('settings',input),patch)
  assert.deepEqual(db().settings,patch)
  await api('settings',{theme:'dark',pdfFilter:'night',sessionMode:'review',drawerOpen:true})
  assert.deepEqual((await api('init')).settings,{theme:'dark',pdfFilter:'night',sessionMode:'review',drawerOpen:true,wrap:true})
  await api('settings',{pdfFilter:'none',sessionMode:'learn'})
  assert.equal(db().settings.sessionMode,'learn')
  assert.equal(db().settings.pdfFilter,'none')
  const [lesson,other]=(await api('init')).lessons
  const id=lesson.id
  const current=()=>db().progress[id]
  const run=async(review,doc,level,fail=false)=>{
    const item={id,review}
    if(level){
      const before=current()
      await api('hint',{...item,count:1})
      await api('hint',{...item,count:level})
      assert.equal(current().hints,level)
      assert.equal(current().help,(before?.help||0)+level)
      assert.equal(current().softHint,level===1)
      assert.equal(current().next,before?.next,'Revealing a hint must not change a scheduled date')
      assert.equal(current().lastIndependent,before?.lastIndependent)
    }
    if(fail){
      const r=await api('check',{...item,rev:doc.rev})
      assert.equal(r.result.status,'fail')
    }
    const saved=await api('save',{...item,rev:doc.rev,code:solve(lesson)})
    const pass=await api('check',{...item,rev:saved.rev})
    assert.equal(pass.result.status,'pass')
    return {p:pass.progress[id],doc:saved}
  }
  const span=(p,days)=>assert.equal((p.next-p.lastPassAt)/86400000,days)
  const review=async(level,fail=false)=>{
    const doc=await api('review',{id})
    assert.equal(current().softHint,false)
    assert.equal(current().hints,0)
    return run(true,doc,level,fail)
  }
  const first=await run(false,await api('lesson',{id}),1)
  span(first.p,1)
  assert(first.p.lastSoftHint&&!first.p.lastIndependent&&!first.p.independent)
  span((await review(0)).p,3)
  const at7=(await review(0)).p
  span(at7,7)
  const light=await review(1)
  span(light.p,7)
  assert(light.p.lastSoftHint&&!light.p.lastIndependent)
  assert.equal(light.p.independent,at7.independent)
  assert.match((await api('snapshot')).body,/轻引导通过/)
  const twice=(await api('check',{id,review:true,rev:light.doc.rev})).progress[id]
  for(const k of ['next','interval','reviews','independent','lastIndependent','lastSoftHint'])assert.equal(twice[k],light.p[k],k)
  span((await review(0)).p,14)
  const deep=await review(2)
  span(deep.p,1)
  assert(!deep.p.lastSoftHint&&!deep.p.lastIndependent)
  span((await review(0)).p,3)
  const retry=await review(1,true)
  span(retry.p,1)
  assert(!retry.p.lastSoftHint&&!retry.p.lastIndependent)
  span((await review(0)).p,3)
  span((await review(3)).p,1)
  await api('original',{id})
  assert.equal(current().softHint,false)
  for(const count of [-1,0.5,4,'1'])assert((await api('hint',{id,count},false)).error)
  const fresh={id:other.id,review:true}
  const doc=await api('review',fresh)
  const saved=await api('save',{...fresh,rev:doc.rev,code:solve(other)})
  const result=await api('check',{...fresh,rev:saved.rev})
  span(result.progress[other.id],1)
  console.log('Preferences + scheduling | exact types, unknown keys, 1 → 3 → 7, L1 holds 7, duplicate stable, independent 14, L2/L3/retry back to 1, first review 1')
}finally{stop()}
