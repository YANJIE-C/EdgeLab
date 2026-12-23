import {strict as assert} from 'node:assert'
import {browser} from './browser.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {library} from '../content/lessons.mjs'

const {page:p,session,home,issues,close}=await browser(17473,false,false,'thread_index')
const {api}=await session()
const item=library[0],file=join(home,'practice',item.file)
const first=item.starter+'// my-unsaved-answer\n'
const second=first+'// draft-conflict\n'
const saved=()=>readFileSync(file,'utf8').replaceAll('\r','')
const lines=p.locator('[data-testid=code-pane] .monaco-editor .view-lines')
const type=async code=>{
  await lines.click({position:{x:25,y:10}})
  await p.keyboard.press('Control+a');await p.keyboard.insertText(code)
}
const waitFor=async sel=>p.locator(sel).waitFor()
const refocus=async()=>{await p.reload();await lines.waitFor()}
p.on('dialog',d=>d.accept())
let blocked=true,lastEdit=''
try{
  await p.route('**/api/save',r=>{
    lastEdit=r.request().postDataJSON().code
    return blocked?r.abort():r.continue()
  })
  await type(first)
  await waitFor('.save.error')
  const before=lastEdit
  assert.match(before,/my-unsaved-answer/)
  assert.equal(saved(),item.starter)
  await refocus()
  await waitFor('.save.error')
  assert.match(await lines.innerText(),/my-unsaved-answer/)
  assert.equal(saved(),item.starter)
  blocked=false
  await waitFor('.save.saved')
  assert.equal(saved(),before)
  console.log('Reloaded a failed save in the same tab, recovered code and retried automatically.')
  blocked=true
  await type(second)
  await waitFor('.save.error')
  const draft=lastEdit
  assert.match(draft,/draft-conflict/)
  const external=first+'// vs-change\n'
  writeFileSync(file,external)
  await refocus()
  await waitFor('[data-testid=dialog]')
  assert.match(await p.locator('[data-testid=dialog]').innerText(),/draft-conflict/)
  assert.match(await p.locator('[data-testid=dialog]').innerText(),/vs-change/)
  assert.equal(saved(),external)
  blocked=false
  await p.getByText('备份硬盘版本并保留此处').click()
  await waitFor('.save.saved')
  assert.equal(saved(),draft)
  assert.equal((await api('history',{id:item.id})).versions[0].code,external)
  await refocus()
  assert.equal(await p.locator('[data-testid=dialog]').count(),0)
  assert.match(await lines.innerText(),/draft-conflict/)
  console.log('Reload with divergent changes prompted, selected draft persisted and existing disk version was archived.')
  assert(!issues.some(v=>!v.includes('net::ERR_FAILED')))
}finally{await close()}
