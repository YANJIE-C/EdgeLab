import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'

const port=Number(process.env.EDGELAB_TEST_PORT||17489)
const home=mkdtempSync(join(tmpdir(),'edgelab-open-'))
const app=spawn(process.execPath,['server.mjs'],{windowsHide:true,env:{...process.env,EDGELAB_PORT:String(port),EDGELAB_HOME:home,EDGELAB_ZOTERO_PORT:'23998'},stdio:['ignore','pipe','inherit']})
const url='http://127.0.0.1:'+port
try {
  await Promise.race([once(app.stdout,'data'),once(app,'exit').then(()=>{throw Error('Server unavailable')})])
  const html=await (await fetch(url)).text()
  const token=html.match(/name="edgelab" content="([^"]+)"/)?.[1]
  assert(token)
  assert.equal((await fetch(url+'/api/init',{method:'POST'})).status,403)
  const api=async(op,payload={})=>{
    const r=await fetch(url+'/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-EdgeLab':token},body:JSON.stringify(payload)})
    const data=await r.json()
    assert(r.ok,data.error)
    return data
  }
  const library=await api('papers')
  assert.equal(library.plugins.connected,false)
  assert.equal(library.items.length,0)
  const f=await api('organize',{op:'collectionAdd',rev:0,scope:'local',title:'Demo'})
  const i=await api('organize',{op:'itemAdd',rev:f.rev,scope:'local',parent:f.key,data:{title:'Local document'}})
  assert.equal((await api('papers')).items[0].key,i.key)
  await api('organize',{op:'itemTrash',scope:'local',confirmed:true,key:i.key,rev:i.rev})
  assert.equal((await api('papers')).trash.length,1)
  const file=await api('files',{op:'create',parent:'',name:'main.cpp',code:'#include <iostream>\nint main(){std::cout << 42;}'})
  const doc=await api('files',{op:'read',...file})
  const run=await api('files',{op:'run',path:doc.path,rev:doc.rev})
  assert.equal(run.result.output,'42')
  await api('files',{op:'trash',path:doc.path,rev:doc.rev,confirmed:true})
  assert.equal((await api('files',{op:'list'})).trash.length,1)
  console.log('EdgeLab Open | private HTTP session, local folders, items, compiler, trash passed')
}finally{app.kill()}
