// Verify installed, running EdgeLab and its Zotero connection. Never open personal attachments.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,root} from '../core/paths.mjs'
import {browser} from './browser.mjs'
const port=Number(process.env.EDGELAB_PORT||17640)
const release=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version
const expected=JSON.parse(readFileSync(join(root,'bridge/manifest.json'),'utf8')).version
const status=await (await fetch('http://127.0.0.1:'+port+'/health')).json()
assert(status.app==='EdgeLab'&&status.release===release&&status.ready)
const original=readFileSync(join(home,'progress.json'))
const {page:p,close,issues}=await browser(port,true)
const calls=[]
const awaitingDB=p.waitForResponse(r=>r.url().endsWith('/api/papers')&&r.ok(),{timeout:30000}).then(r=>r.json())
try{
  // The practice tab re-reads its already-open file every 5.2 seconds to pick up VS Code edits.
  const lessonId=(await p.locator('[data-testid=code-pane] [data-testid=editor-header] .fileTab span[title]').first().getAttribute('title')).replace(/\.cpp$/,'')
  await p.route('**/api/**',async route=>{
    const req=route.request(),name=new URL(req.url()).pathname.slice(5)
    if(name==='lesson'&&req.postDataJSON()?.id===lessonId)return route.continue()
    if(name==='papers'||name==='paper'||name==='files'&&req.postDataJSON()?.op==='list'){
      return route.continue()
    }
    calls.push(name)
    return route.abort()
  })
  const nav=s=>p.getByTestId('workspace-nav').getByRole('button',{name:s,exact:true}).click()
  await nav('论文库')
  await p.locator('.libraryTree').first().waitFor()
  const db=await awaitingDB
  await p.getByTitle('插件与连接',{exact:true}).click()
  const modal=p.getByRole('dialog')
  const loaded=p.waitForResponse(r=>r.url().endsWith('/api/papers')&&r.ok(),{timeout:30000})
  await modal.getByText('重新检测',{exact:true}).click()
  await loaded
  await modal.getByText(expected,{exact:true}).waitFor({timeout:15000})
  assert(db?.online&&db.plugins.connected&&db.plugins.bridge===expected&&db.offlineTranslator)
  assert.equal(await modal.locator('.pluginInfo').count(),5)
  assert.equal(await p.locator('.vaultRows .paperRow').count(),db.items.length)
  await modal.getByRole('button',{name:'完成'}).click()
  await p.locator('.treeSection button').filter({hasText:'Zotero 个人库'}).click()
  const native=db.items.filter(i=>!i.local)
  assert.equal(await p.locator('.vaultRows .paperRow').count(),native.length)
  await nav('代码库')
  await p.locator('.fileSearch').waitFor()
  await p.locator('.fileRailBottom').waitFor()
  await p.waitForTimeout(500)
  assert.deepEqual(calls,[])
  assert.deepEqual(issues,[])
  assert(original.equals(readFileSync(join(home,'progress.json'))),'Learning progress changed')
  const {bridge,zotero,translate,pdf2zh,providers}=db.plugins
  console.log(JSON.stringify({release,bridge,zotero,translate,pdf2zh,services:providers?.length,offline:db.offlineTranslator,personal:native.length,collections:db.collections.length,progressUnchanged:true,mutations:0}))
}finally{await close()}
