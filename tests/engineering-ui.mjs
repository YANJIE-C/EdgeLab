import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'
import {cppLessons} from '../content/cpp.mjs'
import {library} from '../content/lessons.mjs'
import {engineeringDemos} from '../content/engineering-demos.mjs'
import {guides} from '../src/data/engineering.js'

const {page:p,issues,session,close,snap,home}=await browser(17555,false,false,'cpp_ref')
const {api}=await session()
const el=id=>p.getByTestId(id)
const jump=text=>el('guide-nav').getByRole('button',{name:new RegExp(text)}).click()
const lessons=[...cppLessons,...library]
const visit=async id=>{
  const l=lessons.find(k=>k.id===id)
  await p.evaluate(v=>{globalThis.location.hash='learn/'+v},id)
  await el('learning-pane').locator('h1').filter({hasText:l.title}).waitFor()
  await el('lesson-why').click()
  await p.locator('[data-testid="guide"][data-lesson="'+id+'"]').waitFor()
}
const check=async id=>{
  const details=await el('guide').evaluate(e=>({
    sections:[...e.querySelectorAll('[data-testid="guide-question"]')].map(n=>n.dataset.point),
    traps:e.querySelectorAll('[data-testid="guide-trap"]').length,
    rationale:e.querySelectorAll('[data-testid="rationale"] h3').length,
    rows:e.querySelectorAll('[data-testid="choice-table"] tbody tr').length,
    overflow:[e,...e.querySelectorAll('section,fieldset,table,nav,.guideActions,.guideOutcome,.guideCheck')].filter(a=>a.scrollWidth-a.clientWidth>3).map(a=>a.className),
    invalid:/undefined|\[object Object\]/.test(e.textContent)
  }))
  assert.deepEqual(details,{sections:Array.from({length:9},(_,i)=>String(i+1)),traps:2,rationale:3,rows:guides[id].rows.length,overflow:[],invalid:false},id+' at '+p.viewportSize().width)
}
try{
  const progress=(await api('init')).progress
  const original=join(home,'practice','cpp_ref.cpp')
  const saved=readFileSync(original,'utf8')
  for(const l of lessons){
    await visit(l.id)
    await check(l.id)
    if(l.id==='cpp_ref')await snap('v21-guide')
    if(l.id==='cpp_ptr'){
      await jump('对照')
      await snap('v21-const')
      assert.equal(await p.locator(':focus').getAttribute('data-point'),'8')
      assert.deepEqual(await el('choice-table').locator('tbody th').allTextContents(),['int* p','const int* p','int* const p','const int* const p'])
    }
    if(l.id==='thread_index'){
      await jump('项目')
      await el('guide-source').click()
      await el('source-editor-header').waitFor()
      assert.match(await p.locator('.sourceCode .pathLabel').innerText(),/11\s*–\s*16/)
    }
  }
  await p.getByTitle('切换浅色模式').click()
  await p.setViewportSize({width:320,height:770})
  for(const l of lessons){await visit(l.id);await check(l.id)}
  console.log('44 lessons × 2 themes and viewports, 9 sections, 2 traps, 3 rationale headings, 4 const variants, source L11–16')
  for(const [id,d] of Object.entries(engineeringDemos)){
    if(id!=='cpp_ref')await p.setViewportSize({width:1460,height:980})
    await visit(id)
    await jump('编译验证')
    assert.equal(await el('guide-demo').locator('pre').textContent(),d.code.trimEnd())
    assert(await el('guide-run').isDisabled())
    const correctIndex=d.options.indexOf(d.expected)
    const attempt=async i=>{
      await el('guide-pick').nth(i).click()
      await el('guide-run').click()
      await el('guide-output').waitFor({timeout:60000})
      assert.equal(await p.locator(':focus').getAttribute('data-testid'),'guide-output')
      assert.equal(await el('guide-output').locator('div code').innerText(),d.expected)
      assert.equal(await el('guide-output').locator('p').textContent(),d.explain)
      assert.equal(await el('guide-output').locator('b').innerText(),i===correctIndex?'预测一致':'对照一下实际输出')
      await check(id)
    }
    if(id==='cpp_ref'){
      await attempt((correctIndex+1)%3)
      await p.waitForFunction(()=>{
        const r=globalThis.document.querySelector('[data-testid=guide-output]').getBoundingClientRect()
        return r.top>0&&r.bottom<globalThis.innerHeight-44
      })
      await snap('v21-incorrect')
      await el('guide-retry').click()
      assert(await el('guide-run').isDisabled())
      assert.equal(await p.locator(':focus').getAttribute('data-testid'),'guide-pick')
    }
    await attempt(correctIndex)
    if(id==='cpp_move'){
      await el('guide-output').evaluate(e=>e.scrollIntoView({block:'end'}))
      await snap('v21-demo',1620,1130)
    }
  }
  await visit('cpp_ref')
  await jump('编译验证')
  await el('guide-edit').click()
  const dialog=p.getByRole('dialog')
  assert.equal(await dialog.getByLabel('文件名').inputValue(),'cpp_ref-compare.cpp')
  assert.match(await dialog.innerText(),/已附上 main/)
  await dialog.getByRole('button',{name:'保存副本',exact:true}).click()
  await p.locator('.studioHeader strong').filter({hasText:'cpp_ref-compare.cpp'}).waitFor()
  assert.equal((await api('files',{op:'read',path:'cpp_ref-compare.cpp'})).code.trimEnd(),engineeringDemos.cpp_ref.code.trimEnd())
  assert.equal(readFileSync(original,'utf8'),saved)
  assert.deepEqual((await api('init')).progress,progress)
  assert.deepEqual(issues,[])
  console.log('7 real in-page compiles, incorrect prediction, retry, independent editable copy, original code and progress preserved')
}finally{await close()}
