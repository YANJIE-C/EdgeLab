import {spawn} from 'node:child_process'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {root} from '../core/paths.mjs'
export async function serve(port=17438){
  const home=join(root,'tests/output',randomUUID().slice(0,10))
  const url='http://127.0.0.1:'+port
  const proc=spawn(process.execPath,['server.mjs'],{cwd:root,windowsHide:true,env:{...process.env,EDGELAB_PORT:String(port),EDGELAB_ZOTERO_PORT:process.env.EDGELAB_ZOTERO_PORT||'23998',EDGELAB_HOME:home,EDGELAB_NO_MENTOR_SYNC:'1'},stdio:['ignore','pipe','inherit']})
  await new Promise((res,rej)=>{proc.stdout.once('data',res);proc.once('exit',()=>rej(Error('Test server exited')))})
  const stop=()=>{proc.kill()}
  process.on('exit',stop)
  async function session(){
    const html=await(await fetch(url)).text()
    const key=html.match(/name="edgelab" content="([^"]+)"/)?.[1]
    if(!key)throw Error('Missing local token')
    const api=async(action,p={},ok=true)=>{
      const r=await fetch(url+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','x-edgelab':key},body:JSON.stringify(p)})
      const d=await r.json()
      if(ok&&!r.ok)throw Error(d.error)
      return d
    }
    return {key,api}
  }
  return {proc,url,home,session,stop}
}
