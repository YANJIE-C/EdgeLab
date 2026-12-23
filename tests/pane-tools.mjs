import assert from 'node:assert/strict'
import {browser} from './browser.mjs'
process.env.EDGELAB_ZOTERO_PORT='23998'
const {page:p,close,snap,session,issues}=await browser(17488)
const btn=(name,root=p)=>root.getByRole('button',{name,exact:true})
const title=v=>p.getByTitle(v,{exact:true})
const dialog=p.getByRole('dialog')
const nav=name=>btn(name,p.locator('[data-testid=workspace-nav]')).click()
async function size(edge,element,dx){
  const handle=title(edge+'，双击复原')
  const start=await handle.boundingBox(),w=async()=>(await p.locator(element).boundingBox()).width
  const initial=await w()
  await p.mouse.move(start.x+.5,328)
  await p.mouse.down()
  await p.mouse.move(start.x+dx,328,{steps:5})
  await p.mouse.up()
  await p.waitForTimeout(130)
  assert(Math.abs(await w()-initial)>24,'resize '+element)
  await handle.dblclick()
  await p.waitForTimeout(100)
  assert(Math.abs(await w()-initial)<2,'reset '+element)
}
try{
  const {api}=await session()
  let rev=0
  const create=async(op,args)=>{
    const r=await api('organize',{op,rev,scope:'local',...args})
    rev=r.rev
    return r.key
  }
  const parent=await create('collectionAdd',{title:'Reading'})
  const f=await create('collectionAdd',{title:'Folder 8',parent})
  for(let t=0;t<5;t++)await create('itemAdd',{data:{title:'Simulated '+t,tags:['Tag'+t]},parent:f})
  const target=await create('collectionAdd',{title:'Notes'})
  await nav('论文库')
  await p.locator('.folderLine .folderTarget').filter({hasText:'Folder 8'}).waitFor()
  await size('调整分类栏','.vaultRail',87)
  await size('调整信息栏','.paperInspector',-62)
  const lookup=p.getByRole('textbox',{name:'查找分类或标签'})
  await title('查找分类或标签').click()
  await lookup.fill('Folder')
  await lookup.press('Enter')
  const rows=p.getByTestId('library-rows').getByTestId('library-record')
  await rows.nth(4).waitFor()
  assert.equal(await rows.count(),5)
  await rows.first().click()
  await p.keyboard.press('Shift+ArrowDown')
  assert.equal(await p.locator('.vaultRecord.checked').count(),2)
  await rows.nth(3).click({modifiers:['Shift']})
  assert.equal(await p.locator('.vaultRecord.checked').count(),4)
  await p.keyboard.press('Control+a')
  assert.equal(await p.locator('.vaultRecord.checked').count(),5)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('.vaultRecord.checked').count(),0)
  await rows.nth(1).focus()
  await p.keyboard.press('F2')
  assert.equal(await dialog.getByLabel('标题',{exact:true}).inputValue(),'Simulated 1')
  await btn('取消',dialog).click()
  await rows.nth(1).focus()
  await p.keyboard.press('Delete')
  await btn('移入回收站',dialog).waitFor()
  await btn('取消',dialog).click()
  assert.equal((await api('papers')).trash.length,0)
  await rows.nth(1).click()
  await rows.nth(4).click({modifiers:['Shift']})
  await title('批量整理分类').click()
  await dialog.getByLabel('目标分类').selectOption(target)
  // A slow list refresh must not expose stale membership as a completed move.
  let finish
  const paused=new Promise(resolve=>{finish=resolve})
  await p.route('**/api/papers',async r=>{await paused;await r.continue()},{times:1})
  const refresh=p.waitForRequest('**/api/papers')
  try{
    await btn('保存到本地',dialog).click()
    await refresh
    await p.keyboard.press('Escape')
    assert(await dialog.isVisible(),'Keep the batch form locked until the new folder is loaded')
    assert(await btn('取消',dialog).isDisabled())
    assert.equal(await rows.count(),5)
  }finally{finish()}
  await dialog.waitFor({state:'hidden'})
  assert.equal(await p.getByTestId('library-current-folder').innerText(),'Notes')
  assert.equal(await rows.count(),4)
  const saved=(await api('papers')).items.filter(i=>i.localFolders?.includes(target)).map(i=>i.title).sort()
  assert.deepEqual(saved,['Simulated 1','Simulated 2','Simulated 3','Simulated 4'])
  for(const [i,t] of saved.entries())assert((await rows.nth(i).innerText()).includes(t))
  await title('查找分类或标签').click()
  await lookup.fill('tag3')
  await p.locator('.treeHits button').click()
  assert.equal(await rows.count(),1)
  assert.match(await rows.innerText(),/Simulated 3/)
  await nav('代码库')
  await size('调整文件栏','.fileRail',83)
  assert.deepEqual(issues,[])
  console.log('Folders and tags | name search, tag search, keyboard + range, F2, delete cancellation, batch filing, pane resize and reset passed')
}catch(e){
  await snap('pane-tools-error')
  throw e
}finally{await close()}
