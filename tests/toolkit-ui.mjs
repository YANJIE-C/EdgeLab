import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {studyBrowser} from './browser.mjs'
import {checkStudyMentor} from './study-mentor.mjs'
import {lessons,topics} from '../content/toolkit-lessons.mjs'
import {chapterUrl,chapters} from '../content/course-sources.mjs'
import {trainingId} from '../content/training-project.mjs'

const cpu=process.argv.includes('--cpu')
const {page:p,url,home,issues,close,session,snap}=await studyBrowser(17528)
const {api}=await session()
const el=k=>p.getByTestId(k),click=k=>el(k).click()
const guide=async()=>{await click('study-lessons');await click('study-toolkit');await el('kit-title').waitFor()}
const esc=async()=>{await p.keyboard.press('Escape');await el('kit-guide').waitFor({state:'hidden'})}
const verify=[],blocked=[]
const size=async(width,label)=>{
  await p.setViewportSize({width,height:width<500?720:856})
  const extra=await el('kit-guide').evaluate(e=>[e,e.querySelector('.kitMain'),e.querySelector('.kitSidebar'),e.closest('.modalBody')].map(t=>t.scrollWidth-t.clientWidth))
  assert.ok(extra.every(v=>v<=1),label+' '+width+' '+extra.join(','))
}
const run=async id=>{
  await click('kit-run-'+id)
  await el('kit-output-'+id).locator('pre').waitFor({timeout:75000})
}
await p.route('**/api/{mentor-send,coach,translate,exp-exec,exp-hosts,exp-write,device,gpu}',r=>{
  blocked.push(r.request().url())
  return r.abort()
})
await p.route('**/api/scaffold',async r=>{
  const body=r.request().postDataJSON()
  if(body.op!=='source-status')return r.continue()
  verify.push(body)
  return r.fulfill({json:verify.length===1?{ok:true,stars:134567,rev:'c'.repeat(40),checked:Date.now(),updated:'2026-12-26'}:{ok:false,message:'离线，使用内置记录。'}})
})
try{
  const canDownload=(await api('scaffold',{op:'open'})).canDownload
  await click('study-lessons')
  await click('sc-tab-map')
  await click('path-toolkit')
  await el('kit-title').waitFor()
  await esc()
  await click('study-return')
  await guide()
  assert.equal(await el('kit-title').innerText(),lessons.pack.title)
  assert.equal(await el('kit-progress').innerText(),'0 / 14 节')
  await el('kit-input').fill('private-answer')
  await click('kit-check')
  assert.equal(await el('kit-help').isVisible(),true)
  await click('kit-jump')
  assert.equal(await el('kit-source-torchLab').locator('a').first().getAttribute('href'),chapterUrl('torchLab'))
  await click('kit-verify-torchLab')
  await el('kit-source-torchLab').getByText(/文件提交有变化/).waitFor()
  assert.match(await el('kit-source-torchLab').innerText(),/134,567/)
  await click('kit-verify-tinyTensor')
  await el('kit-source-tinyTensor').getByText(/离线/).waitFor()
  assert.deepEqual(verify,[{op:'source-status',answer:'torchLab'},{op:'source-status',answer:'tinyTensor'}])
  assert.equal(await el('kit-progress').innerText(),'0 / 14 节')
  await esc()
  await p.reload()
  await guide()
  assert.equal(await el('kit-input').inputValue(),'private-answer')
  await checkStudyMentor(p,{click:async()=>{
    if(!await el('kit-guide').count())await guide()
    await click('kit-ask')
  }},lessons.pack.scenario,'private-answer')
  await guide()
  let seen=0
  for(const topic of topics){
    for(const [level,id] of topic.units.entries()){
      const l=lessons[id]
      await click('kit-topic-'+topic.id)
      await click('kit-level-'+level)
      assert.equal(await el('kit-title').innerText(),l.title)
      for(const [key] of l.readings){
        const links=el('kit-source-'+key).locator('a')
        assert.equal(await links.first().getAttribute('href'),chapterUrl(key))
        assert.equal(await links.last().getAttribute('href'),chapterUrl(key,true))
        assert.ok((await el('kit-source-'+key).innerText()).includes(chapters[key].updated))
      }
      await size(340,id)
      await size(1370,id)
      await click('kit-hint')
      assert.match(await el('kit-help').innerText(),/./)
      await el('kit-input').fill(l.accept[0])
      await el('kit-input').press('Enter')
      await el('kit-input').filter({visible:true}).waitFor()
      assert.equal(await el('kit-input').inputValue(),'')
      await el('kit-input').fill('wrong')
      await click('kit-check')
      assert.ok((await el('kit-help').innerText()).includes(l.transferHint))
      await el('kit-input').fill(l.answers[0])
      await click('kit-check')
      await el('kit-complete').waitFor()
      assert.equal(await el('kit-progress').innerText(),(++seen)+' / 14 节')
      if(cpu&&['pack','buffer'].includes(id))await run(id)
    }
  }
  await click('kit-next')
  await el('kit-project').waitFor()
  const extra=process.env.EDGELAB_TOOLKIT_PYTHON||join('.local','tools','toolkit',...(process.platform==='win32'?['Scripts','python.exe']:['bin','python']))
  if(cpu&&existsSync(extra))await run('project')
  if(canDownload){
    const [dl]=await Promise.all([p.waitForEvent('download'),click('kit-download')])
    const path=join(home,'edge-toolkit.zip')
    await dl.saveAs(path)
    assert.equal(readFileSync(path).subarray(0,2).toString(),'PK')
  }
  await click('kit-resume')
  await click('kit-template')
  await el('scaffold-studio').waitFor()
  assert.match(await el('scaffold-pick-triton_fused_op').getAttribute('class'),/active/)
  await click('scaffold-guide')
  await click('kit-topic-board')
  await click('kit-template')
  await p.locator('[data-testid=scaffold-pick-trt_pipeline].active').waitFor()
  await p.goto(url+'/#learn/edge30')
  await p.setViewportSize({width:1450,height:900})
  await el('training-desk').waitFor()
  await click('training-kit')
  assert.equal(await el('kit-title').innerText(),lessons.pack.title)
  assert.equal(await el('kit-progress').innerText(),'14 / 14 节')
  await click('kit-redo')
  assert.equal(await el('kit-progress').innerText(),'13 / 14 节')
  await click('kit-topic-onnx')
  await click('kit-level-1')
  await click('kit-day')
  await el('plan-title').filter({hasText:'核对两套'}).waitFor()
  await click('training-kit')
  assert.equal(await el('kit-title').innerText(),lessons.runtime.title)
  await size(390,'training')
  await el('kit-select').selectOption('env')
  assert.equal(await el('kit-title').innerText(),lessons.lock.title)
  await esc()
  await p.setViewportSize({width:1450,height:900})
  await click('rail-scaffold')
  await el('kit-title').waitFor()
  await esc()
  assert.equal(await el('course-project-picker').inputValue(),trainingId)
  assert.deepEqual(blocked,[])
  assert.equal(verify.length,2)
  assert.deepEqual(issues,[])
  console.log('Toolkit UI | 14 attempts and transfer checks, 22 GitHub chapters, mobile, drafts, opt-in mentor, examples, templates and course return passed')
}catch(e){
  await snap('toolkit-failure',null,null,80)
  throw e
}finally{await close()}
