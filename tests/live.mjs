// Local smoke test for an existing release. No submissions, device calls, or tutor requests.
import {strict as assert} from 'node:assert'
import {browser} from './browser.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {root,home} from '../core/paths.mjs'
const port=Number(process.env.EDGELAB_PORT||17640),url='http://127.0.0.1:'+port
const status=await (await fetch(url+'/health')).json()
assert(status.app==='EdgeLab'&&status.ready)
const release=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version
assert.equal(status.release,release)
const before=readFileSync(join(home,'progress.json'),'utf8')
const {page:p,issues,close}=await browser(port,true)
try{
  await p.locator('[data-testid=studio-header] [data-testid=search-open]').waitFor()
  await p.getByTestId('desktop-settings').click()
  assert((await p.locator('[data-testid=settings-list]').innerText()).includes(release))
  await p.locator('[data-testid=settings-list] button').filter({hasText:'复制路径'}).waitFor()
  await p.keyboard.press('Escape')
  await p.keyboard.press('Control+k')
  await p.getByLabel('搜索学习内容').fill('__shfl_down_sync')
  await p.getByLabel('搜索学习内容').press('Enter')
  await p.locator('.pathLabel').filter({hasText:'109 – 109'}).waitFor()
  await p.getByTestId('workspace-nav').getByRole('button',{name:'实验室',exact:true}).click()
  await p.getByText('GPU 设备',{exact:true}).click()
  await p.locator('.deviceName h3').filter({hasText:'RTX 4070 SUPER'}).waitFor()
  assert.equal(await p.locator('.deviceName').count(),4)
  await p.getByText('记录实验',{exact:true}).click()
  await p.getByText('试用样例',{exact:true}).click()
  await p.locator('[data-testid=dialog]').getByText('取消',{exact:true}).click()
  await p.locator('[data-testid=studio-header] [data-testid=add-lesson]').click()
  await p.getByText('推理缓冲区对齐',{exact:true}).first().waitFor()
  await p.keyboard.press('Escape')
  assert.deepEqual(issues,[])
  assert.equal(readFileSync(join(home,'progress.json'),'utf8'),before)
  console.log('Release',release,'at',url,'served the editor and settings, exact line search, four station labels, experiment preview and offline extension. Progress unchanged.')
}finally{await close()}
