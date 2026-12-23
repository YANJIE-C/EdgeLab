import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync,readFileSync} from 'node:fs'
import {once} from 'node:events'
import {join,resolve} from 'node:path'
import {browser} from './browser.mjs'
import {root} from '../core/paths.mjs'
import {documentBytes} from './fixture-pdf.mjs'

const cwd=resolve(process.argv[2])
assert.equal(JSON.parse(readFileSync(join(cwd,'package.json'),'utf8')).name,'edgelab-open')
const port=17485,home=mkdtempSync(join(root,'build.tmp/open-data-'))
const app=spawn(process.execPath,['server.mjs'],{cwd,windowsHide:true,env:{
  ...process.env,EDGELAB_ZOTERO_PORT:'23998',EDGELAB_PORT:String(port),EDGELAB_HOME:home,EDGELAB_PREVIEW:'0'
},stdio:['ignore','pipe','inherit']})
let b
try{
  await Promise.race([once(app.stdout,'data'),once(app,'exit').then(()=>{throw Error('App closed early')})])
  b=await browser(port,true,true)
  const {page:p,issues,snap}=b
  const btn=(name,base=p)=>base.getByRole('button',{name,exact:true})
  const nav=name=>btn(name,p.locator('[data-testid=workspace-nav]')).click()
  const modal=p.getByRole('dialog')
  const done=async name=>{await btn(name,modal).click();await modal.waitFor({state:'hidden'})}
  const requests=[]
  p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!=='http://127.0.0.1:'+port)requests.push(r.url().split('?')[0])})
  assert.equal(await p.locator('[data-testid=workspace-nav] button').count(),2)
  await btn('新建本地分类').click()
  await modal.getByLabel('分类名称').fill('论文复现')
  await done('保存到本地')
  await btn('导入 PDF').click()
  await modal.locator('input[type=file]').setInputFiles({name:'Simulated robot.pdf',mimeType:'application/pdf',buffer:documentBytes()})
  await done('导入并保存')
  await btn('开始阅读').click()
  await p.locator('.textLayer span').first().waitFor()
  await p.getByTitle(/夜间阅读/).click()
  await p.locator('.pdfView.nightPdf').waitFor()
  const committed=p.waitForResponse(r=>r.url().endsWith('/api/note')&&r.status()===200)
  await p.getByLabel('我的笔记').fill('Synthetic note 701')
  await committed
  await p.getByTitle('返回论文库').click()
  await btn('笔记 1').click()
  await p.locator('.inspectNotes button').filter({hasText:'Synthetic note'}).waitFor()
  await nav('代码库')
  await btn('创建示例').click()
  await done('保存副本')
  await p.locator('.fileBuffer .view-lines').waitFor()
  await p.getByTitle('运行当前文件',{exact:true}).click()
  await p.locator('.programOutput').filter({hasText:'1.15'}).waitFor({timeout:52000})
  await snap('open-code',1366,768)
  await p.reload()
  await p.locator('.paperRow h4').filter({hasText:'Simulated robot'}).click()
  await btn('笔记 1').click()
  await p.locator('.inspectNotes button').filter({hasText:'Synthetic note'}).waitFor()
  await snap('open-proof',1440,900)
  await nav('代码库')
  await p.locator('.fileBuffer .view-lines').waitFor()
  assert.deepEqual(issues,[])
  assert.deepEqual(requests,[])
  console.log('Open UI | fresh library, import, PDF night mode, page notes persisted, Monaco, local compilation, reload. No external browser requests.')
}catch(e){
  if(b)await b.snap('open-error')
  throw e
}finally{
  if(b)await b.close()
  app.kill()
}
