// Verify full-bleed VS Code-style Experiment Bench: lazy directory explorer, hidden files toggle,
// multi-tab editor, server manager (add custom server), disconnect control, streaming terminal,
// SVG chart visualization, AI report role routing, and SSH security guards.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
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
  assert.match((await api('exp-mkdir',{mode:'local',localRoot:expDir,path:'../escape'},false)).error,/越界/)
  assert.match((await api('exp-tree',{mode:'ssh',sshHost:'ok-host',sshPort:99999},false)).error,/端口/)
  assert.match((await api('exp-install-key',{sshHost:'ok-host',sshPassword:''},false)).error,/密码/)
  assert.match((await api('exp-install-key',{sshHost:'-oProxyCommand=bad',sshPassword:'abc'},false)).error,/SSH 主机/)
  assert.match((await api('delete-lesson',{id:'cpp_ref'},false)).error,/仅支持删除/)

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

  // 3. Create a brand-new blank custom project and verify clean isolation across Workbench/Source/Interview (no unrelated built-in clutter!)
  await el('bench-new-project').click()
  await el('bench-new-name').fill('物理引导深度学习流域')
  await el('bench-project-rail').getByRole('button',{name:'创建',exact:true}).click()
  assert.match(await el('bench-project-rail').innerText(),/物理引导深度学习流域/)
  await p.locator('[data-testid=workspace-nav]').getByText('实训台',{exact:true}).click()
  await el('project-course-empty').waitFor()
  assert.equal(await el('phase-projects').count(),0)
  await p.locator('[data-testid=workspace-nav]').getByText('源码精读',{exact:true}).click()
  await el('source-project-empty').waitFor()
  await p.locator('[data-testid=workspace-nav]').getByText('面试训练',{exact:true}).click()
  await el('interview-project-empty').waitFor()
  // Return to Lab -> Experiment Bench and create a second project for the rest of the bench flow
  await p.locator('[data-testid=workspace-nav]').getByText('实验室',{exact:true}).click()
  await el('experiment-bench').waitFor()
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

  // 4b. Test workflow guide/rules, full CRUD (add/edit/search) & 4-module direct project creation synced across Workbench/Source/Interview/Bench
  await el('open-blueprint').click()
  await el('blueprint-studio').waitFor()
  await el('bp-guide-bar').waitFor()
  await el('bp-toggle-rules').click()
  await el('bp-rules-panel').waitFor()
  await el('bp-toggle-rules').click()
  await el('bp-goal').fill('TMC 期刊投稿 + 研一下大厂实习')
  await el('bp-weeks').fill('10')
  await el('bp-daily-mins').fill('150')
  assert.equal(await el('bp-goal').inputValue(),'TMC 期刊投稿 + 研一下大厂实习')
  assert.equal(await el('bp-weeks').inputValue(),'10')
  assert.equal(await el('bp-daily-mins').inputValue(),'150')
  // Full CRUD on Experiment Plan tab (Add + Inline Edit + Search)
  await el('bp-mod-experiments').click()
  await el('bp-exp-name').fill('CUDA Graph 延迟消融')
  await el('bp-exp-metrics').fill('P50_ms, launch_us')
  await el('bp-exp-cmd').fill('python eval.py --graph 1')
  await el('bp-exp-add').click()
  assert.match(await el('bp-exp-list').innerText(),/CUDA Graph 延迟消融/)
  await el('bp-edit-exp-0').click()
  await el('bp-edit-exp-name').fill('已修改的基线消融实验')
  await el('bp-save-exp-edit').click()
  assert.match(await el('bp-exp-list').innerText(),/已修改的基线消融实验/)
  // Direct creation of a brand-new 4-module project (plan + experiments + sources + interviews)
  assert.equal(await el('bp-auto-apply').isChecked(),true)
  await el('bp-task-new-project').click()
  const bpComposer=el('blueprint-studio').locator('textarea[aria-label^="向 "]')
  await bpComposer.waitFor()
  assert.match(await bpComposer.inputValue(),/edgelab-project/)
  await el('bp-open-paste').click()
  await el('bp-paste-input').fill('```edgelab-project\n{"name":"具身智能灵巧手抓取","field":"机器人控制","focus":"触觉反馈闭环控制","weeks":6,"dailyMins":90,"plan":[{"phase":"阶段 1","title":"建立触觉力控基线","deliverable":"仿真抓取成功率记录"}],"experiments":[{"name":"触觉闭环消融实验","objective":"对比开环与触觉闭环抓取成功率","cmd":"python eval_grasp.py --tactile 1","metrics":"success_rate, force_err"}],"sources":[{"filename":"tactile_ctrl.hpp","language":"cpp","title":"触觉力控闭环核","summary":"根据法向力误差自适应调整夹爪力矩","code":"inline double clampForce(double f, double lim) {\\n  return f > lim ? lim : (f < 0 ? 0 : f);\\n}\\n","sections":[{"group":"力控安全","title":"夹持力限幅保护","a":1,"b":3,"shape":"f -> [0, lim]","detail":"防止力传感器尖峰打碎易碎物体。","q":"负数输入返回什么？","answer":"返回 0。"}]}],"interviews":[{"title":"触觉闭环力控稳定性","q":"90 秒讲清：如何防止高频触觉噪声引起夹爪振荡？","points":["说明低通滤波与相位滞后权衡","解释死区与力矩限幅","交代仿真与真机对比证据"],"followup":"传感器延迟增加 10ms 会怎样？","why":"考察实时控制稳定性与工程取舍。"}]}\n```')
  await el('bp-import-new').click()
  await el('bp-applied-banner').waitFor()
  await el('bp-mod-profile').click()
  assert.equal(await el('bp-name').inputValue(),'具身智能灵巧手抓取')
  await el('bp-mod-sources').click()
  assert.match(await el('bp-src-list').innerText(),/tactile_ctrl\.hpp/)
  await el('bp-mod-interviews').click()
  assert.match(await el('bp-iv-list').innerText(),/触觉闭环力控稳定性/)
  await p.keyboard.press('Escape')
  // Verify live sync across ALL 4 workspaces: Bench, Source, Interview, and Workbench CourseRail!
  assert.match(await el('bench-project-rail').innerText(),/具身智能灵巧手抓取/)
  assert.match(await el('bench-exp-plan').innerText(),/触觉闭环消融实验/)
  await p.locator('[data-testid=workspace-nav]').getByText('源码精读',{exact:true}).click()
  await el('source-rail').waitFor()
  assert.match(await el('source-editor-header').innerText(),/tactile_ctrl\.hpp/)
  await p.locator('[data-testid=workspace-nav]').getByText('面试训练',{exact:true}).click()
  await el('interview-card').waitFor()
  assert.match(await el('interview-card').innerText(),/触觉闭环力控稳定性/)
  await el('iv-edit-btn').waitFor()
  await p.locator('[data-testid=workspace-nav]').getByText('实训台',{exact:true}).click()
  await el('project-course-section').waitFor()
  assert.match(await el('project-course-section').innerText(),/具身智能灵巧手抓取/)
  // Return to Lab -> Experiment Bench and switch back to 视觉 SLAM 实时里程计
  await p.locator('[data-testid=workspace-nav]').getByText('实验室',{exact:true}).click()
  await el('experiment-bench').waitFor()
  await el('bench-project-rail').getByText('视觉 SLAM 实时里程计',{exact:true}).click()

  // 5. Switch to Local, connect, verify folder picker button, new folder, lazy expansion & hidden-file toggle
  await el('bench-mode-local').click()
  await el('bench-pick-dir').waitFor()
  await p.getByLabel('本机项目目录').fill(expDir)
  await el('bench-connect').click()
  await el('bench-disconnect').waitFor()
  await el('bench-file-tree').getByText('metrics.csv',{exact:true}).waitFor()
  // Create a new nested folder directly from Explorer UI
  await el('bench-new-folder').click()
  await el('bench-new-entry-input').fill('ablation/run1')
  await el('bench-explorer').getByRole('button',{name:'创建',exact:true}).click()
  await el('bench-file-tree').getByText('ablation',{exact:true}).waitFor()
  assert.equal(existsSync(join(expDir,'ablation','run1')),true)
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

  // 5b. Verify Top / Left / Bottom / Right panel collapse & restore controls
  await el('bench-toggle-top').click()
  assert.equal(await el('bench-top-bar').count(),0)
  await el('bench-toggle-explorer').click()
  assert.equal(await el('bench-explorer').count(),0)
  await el('bench-toggle-terminal').click()
  assert.equal(await el('bench-terminal').count(),0)
  await el('bench-toggle-right').click()
  assert.equal(await el('bench-analyst').count(),0)
  // Restore all collapsed panes cleanly
  await el('bench-toggle-top').click()
  await el('bench-top-bar').waitFor()
  await el('bench-toggle-explorer').click()
  await el('bench-explorer').waitFor()
  await el('bench-toggle-terminal').click()
  await el('bench-terminal').waitFor()
  await el('bench-toggle-right').click()
  await el('bench-analyst').waitFor()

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

  // 9. Multi-screen / multi-window launcher & direct hash workspace routing (#papers and #lab/bench)
  await el('multi-window-toggle').click()
  await el('multi-window-popover').waitFor()
  const [popup]=await Promise.all([p.waitForEvent('popup'),el('mw-open-papers').click()])
  await popup.waitForLoadState('domcontentloaded')
  await popup.locator('[data-workspace=papers]:not([hidden])').waitFor({timeout:15000})
  assert.match(await popup.title(),/论文库/)
  // Open a third parallel window directly on Experiment Bench via the multi-window launcher
  await el('multi-window-toggle').click()
  await el('multi-window-popover').waitFor()
  const [popup2]=await Promise.all([p.waitForEvent('popup'),el('mw-open-bench').click()])
  await popup2.waitForLoadState('domcontentloaded')
  await popup2.getByTestId('experiment-bench').waitFor({timeout:15000})
  assert.match(await popup2.title(),/多项目实验台/)
  await popup2.close()
  await popup.close()

  assert.deepEqual(block,[])
  assert.deepEqual(issues,[])
  console.log('Full-Bleed Experiment Bench | DesktopOps, folder/mkdir, 4-panel collapse, multi-window routing, streaming terminal & AI role OK')
}catch(e){await snap('bench-error');throw e}finally{await close()}
