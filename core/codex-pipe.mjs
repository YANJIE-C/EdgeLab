import {spawn} from 'node:child_process'
import {tmpdir} from 'node:os'
import {createInterface} from 'node:readline'
import {childEnv} from './paths.mjs'

// New server per operation. Never reuse the parent Codex thread or expose this transport to HTTP clients.
export function mentorEnv(){
  const env=childEnv()
  for(const k of Object.keys(env))if(/^(GEMINI_API_KEY|GOOGLE_API_KEY|GOOGLE_APPLICATION_CREDENTIALS|GOOGLE_GENAI_USE_VERTEXAI|OPENAI_BASE_URL|ANTHROPIC_API_KEY)$/i.test(k))delete env[k]
  return env
}
export const chatConfig={
  'features.apps':false,'features.plugins':false,'features.hooks':false,'features.shell_tool':false,
  'features.unified_exec':false,'features.multi_agent':false,'features.multi_agent_v2':false,'features.memories':false,
  'features.skip_host_skill_discovery':true,'features.code_mode_host':false,web_search:'disabled',
  mcp_servers:{},'mcp_servers.node_repl.enabled':false,'memories.use_memories':false
}
export function mentorIssue(reason='',service='Codex'){
  const text=String(reason)
  if(/quota|usage limit|rate.?limit|exhausted|too many requests|429/i.test(text))return service+' 暂时没有可用额度，请查看重置时间。'
  if(/sign.?in|log.?in|authentication|unauthorized|unauthenticated|401/i.test(text))return '请在本机登录 '+service+'，再刷新状态。'
  if(/model.{0,40}(not found|invalid|unavailable|unknown|not supported)|invalid model/i.test(text))return '当前模型不可用，请刷新模型列表后重新选择。'
  if(/project.*(not found|does not exist|unknown)|unknown project|cannot find.*project/i.test(text))return '找不到已关联的 '+service+' 项目，请检查桌面项目或新建项目。'
  if(/thread.*not found|no rollout|conversation.*not found/i.test(text))return service+' 中找不到这条对话。已保留本地记录，请新建对话。'
  return service+' 没有完成这次操作。请检查本机版本、登录状态和网络。'
}
export async function withCodex(exe,work,{cwd=tmpdir(),timeout=35000,signal,event=()=>{}}={}){
  if(!exe)throw Error('未找到本机 Codex，请安装桌面版或配置 EDGELAB_CODEX。')
  if(signal?.aborted)throw Error('已停止。')
  const args=['app-server','--stdio','--forced-login-method','chatgpt']
  for(const [key,value] of Object.entries(chatConfig))args.push('-c',key+'='+JSON.stringify(value))
  const proc=spawn(exe,args,{cwd,windowsHide:true,env:mentorEnv(),stdio:['pipe','pipe','pipe']})
  const lines=createInterface({input:proc.stdout})
  let seq=0,ended=false,fail,bytes=0
  const pending=new Map()
  const failPromise=new Promise((_,reject)=>{fail=reject})
  const close=(err)=>{
    if(ended)return
    ended=true
    for(const item of pending.values())item.reject(err)
    pending.clear()
    if(err)fail(err)
    lines.close()
    proc.stdin.end()
    // A child tool can inherit pipe handles on Windows. Close the transport first and
    // allow the app server to reap its own helpers before a bounded fallback.
    proc.stdout.destroy();proc.stderr.destroy()
    const guard=setTimeout(()=>proc.kill(),err?1000:5000)
    guard.unref()
    proc.once('exit',()=>clearTimeout(guard))
    proc.unref()
  }
  const stop=()=>close(Error('已停止。'))
  const timer=setTimeout(()=>close(Error('本机 Codex 响应超时。')),timeout)
  signal?.addEventListener('abort',stop,{once:true})
  proc.on('error',()=>close(Error('无法启动本机 Codex。')))
  proc.on('close',()=>close(Error('Codex 连接已关闭，请检查桌面应用版本。')))
  proc.stdin.on('error',()=>close(Error('无法连接本机 Codex。')))
  proc.stderr.resume()
  proc.stdout.on('data',buf=>{bytes+=buf.length;if(bytes>16000000)close(Error('本次会话输出过长，请新建对话。'))})
  const emit=msg=>proc.stdin.write(JSON.stringify(msg)+'\n')
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    if(ended)return reject(Error('Codex 连接已关闭。'))
    const id=++seq
    pending.set(id,{resolve,reject,method})
    emit({id,method,params})
  })
  lines.on('line',s=>{
    if(ended||!s.trim())return
    try{
      const m=JSON.parse(s)
      if(m.method&&m.id!=null){
        // Deny any permissions, actions or tool callbacks requested by a model.
        emit({id:m.id,error:{code:-32601,message:'EdgeLab is a text-only client.'}})
        return
      }
      if(m.method){event(m.method,m.params||{});return}
      const item=pending.get(m.id)
      if(!item)return
      pending.delete(m.id)
      if(!m.error)item.resolve(m.result)
      else {
        const e=Error(mentorIssue(m.error.message))
        e.code=m.error.code;e.operation=item.method
        item.reject(e)
      }
    }catch{close(Error('Codex 返回了无法识别的消息。'))}
  })
  const run=async()=>{
    const init=await send('initialize',{clientInfo:{name:'edgelab',title:'EdgeLab',version:'1.4.0'},capabilities:{experimentalApi:true}})
    emit({method:'initialized'})
    return work(send,init)
  }
  try{return await Promise.race([run(),failPromise])}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);close()}
}
