import {spawn} from 'node:child_process'
import {childEnv,root} from './paths.mjs'

export function capture(command,args,input,{cwd=root,limit=160000,timeout=25000,signal,env=childEnv()}={}){
  return new Promise((resolve,reject)=>{
    if(!command)return reject(Error('本机缺少必要的程序。'))
    const proc=spawn(command,args,{cwd,windowsHide:true,env,stdio:['pipe','pipe','pipe'],signal})
    const out=[],err=[]
    let len=0
    const timer=setTimeout(()=>{proc.kill();reject(Error('操作超时，请稍后再试。'))},timeout)
    const feed=list=>chunk=>{
      len+=chunk.length
      if(len>limit){proc.kill();reject(Error('程序输出超出限制。'))}
      else list.push(chunk)
    }
    proc.stdout.on('data',feed(out))
    proc.stderr.on('data',feed(err))
    proc.stdin.on('error',()=>{})
    proc.on('error',()=>{clearTimeout(timer);reject(Error(signal?.aborted?'已停止。':'无法启动所需的程序。'))})
    proc.on('close',code=>{
      clearTimeout(timer)
      resolve({code,output:Buffer.concat(out).toString('utf8'),err:Buffer.concat(err).toString('utf8')})
    })
    proc.stdin.end(input)
  })
}
export function openApp(app,args=[]){
  return new Promise((resolve,reject)=>{
    if(!app)return reject(Error('没有找到这个桌面程序。'))
    const proc=spawn(app,args,{cwd:root,detached:true,windowsHide:true,stdio:'ignore',env:childEnv()})
    proc.on('error',()=>reject(Error('桌面程序启动失败，请检查安装位置。')))
    proc.once('spawn',()=>{proc.unref(); resolve({ok:true})})
  })
}
