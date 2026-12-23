import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'
import {startCards as cards,placementVersion as version} from '../content/cpp-start.mjs'
import {documentBytes} from './fixture-pdf.mjs'

process.env.EDGELAB_ZOTERO_PORT='23998'
const {agent,url,page:p,session,issues,close,snap,home}=await browser(17553,false,false,'cpp_ref')
const {api}=await session()
const database=()=>JSON.parse(readFileSync(join(home,'progress.json'),'utf8'))
const el=(k,page=p)=>page.getByTestId(k)
const pop=async (page=p)=>{
  await el('start-course',page).first().click()
  await el('placement',page).waitFor()
  await el('placement-picks',page).locator('button:not(:disabled)').first().waitFor()
}
const answer=async(page,label)=>{
  await el('placement-picks',page).getByRole('button',{name:String(label),exact:true}).click()
}
const escape=async page=>{await page.keyboard.press('Escape');await el('dialog',page).waitFor({state:'hidden'})}
const capture=async page=>{
  const pdf={title:'Test PDF',key:'YAAA1112'}
  const item={key:'YAAA1111',title:'Local paper',authors:'Demo',type:'journalArticle',pdfs:[pdf],collections:[],localFolders:[],tags:[],date:'2025',abstract:'',doi:''}
  const mock={items:[item],online:true,folders:[],collections:[],trash:[],rev:0,offlineTranslator:true,plugins:{connected:false,providers:[]}}
  await page.route('**/api/papers',r=>r.fulfill({json:mock}))
  await page.route('**/api/paper',r=>r.fulfill({json:{kind:'pdf',file:'/documents/YAAA1112.pdf'}}))
  await page.route('**/documents/YAAA1112.pdf',r=>r.fulfill({contentType:'application/pdf',body:documentBytes()}))
}
const readPaper=async page=>{
  await page.keyboard.press('Alt+4')
  await el('library-record',page).filter({hasText:'Local paper'}).click()
  await page.getByRole('button',{name:'开始阅读',exact:true}).click()
  await el('pdf-filter',page).waitFor()
}
const stored=async test=>{
  for(let i=0;i<70;i++){
    const record=await api('init')
    if(test(record))return record
    await p.waitForTimeout(70)
  }
  assert.fail('Timed out waiting for server-side learning data')
}
try{
  const first=await api('init')
  const key='edge:cpp-start-1-'+first.spaceId,valid=[cards[0].value,null]
  for(const data of [{op:'import',answers:[1000]},{op:'import',answers:[...Array(10)].map(()=>null)},{op:'append',index:0,value:'3'},{op:'append',index:1,value:null},{op:'append',index:0,value:0,version:99},{op:'reset',base:-1}]){
    assert((await api('placement',{version,base:0,...data},false)).error)
  }
  assert.equal((await api('init')).placement.revision,0)
  await p.evaluate(key=>globalThis.localStorage.setItem(key,'[999]'),key)
  await p.reload();await el('learning-pane').waitFor();await pop()
  assert.match(await el('placement-caption').innerText(),/1\s*\/\s*9/)
  assert.equal((await api('init')).placement.revision,0)
  await escape(p)
  await p.evaluate(({key,valid})=>globalThis.localStorage.setItem(key,JSON.stringify(valid)),{key,valid})
  await p.reload();await el('learning-pane').waitFor()
  const imported=await stored(x=>x.placement.revision===1)
  assert.deepEqual(imported.placement.gaps,['cpp_ref'])
  assert.equal(imported.placement.correct,1)
  assert.deepEqual(database().placement.answers,valid)
  assert(!('correct' in database().placement))
  await p.evaluate(()=>globalThis.localStorage.clear())
  await p.reload()
  await pop()
  assert.match(await el('placement-caption').innerText(),/3\s*\/\s*9/)
  const second=await agent.newPage({viewport:{width:1440,height:900}})
  await second.goto(url+'/#learn/cpp_ref')
  await pop(second)
  await answer(p,cards[2].value)
  await el('placement-feedback').waitFor()
  await answer(second,'还不确定')
  await el('placement-message',second).waitFor()
  assert.match(await el('placement-message',second).innerText(),/另一窗口/)
  assert.match(await el('placement-caption',second).innerText(),/4\s*\/\s*9/)
  assert.deepEqual(database().placement.answers,[...valid,cards[2].value])
  await escape(p)
  await el('today').click()
  await el('hub').locator(':scope>.switcher').getByText('能力图谱').click()
  await el('skill-diagnosis').waitFor()
  assert.match(await el('skill-placement').innerText(),/已答 3.*答对 2/)
  assert.match(await el('skill-ref_ptr').innerText(),/0 \/ 7/)
  assert.match(await el('focus-gaps').innerText(),/谁会被修改/)
  for(const w of [320,390,900,1440]){
    await p.setViewportSize({width:w,height:900})
    assert(await el('skill-diagnosis').evaluate(e=>e.scrollWidth-e.clientWidth<=1))
  }
  await snap('v21-placement')
  await escape(p)
  await el('placement-again',second).click()
  await el('placement-reset',second).click()
  await el('placement-reset',second).waitFor({state:'hidden'})
  assert.match(await el('placement-caption',second).innerText(),/1\s*\/\s*9/)
  assert.equal(database().placement.revision,3)
  assert.deepEqual(database().placement.answers,[])
  await second.close()
  await p.evaluate(({key,valid})=>globalThis.localStorage.setItem(key,JSON.stringify(valid)),{key,valid})
  await p.reload();await pop()
  assert.match(await el('placement-caption').innerText(),/1\s*\/\s*9/)
  assert.equal((await api('init')).placement.revision,3)
  assert.deepEqual((await api('init')).progress,first.progress)
  await escape(p)
  await capture(p)
  await p.getByTitle('切换浅色模式').click()
  await el('today').click()
  await el('mode-review').click()
  await escape(p)
  await p.keyboard.press('Control+i')
  await el('assistant').waitFor()
  await readPaper(p)
  await el('pdf-filter').selectOption('warm')
  const saved=await stored(({settings:s})=>s.pdfFilter==='warm'&&s.theme==='light'&&s.drawerOpen===true&&s.sessionMode==='review')
  assert.equal(saved.placement.revision,3)
  const fresh=await agent.newPage({viewport:{width:1440,height:900}})
  await capture(fresh)
  await fresh.goto(url+'/#learn/cpp_ref')
  await el('assistant',fresh).waitFor()
  assert.equal(await fresh.locator('html').getAttribute('data-theme'),'light')
  await el('today',fresh).click()
  assert.equal(await el('mode-review',fresh).getAttribute('aria-pressed'),'true')
  await escape(fresh)
  await fresh.keyboard.press('Control+i')
  await el('assistant',fresh).waitFor({state:'hidden'})
  await readPaper(fresh)
  assert.equal(await el('pdf-filter',fresh).inputValue(),'warm')
  await stored(({settings:s})=>s.drawerOpen===false)
  await fresh.close()
  assert.deepEqual(issues,[])
  console.log('Placement and preferences | migration, invalid values, restart after clear, simultaneous tabs, durable reset, skill gaps, no grading, theme, drawer open/closed, training mode, PDF paper across browsers')
}catch(e){await snap('placement-error');throw e}finally{await close()}
