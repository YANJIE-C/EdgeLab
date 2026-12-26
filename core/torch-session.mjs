import {spawn} from 'node:child_process'
import {root} from './paths.mjs'

// Keep imports hot between short, single-user checks. This worker speaks only
// line-delimited JSON over private pipes. No socket or background service.
let worker=null
const idleMs=90000
const maxOutput=256000
export function closeChecks(){
  worker?.stop()
}
process.once('exit',closeChecks)

function start(exe,path,env){
  const proc=spawn(exe,['-I','-B','-u','-X','utf8',path,'--checks'],{
    cwd:root,windowsHide:true,env,stdio:['pipe','pipe','pipe']
  })
  let timer,pending,buffer='',bytes=0
  const stop=(reason=Error('已停止本次测试。'))=>{
    if(worker!==session)return
    worker=null
    clearTimeout(timer)
    if(pending)pending.finish(reason)
    if(!proc.killed)proc.kill()
  }
  function run(input,signal){
    return new Promise((resolve,reject)=>{
      clearTimeout(timer)
      const abort=()=>stop(Error('已停止本次测试。'))
      const finish=(err,result)=>{
        signal?.removeEventListener('abort',abort)
        clearTimeout(timer)
        pending=null
        if(err){reject(err);return}
        resolve(result)
        timer=setTimeout(stop,idleMs)
        timer.unref()
      }
      pending={finish}
      if(signal?.aborted)return abort()
      signal?.addEventListener('abort',abort,{once:true})
      bytes=0
      timer=setTimeout(()=>stop(Error('测试超过两分钟，已释放运行环境。请检查依赖后重试。')),120000)
      proc.stdin.write(JSON.stringify(input)+'\n')
    })
  }
  const session={stop,run}
  const gone=()=>stop(Error('本机练习进程未正常返回。请核对 Python 环境与内存，再次运行会重新加载。'))
  proc.once('error',gone)
  proc.stdin.on('error',gone)
  proc.once('close',gone)
  proc.stdout.setEncoding('utf8')
  proc.stdout.on('data',chunk=>{
    if(worker!==session)return
    bytes+=Buffer.byteLength(chunk)
    if(bytes>maxOutput)return stop(Error('练习输出过长。请检查函数。'))
    buffer+=chunk
    const lines=buffer.split('\n')
    buffer=lines.pop()
    for(const line of lines){
      if(!line.startsWith('EDGELAB_CHECK '))continue
      try{
        const result=JSON.parse(line.slice('EDGELAB_CHECK '.length))
        if(!pending||typeof result.ok!=='boolean')return gone()
        pending.finish(null,result)
        if(result.environment)stop()
      }catch{return gone()}
    }
  })
  proc.stderr.on('data',data=>{
    bytes+=data.length
    if(bytes>maxOutput)stop(Error('本机环境产生了过多诊断信息。请核对依赖。'))
  })
  return session
}

export function checkLesson(exe,path,env,input,signal){
  if(input.op!=='check')throw Error('这个进程只检查单个练习。')
  worker??=start(exe,path,env)
  return worker.run(input,signal)
}
