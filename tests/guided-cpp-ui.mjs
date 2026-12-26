import assert from 'node:assert/strict'
import {studyBrowser} from './browser.mjs'
import {checkStudyMentor} from './study-mentor.mjs'
import {findCpp,publicCpp} from '../content/cpp.mjs'
import {cppSolve} from './cpp-solutions.mjs'

const {page:p,close,issues,url,snap,session}=await studyBrowser(17522)
const {api}=await session()
const id=n=>p.getByTestId(n),s=n=>id('study-'+n),g=n=>id('cpp-guided-'+n)
const start=async key=>{await s('lessons').click();await s(key).click()}
const write=async code=>{
  await g('editor').locator('.view-lines').click()
  await p.keyboard.press('Control+a')
  await g('editor').locator('textarea').first().evaluate((el,x)=>{
    const c=new globalThis.DataTransfer()
    c.setData('text/plain',x)
    el.dispatchEvent(new globalThis.ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:c}))
  },code)
}
async function run(){
  const wait=p.waitForResponse(r=>r.url().endsWith('/api/check'),{timeout:48000})
  await g('run').click()
  const {result}=await (await wait).json()
  await p.waitForFunction(()=>!globalThis.document.querySelector('[data-testid="cpp-guided-run"]')?.disabled)
  return result
}
async function visit(l){
  await s('lessons').click()
  const btn=s('lesson-'+l.id)
  if(!await btn.isVisible())await btn.locator('..').locator('summary').click()
  await btn.click()
  await s('cpp').locator('.studyHero h1').filter({hasText:l.title}).waitFor()
}
const noOverflow=async (label,width)=>{
  await p.setViewportSize({width,height:860})
  await p.waitForTimeout(130)
  const extra=await id('lab-page').evaluate(e=>e.scrollWidth-e.clientWidth)
  assert.ok(extra<=1,label+' '+width+' '+extra)
}
try{
  await s('preview').waitFor()
  await start('cpp-course')
  await id('cpp-preview').waitFor()
  const first=findCpp('cpp_values')
  assert.equal(await s('cpp').locator('h1').innerText(),first.title)
  assert.equal(await g('editor').count(),0)
  await id('trace-step').fill('3')
  await snap('study-cpp',1366,768,200)
  await noOverflow('preview',390)
  await snap('study-cpp-mobile',390,900,130)
  await p.setViewportSize({width:1366,height:820})
  await id('cpp-predict').fill('2')
  await id('cpp-compare').click()
  await s('cpp').locator('.retry').waitFor()
  await id('cpp-prediction-help').click()
  assert.match(await id('cpp-prediction-why').innerText(),/5 ÷ 2 = 2.5/)
  await id('cpp-predict').fill('2.5')
  await id('cpp-compare').click()
  await id('cpp-seen').waitFor()
  await p.reload()
  await id('cpp-seen').waitFor()
  await id('cpp-write').click()
  await g('editor').locator('.view-lines').waitFor()
  assert.equal((await run()).status,'fail')
  assert.match(await g('result').innerText(),/实际.*2.*预期.*2\.5/s)
  await g('hint').click()
  await s('cpp').locator('.scHints').waitFor()
  await snap('study-cpp-feedback',1440,890,150)
  await checkStudyMentor(p,g('ask'),first.title,first.starter)
  await write(cppSolve(first))
  assert.equal((await run()).status,'pass')
  await g('next').click()
  await g('recall').waitFor()
  const decision=k=>g('recall').getByTestId('decision-option').filter({hasText:first.quiz[k]})
  await decision(3).click()
  await g('recall').locator('.choiceNote.wrong').waitFor()
  await decision(1).click()
  await g('recall').locator('.choiceNote.good').waitFor()
  await snap('study-cpp-applied',1366,768,110)
  await noOverflow('apply',350)
  await p.setViewportSize({width:1350,height:830})
  await id('cpp-continue').click()
  await s('cpp').locator('h1').filter({hasText:findCpp('cpp_loop').title}).waitFor()
  const status=(await api('init')).progress[first.id]
  assert.ok(status.cleared&&status.decision.correct)
  await id('cpp-predict').fill('11')
  await id('cpp-compare').click()
  await id('cpp-seen').waitFor()
  await visit(findCpp('cpp_ref'))
  await id('cpp-skip').click()
  const draft=findCpp('cpp_ref').starter+'// my note\n'
  await write(draft)
  await s('tools').click()
  await s('go-learn').click()
  await id('learning-pane').locator('h1').filter({hasText:findCpp('cpp_ref').title}).waitFor()
  assert.equal((await api('lesson',{id:'cpp_ref'})).code,draft)
  await p.setViewportSize({width:390,height:830})
  await s('back').click()
  await p.setViewportSize({width:1300,height:830})
  await g('editor').locator('.view-lines').waitFor()
  await p.goto(url+'/')
  await p.reload()
  await g('editor').locator('.view-lines').waitFor()
  assert.match(await g('editor').locator('.view-lines').innerText(),/note/)
  for(const lesson of publicCpp().slice(3)){
    await visit(lesson)
    await id('cpp-preview').waitFor()
    await noOverflow(lesson.id,375)
    assert.ok((await id('cpp-question').innerText()).length>12)
    await id('cpp-predict').fill(String(lesson.tests[0].expected))
    await id('cpp-compare').click()
    await id('cpp-seen').waitFor()
    await id('cpp-write').click()
    await g('editor').locator('.view-lines').waitFor()
    await noOverflow('write '+lesson.id,375)
    await p.setViewportSize({width:1280,height:800})
  }
  await start('python')
  await s('preview').waitFor()
  assert.deepEqual(issues,[])
  console.log('Guided C++ | 24 lessons, compiled fail and pass, transfer, draft shared with full desk, narrow widths OK')
}catch(e){
  await snap('study-cpp-error',null,null,130)
  throw e
}finally{await close()}
