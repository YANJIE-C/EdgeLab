import assert from 'node:assert/strict'
import {browser} from './browser.mjs'
import {projects} from '../content/projects.mjs'
const {page:p,snap,issues,close,session}=await browser(17454,false,false,'thread_index')
const {api}=await session()
try{
  await p.locator('[data-testid=lesson-why]').click()
  await p.getByText('第一次写 C++？拆开看这几行').click()
  await p.locator('.primer').getByText('输入',{exact:true}).click()
  await snap('beginner')
  for(const project of projects){
    await p.locator('[data-testid=studio-header] [data-testid=add-lesson]').click()
    await p.locator('[data-testid=dialog] .switcher').getByText('项目实战').click()
    await p.locator('[data-testid=dialog]').getByText(project.title,{exact:true}).click()
    if(project.id==='project_pool')await snap('project-list')
    await p.getByText('核验并预览').click()
    await p.locator('.lessonPreview').waitFor({timeout:24000})
    await p.getByText('加入课程并练习').click()
    await p.locator('[data-testid=learning-pane] h1').filter({hasText:project.title}).waitFor()
    assert.equal(await p.locator('[data-testid=learning-pane] .simFrame').count(),1)
    await p.getByTestId('lesson-why').click()
    assert.equal(await p.getByTestId('guide-question').count(),9)
    assert.equal(await p.getByTestId('guide-trap').count(),2)
    await p.getByTestId('lesson-trace').click()
    await p.locator('[data-testid=editor-actions] [data-testid=run-code]').click()
    await p.locator('.tryAgain').waitFor({timeout:24000})
    await snap(project.id)
    if(project.id==='project_replay'){
      const d=await api('lesson',{id:project.id})
      const inefficient=project.reference.replace('h=(h+bank[j])/2;', 'h=(h+project((bank[j]-1)/2))/2;')
      const t=await api('save',{id:project.id,code:inefficient,rev:d.rev})
      const report=(await api('check',{id:project.id,rev:t.rev})).result
      assert.equal(report.status,'fail')
      assert.match(report.hint,/所有最终状态都对了/)
      assert(report.cases.filter(t=>t.args.at(-1)===0).every(c=>c.pass))
      assert(report.cases.filter(t=>t.args.at(-1)===1).some(c=>!c.pass))
      console.log('Unnecessary computation detected despite correct final predictions')
    }
  }
  console.log('Project templates OK, issues:',issues.length)
  if(issues.length)throw Error('client errors')
}catch(e){await snap('projects-err');throw e}finally{await close()}
