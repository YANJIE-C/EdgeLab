// Verify multi-project Experiment Bench (local file tree, read/write, streaming terminal,
// CSV/chart visualization, AI report prompt handoff, and AI role model settings) in isolation.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

process.env.EDGELAB_ZOTERO_PORT='23998'
const {page:p,issues,session,close,snap,home}=await browser(17552,false,false,'cpp_ref')
const {api}=await session()
const el=id=>p.getByTestId(id)
const block=[]

try{
  const expDir=join(home,'exp-sample')
  mkdirSync(expDir,{recursive:true})
  writeFileSync(join(expDir,'metrics.csv'),'method,P50_ms,P95_ms\nBaseline,14.2,21.5\nViewKD,6.8,10.1\n','utf8')
  writeFileSync(join(expDir,'run.txt'),'hello edgelab bench\n','utf8')

  // Security validation checks on runner endpoints
  assert.match((await api('exp-tree',{mode:'ssh',sshHost:'-oProxyCommand=bad'},false)).error,/SSH 主机/)
  assert.match((await api('exp-read',{mode:'local',localRoot:expDir,path:'../secret.txt'},false)).error,/越界/)
  assert.match((await api('exp-tree',{mode:'ssh',sshHost:'ok-host',sshPort:99999},false)).error,/端口/)

  await p.route('**/api/{mentor-send,coach,translate-local,organize}',r=>{block.push(r.request().url());return r.abort()})
  await p.setViewportSize({width:1440,height:900})

  // 1. Settings -> AI role model routing (mentor / refactor / report)
  await el('desktop-settings').click()
  await el('ai-roles-settings').waitFor()
  await el('ai-role-report').getByRole('button',{name:'Gemini',exact:true}).click()
  assert.equal(await el('ai-role-report').getByRole('button',{name:'Gemini',exact:true}).getAttribute('aria-pressed'),'true')
  await p.keyboard.press('Escape')

  // 2. Open Lab -> Experiment Bench
  await p.locator('[data-testid=workspace-nav]').getByText('实验室',{exact:true}).click()
  await el('page-tabs').getByText('实验台',{exact:true}).click()
  await el('experiment-bench').waitFor()

  // 3. Create a second project across a different engineering direction
  await el('bench-new-project').click()
  await el('bench-new-name').fill('视觉 SLAM 实时里程计')
  await el('bench-project-rail').getByRole('button',{name:'创建',exact:true}).click()
  assert.match(await el('bench-project-rail').innerText(),/视觉 SLAM 实时里程计/)

  // 4. Connect local directory, inspect tree, read CSV, render live SVG chart
  await p.getByLabel('本机项目目录').fill(expDir)
  await el('bench-connect').click()
  await el('bench-file-tree').getByText('metrics.csv',{exact:true}).waitFor()
  await el('bench-file-tree').getByText('metrics.csv',{exact:true}).click()
  await p.getByRole('button',{name:'可视化',exact:true}).waitFor()
  await p.getByRole('button',{name:'可视化',exact:true}).click()
  await el('bench-chart').waitFor()
  assert.match(await el('bench-chart').innerText(),/Baseline/)

  // 5. Run a real local terminal command with streaming output and snapshot run
  await el('bench-cmd-input').fill('Write-Output "P50: 6.8 ms"; Write-Output "P95: 10.1 ms"')
  await el('bench-terminal').getByRole('button',{name:'运行',exact:true}).click()
  await el('bench-terminal').locator('.benchExitTag.ok').waitFor({timeout:20000})
  assert.match(await el('bench-terminal').innerText(),/P50: 6\.8 ms/)
  await el('bench-terminal').getByRole('button',{name:'记入本次实验',exact:true}).click()

  // 6. Switch to AI Report tab and verify prompt handoff uses report role (Gemini selected in step 1!)
  await el('bench-tab-report').click()
  await el('bench-gen-report').click()
  const composer=el('experiment-bench').locator('textarea[aria-label^="向 "]')
  await composer.waitFor()
  assert.match(await composer.getAttribute('aria-label'),/Gemini/)
  assert.match(await composer.inputValue(),/视觉 SLAM 实时里程计/)

  // Verify write endpoint persists cleanly on local file
  const written=await api('exp-write',{mode:'local',localRoot:expDir,path:'note.md',code:'# Exp Result\nok\n'})
  assert.equal(written.ok,true)
  assert.equal(readFileSync(join(expDir,'note.md'),'utf8'),'# Exp Result\nok\n')

  assert.deepEqual(block,[])
  assert.deepEqual(issues,[])
  console.log('Experiment Bench | multi-project rail, local tree/read/write, streaming terminal, SVG charts, AI report role routing and runner guards OK')
}catch(e){await snap('bench-error');throw e}finally{await close()}
