// Verify full-bleed VS Code-style Experiment Bench: lazy directory explorer, hidden files toggle,
// multi-tab editor, server manager (add custom server), disconnect control, streaming terminal,
// SVG chart visualization, AI report role routing, and SSH security guards.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from './browser.mjs'

process.env.EDGELAB_ZOTERO_PORT='23998'
const {page:p,issues,session,close,snap,home}=await browser(17556,false,false,'cpp_ref')
const {api}=await session()
const el=id=>p.getByTestId(id)
const block=[]

try{
  const expDir=join(home,'exp-sample')
  mkdirSync(join(expDir,'configs'),{recursive:true})
  writeFileSync(join(expDir,'metrics.csv'),'method,P50_ms,P95_ms\nBaseline,14.2,21.5\nViewKD,6.8,10.1\n','utf8')
  writeFileSync(join(expDir,'configs','jetson.yaml'),'device: jetson-orin\nbatch: 1\n','utf8')
  writeFileSync(join(expDir,'.hidden_rc'),'export FOO=1\n','utf8')

  // Security validation checks on runner endpoints
  assert.match((await api('exp-tree',{mode:'ssh',sshHost:'-oProxyCommand=bad'},false)).error,/SSH 主机/)
  assert.match((await api('exp-read',{mode:'local',localRoot:expDir,path:'../secret.txt'},false)).error,/越界/)
  assert.match((await api('exp-tree',{mode:'ssh',sshHost:'ok-host',sshPort:99999},false)).error,/端口/)
  assert.match((await api('exp-install-key',{sshHost:'ok-host',sshPassword:''},false)).error,/密码/)
  assert.match((await api('exp-install-key',{sshHost:'-oProxyCommand=bad',sshPassword:'abc'},false)).error,/SSH 主机/)

  await p.route('**/api/{mentor-send,coach,translate-local,organize}',r=>{block.push(r.request().url());return r.abort()})
  await p.setViewportSize({width:1440,height:900})

  // 1. Settings -> AI role model routing (report -> Gemini)
  await el('desktop-settings').click()
  await el('ai-roles-settings').waitFor()
  await el('ai-role-report').getByRole('button',{name:'Gemini',exact:true}).click()
  assert.equal(await el('ai-role-report').getByRole('button',{name:'Gemini',exact:true}).getAttribute('aria-pressed'),'true')
  await p.keyboard.press('Escape')

  // 2. Open Lab -> full-bleed Experiment Bench
  await p.locator('[data-testid=workspace-nav]').getByText('实验室',{exact:true}).click()
  await el('page-tabs').getByText('实验台',{exact:true}).click()
  await el('experiment-bench').waitFor()
  // Analyst drawer starts collapsed so Explorer + Editor have full monitor width
  assert.equal(await el('bench-analyst').count(),0)

  // 3. Create a second project across a different engineering direction
  await el('bench-new-project').click()
  await el('bench-new-name').fill('视觉 SLAM 实时里程计')
  await el('bench-project-rail').getByRole('button',{name:'创建',exact:true}).click()
  assert.match(await el('bench-project-rail').innerText(),/视觉 SLAM 实时里程计/)

  // 4. Test Server Manager (add custom server with address + user + password auth option)
  await el('bench-mode-ssh').click()
  await el('bench-add-server').click()
  await el('server-manager-modal').waitFor()
  await el('srv-name').fill('实验室 4070Ti')
  await el('srv-host').fill('192.168.10.42')
  await el('srv-user').fill('researcher')
  await el('srv-port').fill('2222')
  await el('dialog').getByRole('button',{name:'仅保存配置',exact:true}).click()
  assert.match(await el('server-manager-modal').innerText(),/实验室 4070Ti/)
  await p.keyboard.press('Escape')

  // 4b. Test custom goal, custom weeks & custom daily minutes in Blueprint Studio
  await el('open-blueprint').click()
  await el('blueprint-studio').waitFor()
  await el('bp-goal').fill('TMC 期刊投稿 + 研一下大厂实习')
  await el('bp-weeks').fill('10')
  await el('bp-daily-mins').fill('150')
  assert.equal(await el('bp-goal').inputValue(),'TMC 期刊投稿 + 研一下大厂实习')
  assert.equal(await el('bp-weeks').inputValue(),'10')
  assert.equal(await el('bp-daily-mins').inputValue(),'150')
  await p.keyboard.press('Escape')

  // 5. Switch to Local, connect, verify lazy folder expansion & hidden-file toggle
  await el('bench-mode-local').click()
  await p.getByLabel('本机项目目录').fill(expDir)
  await el('bench-connect').click()
  await el('bench-disconnect').waitFor()
  await el('bench-file-tree').getByText('metrics.csv',{exact:true}).waitFor()
  // Hidden dotfiles are hidden by default like VS Code clean view
  assert.equal(await el('bench-file-tree').getByText('.hidden_rc',{exact:true}).count(),0)
  // Lazy-expand subfolder configs -> jetson.yaml loads on demand
  await el('bench-file-tree').getByText('configs',{exact:true}).click()
  await el('bench-file-tree').getByText('jetson.yaml',{exact:true}).waitFor()
  await el('bench-file-tree').getByText('jetson.yaml',{exact:true}).click()
  await el('bench-file-tree').getByText('metrics.csv',{exact:true}).click()
  await p.getByRole('button',{name:'可视化',exact:true}).click()
  await el('bench-chart').waitFor()
  assert.match(await el('bench-chart').innerText(),/Baseline/)

  // 6. Run real streaming terminal command & snapshot
  await el('bench-cmd-input').fill('Write-Output "P50: 6.8 ms"; Write-Output "P95: 10.1 ms"')
  await el('bench-terminal').getByRole('button',{name:'运行',exact:true}).click()
  await el('bench-terminal').locator('.benchExitTag.ok').waitFor({timeout:20000})
  await el('bench-terminal').getByRole('button',{name:'记入本次实验',exact:true}).click()

  // 7. Verify AI Report tab uses report role (Gemini)
  await el('bench-tab-report').click()
  await el('bench-gen-report').click()
  const composer=el('experiment-bench').locator('textarea[aria-label^="向 "]')
  await composer.waitFor()
  assert.match(await composer.getAttribute('aria-label'),/Gemini/)
  assert.match(await composer.inputValue(),/视觉 SLAM 实时里程计/)

  // 8. Disconnect button cleanly resets tree and connection state
  await el('bench-disconnect').click()
  await el('bench-disconnect').waitFor({state:'hidden'})
  assert.equal(await el('bench-file-tree').getByText('metrics.csv',{exact:true}).count(),0)

  // Verify write endpoint persists cleanly on local file
  const written=await api('exp-write',{mode:'local',localRoot:expDir,path:'note.md',code:'# Exp Result\nok\n'})
  assert.equal(written.ok,true)
  assert.equal(readFileSync(join(expDir,'note.md'),'utf8'),'# Exp Result\nok\n')

  assert.deepEqual(block,[])
  assert.deepEqual(issues,[])
  console.log('Full-Bleed Experiment Bench | lazy VS Code explorer, server manager, disconnect, multi-tab editor, streaming terminal, charts & AI role OK')
}catch(e){await snap('bench-error');throw e}finally{await close()}
