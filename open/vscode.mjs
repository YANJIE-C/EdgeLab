import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {root,practice,childEnv} from './paths.mjs'
import {atomic} from './store.mjs'

export const workspace=join(practice,'EdgeLab-Open.code-workspace')
export function ensureWorkspace(){
  if(!existsSync(workspace))atomic(workspace,JSON.stringify({
    folders:[{path:'.',name:'EdgeLab'}],
    settings:{'editor.minimap.enabled':false,'files.encoding':'utf8','files.associations':{'*.cu':'cpp','*.cuh':'cpp'}}
  },null,2))
}
export function launchEditor(executable,args=[]){
  return new Promise((resolve,reject)=>{
    if(!executable)return reject(Error('没有找到桌面程序。请在启动前设置对应的程序路径。'))
    const p=spawn(executable,args,{cwd:root,detached:true,stdio:'ignore',env:childEnv(),windowsHide:true})
    p.once('error',()=>reject(Error('桌面程序启动失败，请检查路径。')))
    p.once('spawn',()=>{p.unref();resolve({ok:true,note:'打开请求已交给桌面应用。'})})
  })
}
