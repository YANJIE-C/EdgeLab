import {existsSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {spawn} from 'node:child_process'
import {root,vscode,practice,childEnv} from './paths.mjs'
import {atomic,codeState,fileOf} from './store.mjs'

export const workspace=join(practice,'EdgeLab.code-workspace')
export function ensureWorkspace() {
  if(existsSync(workspace))return
  const data={
    folders:[{name:'我的 C++ 练习',path:'.'},{name:'SENSORLAB 阅读副本',path:join(root,'content/demo')}],
    settings:{
      'editor.fontFamily':"Consolas, 'Microsoft YaHei UI', monospace",'editor.fontSize':16,
      'editor.tabSize':4,'files.encoding':'utf8','files.autoSave':'afterDelay','files.autoSaveDelay':1100,
      'editor.minimap.enabled':false,'files.associations':{'*.cu':'cpp'}
    },
    tasks:{version:'2.0.0',tasks:[{
      label:'EdgeLab · 检查当前练习',type:'process',command:process.execPath,
      args:[join(root,'tools/check-once.mjs'),'$'+'{file}'],
      group:{kind:'build',isDefault:true},presentation:{reveal:'always',panel:'dedicated',clear:true},
      problemMatcher:{owner:'cpp',fileLocation:'absolute',pattern:{
        regexp:'^(.+):(\\d+):(\\d+): (error|warning): (.+)$',file:1,line:2,column:3,severity:4,message:5
      }}
    }]}
  }
  atomic(workspace,JSON.stringify(data,null,2))
}
export function editorArgs(l,review,line,source){
  ensureWorkspace()
  const file=source?join(root,'content/demo/stream.cu'):fileOf(l,review)
  if(!source)codeState(l,review,false)
  const at=Math.max(1,Math.min(Number.parseInt(line)||1,9999))
  return [workspace,'--goto',file+':'+at+':1']
}
export const updatePending=app=>!!app&&existsSync(join(dirname(app),'updating_version'))
export function launchEditor(app,args,updating=updatePending(app)){
  return new Promise((resolve,reject)=>{
    if(!app)return reject(Error('找不到 VS Code。可在设置里复制工作区路径，用其他已安装的 VS Code 打开。'))
    const proc=spawn(app,args,{cwd:root,detached:true,windowsHide:true,env:childEnv(),stdio:'ignore'})
    let timer
    const finish=(ok,note,pending=false)=>{
      clearTimeout(timer)
      proc.unref()
      if(ok)resolve({ok,note,pending})
      else reject(Error(note))
    }
    proc.once('error',()=>finish(false,'无法启动 VS Code。请在设置中复制工作区路径，稍后手动打开。'))
    proc.once('exit',code=>{
      if(code===0)return finish(true,'已向 VS Code 递交打开请求。')
      finish(false,updating?'VS Code 更新尚未完成，打开请求失败。可先用内置编辑器，或在设置中复制工作区路径。':'VS Code 没有正常启动。请在设置中复制工作区路径后手动打开。')
    })
    // A first Code process may stay alive for the whole desktop session. Never terminate it.
    proc.once('spawn',()=>{timer=setTimeout(()=>finish(true,updating?'VS Code 有待完成的更新，暂时无法确认打开结果。可先用内置编辑器。':'已启动 VS Code 进程。若没看到文件，请在设置中复制工作区路径。',true),updating?35000:2700)})
  })
}
export function openVS(l,review,line,source){
  return launchEditor(vscode,editorArgs(l,review,line,source))
}
