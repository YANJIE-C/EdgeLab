import {browser} from './browser.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const {page:p,session,home,issues,close,snap}=await browser(17496)
const {api}=await session()
const btn=(text,root=p)=>root.getByRole('button',{name:text,exact:true})
const dialog=p.getByRole('dialog')
const save=async name=>{
  assert.equal(await dialog.getByLabel('文件名').inputValue(),name)
  assert.match(await dialog.innerText(),/已附上 main/)
  await dialog.getByLabel('保存到').selectOption('回炉练习')
  await btn('保存副本',dialog).click()
  await p.locator('.studioHeader strong').filter({hasText:name}).waitFor()
  await p.locator('.fileBuffer .view-lines').waitFor()
  const file=await api('files',{op:'read',path:'回炉练习/'+name})
  assert.equal(readFileSync(join(home,'practice','我的代码','回炉练习',name),'utf8'),file.code)
  assert(file.code.includes('int main()'))
  return file
}
const check=async n=>{
  await p.getByTitle('运行当前文件').click()
  await p.locator('.programOutput').filter({hasText:String(n)}).waitFor({timeout:50000})
  assert.equal((await p.locator('.programOutput').innerText()).trim(),String(n))
}
try{
  await p.locator('[data-testid=workspace-nav]').getByText('代码库',{exact:true}).click()
  await p.getByTitle('新建文件夹',{exact:true}).click()
  await dialog.getByLabel('文件夹名称').fill('回炉练习')
  await btn('创建文件夹',dialog).click()
  await p.getByTitle('管理 回炉练习',{exact:true}).waitFor()
  await p.locator('[data-testid=workspace-nav]').getByText('实训台',{exact:true}).click()
  const original=join(home,'practice','cpp_ref.cpp')
  const before=readFileSync(original,'utf8')
  await btn('改演示').click()
  const file=await save('cpp_ref-demo.cpp')
  assert(file.code.includes('demo()'))
  await check(15)
  await p.locator('[data-testid=workspace-nav]').getByText('实训台',{exact:true}).click()
  await p.locator('[data-testid=observation] summary').click()
  await btn('带调用者另存到代码库').click()
  const program=await save('cpp_ref-practice.cpp')
  assert(program.code.includes('observe(12, 3)'))
  await check(12)
  await snap('copy-v13')
  assert.equal(readFileSync(original,'utf8'),before)
  assert(!(await api('init')).progress.cpp_ref?.attempts)
  assert.deepEqual(issues,[])
  console.log('Demo and user copy plus main printed 15 and 12, class source and grade unchanged')
}catch(e){await snap('copy-failed');throw e}finally{await close()}
