import {createRequire} from 'node:module'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {root} from '../core/paths.mjs'
import {serve} from './serve.mjs'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.EDGELAB_PLAYWRIGHT||'playwright-core')
export const studyBrowser=port=>browser(port,false,false,'','study')
export async function browser(port=17441,real=false,openOnly=false,lessonId="",entry="learn"){
  const local=real?{url:'http://127.0.0.1:'+port,stop:()=>{}}:await serve(port)
  const agent=await chromium.launch({executablePath:process.env.EDGELAB_EDGE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-features=msEdgeSidebarV2,msEdgeSidebar','--disable-background-networking','--no-first-run']})
  const page=await agent.newPage({viewport:{width:1440,height:900},locale:'zh-CN',deviceScaleFactor:1})
  const issues=[]
  page.on('pageerror',e=>{console.log('PAGE ERROR',e.message.slice(0,240));issues.push(e.message)})
  page.on('console',s=>{if(s.type()==='error'&&!s.text().includes('favicon')){console.log('console',s.text().slice(0,200));issues.push(s.text())}})
  page.setDefaultTimeout(8000)
  await page.goto(local.url+(entry==='study'?'/':lessonId?"#learn/"+lessonId:"#learn"))
  if(entry==='study')await page.getByTestId('study-preview').waitFor()
  else if(openOnly)await page.waitForSelector('[data-testid=workspace-nav]')
  else {
    await page.waitForSelector('[data-testid=learning-pane] h1')
    await page.waitForSelector('.monaco-editor .view-lines')
  }
  const dir=join(root,'tests/output')
  mkdirSync(dir,{recursive:true})
  async function snap(name,width,height,wait=600){
    if(width)await page.setViewportSize({width,height})
    await page.waitForTimeout(wait)
    await page.screenshot({path:join(dir,name+'.png'),animations:'disabled'})
  }
  return {...local,agent,page,snap,issues,close:async()=>{await agent.close();local.stop()}}
}
