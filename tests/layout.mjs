import {browser} from './browser.mjs'
import assert from 'node:assert/strict'

const {page:p,snap,close,issues}=await browser(17472)
const widths=[320,360,375,390,412,530,610,611,740,768,800,801,810,811,875,900,925,926,1000,1010,1011,1080,1120,1121,1150,1181,1240,1241,1280,1366,1440,1920]
const overflow=[]
const inspect=async(selector,name)=>{
  for(const part of selector.split(','))assert(await p.locator(part).count()>0,'missing '+part+' at '+name)
  const errors=await p.evaluate(sel=>Array.from(globalThis.document.querySelectorAll(sel)).flatMap(el=>{
    const r=el.getBoundingClientRect()
    if(r.width<1)return []
    const gap=Math.round(Math.max(0,el.scrollWidth-el.clientWidth,r.right-globalThis.innerWidth,-r.left))
    if(gap<=1)return []
    return [el.className+':'+gap]
  }),selector)
  if(errors.length)overflow.push([name,...errors])
}
const view=async width=>{
  await p.setViewportSize({width,height:width>1250?800:820})
  await p.waitForTimeout(78)
}
try{
  for(const w of widths){
    await view(w)
    if(w<820&&!(await p.locator('[data-testid=code-pane]').isVisible()))await p.locator('[data-testid=mobile-head] .switcher button').last().click()
    await inspect('[data-testid=studio-header],[data-testid=header-actions],[data-testid=workspace-nav],[data-testid=code-pane] [data-testid=editor-header],[data-testid=editor-actions],[data-testid=tab-strip],[data-testid=studio],[data-testid=mobile-head]','work'+w)
    if(w===320||w===1011)await snap('layout-'+w)
  }
  await p.locator('[data-testid=today]').click()
  for(const w of [320,375,390,475,640,1180,1366]){
    await view(w)
    await inspect('[data-testid=dialog],[data-testid=dialog-body],[data-testid=hub],[data-testid=daily-bottom],[data-testid=daily-pick],[data-testid=daily-steps]','today'+w)
    if(w===390)await snap('layout-today')
  }
  await p.keyboard.press('Escape')
  await p.getByText('实验室',{exact:true}).click()
  await p.getByText('记录实验',{exact:true}).first().click()
  for(const w of [320,375,390,475,640,800,1011,1180,1366]){
    await view(w)
    await inspect('[data-testid=lab-page],[data-testid=page-wrap],[data-testid=lab-panel],[data-testid=page-title],[data-testid=page-tabs]','lab'+w)
    if(w===375)await snap('layout-lab')
  }
  assert.deepEqual(issues,[])
  if(overflow.length)console.log('Overflow',JSON.stringify(overflow))
  assert.equal(overflow.length,0)
  console.log('Layout widths checked',widths.length,'from',widths[0],'to',widths.at(-1))
}finally{await close()}
