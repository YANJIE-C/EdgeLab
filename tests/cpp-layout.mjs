import assert from 'node:assert/strict'
import {cppLessons} from '../content/cpp.mjs'
import {library} from '../content/lessons.mjs'
import {browser} from './browser.mjs'
const {page:p,snap,url,issues,close}=await browser(17492)
const errors=[]
async function inspect(id){
  const required=['learning-pane','learning-tabs','task-brief','lesson-content','editor-header','editor-actions']
  if(id.endsWith(' trace'))required.push('cpp-trace','trace-code','trace-tools','trace-board','observation')
  if(id.endsWith(' why'))required.push('rationale','syntax-list')
  if(id.endsWith(' decide'))required.push('decision','decision-result')
  if(id.endsWith(' transfer'))required.push('transfer-page')
  const missing=await p.evaluate(ids=>ids.filter(k=>!globalThis.document.querySelector('[data-testid="'+k+'"]')),required)
  assert.deepEqual(missing,[],id+' missing selectors')
  const bad=await p.evaluate(()=>[...globalThis.document.querySelectorAll('[data-testid=learning-pane],[data-testid=learning-tabs],[data-testid=cpp-trace],[data-testid=trace-code],[data-testid=trace-board],[data-testid=choice-table],[data-testid=transfer-page],[data-testid=assistant],[data-testid=syntax-help],[data-testid=trace-cells]>div,[data-testid=trace-tools],[data-testid=lesson-continue],[data-testid=lesson-content],[data-testid=observation],[data-testid=lab-box],[data-testid=code-pane],[data-testid=lesson-location],[data-testid=case-table],[data-testid=editor-header],[data-testid=editor-actions],[data-testid=task-brief],[data-testid=decision],[data-testid=edge-principle],[data-testid=syntax-list],[data-testid=rationale],[data-testid=dialog-body],[data-testid=compare-runs],[data-testid=progress-rows]')].flatMap(e=>{
    const rect=e.getBoundingClientRect()
    if(!rect.width||!rect.height||e.scrollWidth<=e.clientWidth+3)return []
    return [e.className+': '+e.clientWidth+'/'+e.scrollWidth]
  }))
  if(bad.length)errors.push([id,...bad])
}
const pick=async id=>{
  await p.evaluate(hash=>{globalThis.location.hash=hash},'learn/'+id)
  const l=[...cppLessons,...library].find(q=>q.id===id)
  await p.locator('[data-testid=learning-pane] h1').filter({hasText:l.title}).waitFor()
}
const click=async s=>p.locator(s).first().click()
try{
  for(const width of [1440,1070,390,320]){
    await p.setViewportSize({width,height:width<400?760:860})
    for(const l of cppLessons){
      await pick(l.id)
      await inspect(l.id+' '+width+' trace')
      await click('[data-testid=trace-code] button:last-child')
      await click('[data-testid=observation] summary')
      await inspect(l.id+' '+width+' manual')
      await click('[data-testid=lesson-why]')
      await inspect(l.id+' '+width+' why')
      await click('[data-testid=lesson-case]')
      if(await p.locator('[data-testid=lab-try]').count())await click('[data-testid=lab-try] summary')
      await click('[data-testid=decision-option]')
      await p.locator('[data-testid=decision-result]').waitFor()
      await inspect(l.id+' '+width+' decide')
      await click('[data-testid=lesson-transfer]')
      await inspect(l.id+' '+width+' transfer')
    }
    if(width===320||width===1440){
      for(const l of library){
        await pick(l.id)
        await click('[data-testid=lesson-why]')
        await p.locator('[data-testid=edge-principle]').waitFor()
        await inspect(l.id+' '+width+' edge')
      }
    }
    console.log(width,'checked',errors.length)
    if(errors.length){console.log([...new Set(errors.flatMap(e=>e.slice(1)))].slice(0,12));await snap('cpp-overflow-'+width)}
  }
  await p.goto(url+'/#learn/cpp_ref')
  await p.locator('[data-testid=learning-pane] h1').filter({hasText:'传值与引用'}).waitFor()
  await p.locator('[data-testid=mobile-head] .btn').first().click()
  // The placement dialog intentionally locks Escape while loading its revision.
  const loaded=p.waitForResponse(r=>r.url()===url+'/api/placement'&&r.request().method()==='POST')
  await p.locator('[data-testid=dialog] [data-testid=start-course]').click()
  assert.equal((await loaded).ok(),true)
  await p.getByTestId('placement-picks').locator('button:not(:disabled)').first().waitFor()
  await inspect('320 placement')
  await p.keyboard.press('Escape')
  await p.getByTestId('dialog').waitFor({state:'hidden'})
  await p.locator('[data-testid=mobile-head] .switcher button').last().click()
  await click('[data-testid=syntax-open]')
  await p.getByTestId('syntax-help').waitFor()
  await inspect('320 syntax')
  await p.keyboard.press('Escape')
  await p.getByTestId('dialog').waitFor({state:'hidden'})
  assert.deepEqual(errors.slice(0,8),[])
  assert.deepEqual(issues,[])
}finally{await close()}
