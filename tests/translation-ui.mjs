// Synthetic-only test. Intercept every plugin operation inside a separate browser context.
import assert from 'node:assert/strict'
import {browser} from './browser.mjs'
import {documentBytes} from './fixture-pdf.mjs'
import {cleanPdfSelection} from '../src/pdfClean.js'

// Verify ICME/IEEE margin line numbers glued to selection are stripped without breaking real text.
assert.equal(
  cleanPdfSelection('Edge multimedia systems classify human states from multi-2\nsensor streams. Training separate models for diverse sensor3\nconfigurations is costly, while runtime failures require\nadaptive4\ninference under tight edge budgets. Distilling complete\nsensor5'),
  'Edge multimedia systems classify human states from multi-sensor streams. Training separate models for diverse sensor configurations is costly, while runtime failures require adaptive inference under tight edge budgets. Distilling complete sensor'
)
assert.equal(cleanPdfSelection('2 First line\n3 Second line\n4 Third line'), 'First line Second line Third line')
assert.equal(cleanPdfSelection('Table 1 shows 81.48% macro-F1 across 5 datasets.'), 'Table 1 shows 81.48% macro-F1 across 5 datasets.')
process.env.EDGELAB_ZOTERO_PORT='23998'
const {page:p,close,issues,snap}=await browser(17486)
const tapped=[]
const btn=(name,root=p)=>root.getByRole('button',{name,exact:true})
const modal=p.getByRole('dialog')
try{
  const pdf={title:'Synthetic Attachment',key:'AAAAA112'}
  const item={key:'AAAAA111',title:'Synthetic Article',authors:'Demo',type:'journalArticle',pdfs:[pdf],collections:[],localFolders:[],tags:[],date:'2025',abstract:'',doi:''}
  const mock={items:[item],online:true,folders:[],collections:[],trash:[],rev:0,offlineTranslator:true,
    plugins:{bridge:'Test',translate:'Test',zotero:'Test',pdf2zh:'Test',connected:true,providers:['demo-one','demo-two']}}
  await p.route('**/api/papers',r=>r.fulfill({json:mock}))
  await p.route('**/api/paper',r=>r.fulfill({json:{kind:'pdf',file:'/documents/AAAAA112.pdf'}}))
  await p.route('**/documents/AAAAA112.pdf',r=>r.fulfill({contentType:'application/pdf',body:documentBytes()}))
  await p.route('**/api/organize',async r=>{
    const payload=r.request().postDataJSON()
    tapped.push(payload)
    if(payload.op==='translate'){
      if(payload.provider==='demo-one')return r.fulfill({json:{text:'模拟译文 A'}})
      if(payload.provider==='demo-two')return r.fulfill({status:400,json:{error:'模拟服务未启用。'}})
    }
    if(payload.op==='pdf2zh')return r.fulfill({json:{submitted:true}})
    return r.fulfill({status:403,json:{error:'Blocked'}})
  })
  await btn('论文库',p.locator('[data-testid=workspace-nav]')).click()
  await p.locator('.paperRow h4').filter({hasText:'Synthetic Article'}).click()
  await btn('开始阅读').click()
  await p.locator('.textLayer span').first().dblclick()
  await btn('翻译',p.locator('.selectTools')).click()
  await btn('Zotero 翻译').click()
  const area=p.getByLabel('待翻译文字')
  const edited='The toy opens a yellow bag.'
  await area.fill(edited)
  await btn('阅读笔记',p.locator('.readingAside')).click()
  await btn('翻译',p.locator('.readingAside')).click()
  assert.equal(await area.inputValue(),edited)
  const pick=p.getByLabel('本次翻译服务')
  await pick.selectOption('demo-one')
  assert.equal(tapped.length,0)
  await btn('发送选段给 Zotero 翻译').click()
  await p.locator('.translationResult p').filter({hasText:'模拟译文 A'}).waitFor()
  const transFont=await p.locator('.translationResult p').evaluate(e=>globalThis.getComputedStyle(e).fontFamily)
  assert.match(transFont,/SimSun|Songti|STSong|serif/i)
  assert.deepEqual(tapped[0],{op:'translate',scope:'zotero',text:edited,provider:'demo-one',confirmed:true})
  await pick.selectOption('demo-two')
  await btn('发送选段给 Zotero 翻译').click()
  await p.getByText('模拟服务未启用。').waitFor()
  assert.equal(await p.locator('.translationResult').count(),0)
  await btn('改用本机离线').click()
  assert.equal(await area.inputValue(),edited)
  assert.equal(tapped.length,2)
  await btn('PDF2zh 全文').click()
  const send=btn('确认发送这份 PDF',modal)
  assert(await send.isDisabled())
  await btn('取消',modal).click()
  assert.equal(tapped.length,2)
  await btn('PDF2zh 全文').click()
  assert(await send.isDisabled())
  await modal.getByRole('checkbox').check()
  await send.click()
  await modal.waitFor({state:'hidden'})
  assert.equal(tapped.length,3)
  assert.equal(tapped[2].op,'pdf2zh')
  assert.equal(tapped[2].key,pdf.key)
  assert.equal(tapped[2].confirmed,true)
  assert(!tapped[2].text)
  // Opt in to Zotero-style instant selection translation and verify auto-dispatch + floating Songti card.
  await p.getByTitle('取消选择').click()
  await btn('Zotero 翻译').click()
  await pick.selectOption('demo-one')
  await p.getByRole('switch',{name:'划词即译'}).click()
  await p.locator('.textLayer span').nth(1).dblclick()
  await p.getByTestId('float-translation').locator('.floatTransBody').filter({hasText:'模拟译文 A'}).waitFor()
  const floatFont=await p.getByTestId('float-translation').locator('.floatTransBody').evaluate(e=>globalThis.getComputedStyle(e).fontFamily)
  assert.match(floatFont,/SimSun|Songti|STSong|serif/i)
  const beforeDrag=await p.getByTestId('float-translation').boundingBox()
  const handle=await p.getByTestId('float-translation-handle').boundingBox()
  await p.mouse.move(handle.x+24,handle.y+handle.height/2)
  await p.mouse.down()
  await p.mouse.move(handle.x-90,handle.y-80,{steps:4})
  await p.mouse.up()
  const afterDrag=await p.getByTestId('float-translation').boundingBox()
  assert(Math.abs(afterDrag.x-beforeDrag.x)>20||Math.abs(afterDrag.y-beforeDrag.y)>20,'floating translation should move on drag')
  assert.equal(tapped.length,4)
  assert.equal(tapped[3].op,'translate')
  assert.deepEqual(issues.filter(x=>!x.includes('400')),[])
  console.log('Simulated browser only | provider selection, manual dispatch, edited text, provider failure, offline fallback, full document consent and selection verified')
}catch(e){
  await snap('translation-ui-error')
  throw e
}finally{await close()}
