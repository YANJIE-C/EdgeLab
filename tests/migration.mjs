import {browser} from './browser.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {blank} from '../content/measure.mjs'

const {page:p,session,issues,close}=await browser(17475)
const {api}=await session()
const old=[0,1].map(i=>({at:Date.now()-10000-i,form:{...blank,a:'10 12',b:'5 7',memo:'原始记录 '+i}}))
const seed=async()=>p.evaluate(values=>{
  globalThis.localStorage.setItem('edge:records-v1',JSON.stringify(values))
  globalThis.localStorage.setItem('edge:interview-tag',JSON.stringify({pitch:'again',thread_index:'done'}))
},old)
const show=async()=>{
  await p.locator('[data-testid=workspace-nav]').getByText('实验室').click()
  await p.getByText('记录实验',{exact:true}).click()
}
try{
  await seed()
  await api('tag',{key:'thread_index',value:'again'})
  await p.reload()
  await p.locator('[data-testid=workspace-nav]').getByText('面试训练').click()
  await p.locator('.interviewContent').waitFor()
  await p.waitForTimeout(620)
  const tags=(await api('init')).tags
  assert.equal(tags.pitch,'again')
  assert.equal(tags.thread_index,'again')
  await show()
  const file=p.waitForEvent('download')
  await p.getByText('备份旧记录').click()
  assert.deepEqual(JSON.parse(readFileSync(await (await file).path(),'utf8')),old)
  assert.equal((await api('records')).count,0)
  await p.getByText('迁移旧浏览器中的 2 份实验').click()
  await p.locator('.savedRun').nth(1).waitFor()
  assert.equal(await p.evaluate(()=>globalThis.localStorage.getItem('edge:records-v1')),null)
  const stored=await api('records')
  assert.equal(stored.count,2)
  for(const r of stored.items)assert.deepEqual((await api('get-record',{key:r.id})).form,old.find(v=>v.at===r.at).form)
  await seed()
  await p.reload()
  await show()
  await p.getByText('迁移旧浏览器中的 2 份实验').click()
  await p.getByText('备份旧记录').waitFor({state:'hidden'})
  assert.equal((await api('records')).count,2)
  assert.deepEqual(issues,[])
  console.log('Legacy tags preserved current entries; old record export, explicit migration and duplicate suppression verified.')
}finally{await close()}
