import assert from 'node:assert/strict'
import {serve} from './serve.mjs'
process.env.EDGELAB_TEAM_PREVIEW='1'
const {session,stop}=await serve(17648)
try{
  const {api}=await session()
  const init=await api('init')
  assert(init.system.teamPreview)
  for(const capability of ['vscode','zotero','codex','nvrtc'])assert.equal(init.system[capability],false)
  for(const [op,payload] of [
    ['mentor-send',{}],['coach',{}],['draft',{mode:'codex'}],['vs',{}],['device',{}],['gpu',{}],
    ['zotero',{}],['organize',{scope:'zotero',op:'status'}]
  ]){
    assert.match((await api(op,payload,false)).error,/协作预览已隔离/,op)
  }
  assert.equal((await api('scaffold',{op:'source-status',answer:'torchLab'})).ok,false)
  for(const op of ['kit-run','kit-archive'])assert.match((await api('scaffold',{op,answer:'pack'},false)).error,/关闭/)
  assert.equal((await api('papers')).online,false)
  assert.equal((await api('lesson',{id:'cpp_ref'})).code.includes('addTime'),true)
  console.log('Team preview | local learning enabled, 8 external paths blocked, native library unavailable')
}finally{stop()}
