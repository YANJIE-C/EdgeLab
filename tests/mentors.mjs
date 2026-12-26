// All account and model calls in this suite are replaced before creating a transport.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const tmp=mkdtempSync(join(tmpdir(),'edgelab-mentor-test-'))
process.env.EDGELAB_HOME=tmp
process.env.EDGELAB_NO_MENTOR_SYNC='1'
const {createMentorStore}=await import('../core/mentor-store.mjs')
const {writeProjectMemory,readProjectMemory,appendProjectMemory}=await import('../core/project-memory.mjs')
const {geminiModels,geminiQuota,codexModels,chatModels,codexQuota,mentorStatus,getSession}=await import('../core/mentor-status.mjs')
const {codexChat,geminiChat,chatModeRole,composeInstructions}=await import('../core/mentor-native.mjs')
const {mentorEnv}=await import('../core/codex-pipe.mjs')
assert(!Object.keys(mentorEnv()).some(k=>/^(CODEX_THREAD|GEMINI_API_KEY|GOOGLE_API_KEY|OPENAI_API_KEY)/.test(k)))
assert.equal(mentorStatus({provider:'gemini'}).available,false)
assert.equal(mentorStatus({provider:'chatgpt'}).available,false)
await assert.rejects(getSession('codex','m'),/关闭/)
await assert.rejects(getSession('chatgpt','m'),/关闭/)
assert.throws(()=>mentorStatus({provider:'invalid'}))
assert.deepEqual(codexQuota({rateLimitsByLimitId:{codex:{primary:{usedPercent:22,windowDurationMins:300,resetsAt:1788615000},secondary:{usedPercent:null,windowDurationMins:10080}}}}),
 [{minutes:300,left:78,reset:1788615000000},{minutes:10080,left:null,reset:null}])
assert.equal(codexQuota({rateLimits:{primary:{usedPercent:100}}})[0].left,0)
assert.deepEqual(codexQuota(null),[])
assert.deepEqual(geminiQuota({command:{data:{groups:[{buckets:[
 {id:'other-5h',remaining_fraction:1},{id:'gemini-5h',remaining_fraction:.671248,window:'5h',reset_time:'2026-01-01T00:00:00Z'},
 {id:'gemini-weekly',remaining_fraction:null,window:'weekly'}]}]}}}),
 [{minutes:300,left:67.1,reset:1767225600000},{minutes:10080,left:null,reset:null}])
assert.equal(geminiModels('gemini-project-high\tGemini High\nclaude-2\tOther\ngemini-pro-orchestrator\tMixed\n--x Bad').length,1)
assert.deepEqual(codexModels([{model:'a',supportedReasoningEfforts:[{reasoningEffort:'low'}]},{model:'--bad'}])[0].efforts,['low'])
assert.equal(chatModels([{model:'a',defaultReasoningEffort:'medium',supportedReasoningEfforts:[{reasoningEffort:'low'},{reasoningEffort:'medium'}]}])[0].effort,'low')
assert.match(chatModeRole,/基本语法/)
writeProjectMemory('proj_hydro','# 项目记忆：流域水文\n目标：物理引导 HBV-LSTM')
assert.match(readProjectMemory('proj_hydro'),/HBV-LSTM/)
appendProjectMemory('proj_hydro','Softplus 输出恒正且可微','核心结论')
assert.match(readProjectMemory('proj_hydro'),/Softplus/)
assert.match(composeInstructions(chatModeRole,readProjectMemory('proj_hydro')),/MEMORY\.md/)
// Even if the learner explicitly files a lesson in a bound project, the
// conversation title and instructions must not add its name or MEMORY.md.
{
  const calls=[]
  const isolated=createMentorStore({file:join(tmp,'study.json'),bridge:()=>({codex:'test',gemini:'test'}),
    talk:async({prompt,title,memory},{onStarted})=>{
      const nativeId=randomUUID()
      calls.push({prompt,title,memory})
      onStarted(nativeId)
      return {nativeId,reply:'回想一下输入。'}
    },
  })
  for(const provider of ['codex','chatgpt','gemini']){
    const project=await isolated.library({op:'ensure-project',provider,name:'水文模拟',workspaceKey:'proj_hydro'})
    const projectId=project.ensuredId
    for(const [scope,key,fromStudy] of [
      ['study:torch-starter-pack',''],['study:guided-cpp_values','proj_hydro'],['code-aa','',true],['code-aa',''],
    ]){
      const {rev}=await isolated.library({op:'list',provider})
      const {chat}=await isolated.library({op:'create-chat',provider,scope,projectId,rev})
      await isolated.send({provider,projectId,chatId:chat.id,version:chat.version,text:'请给一个反例',model:'offline',
        fromStudy,...(key?{workspaceKey:key}:{})},new AbortController().signal)
      const sent=calls.at(-1)
      if(scope.startsWith('study:')||fromStudy){
        assert.equal(sent.memory,'')
        assert.equal(sent.title,'请给一个反例')
        assert.equal(sent.prompt,'【我的问题】\n请给一个反例')
      }else assert.match(sent.memory,/HBV-LSTM/)
    }
  }
  assert.equal(calls.length,12)
  console.log('Study mentor | no implicit project title or memory, standard project memory preserved')
}
const file=join(tmp,'db.json'),scope='code-aa',provider='codex',nativeId=randomUUID()
let calls=0,releaser
const talk=async({project,chat,prompt},{onStarted,signal,onText})=>{
  calls++;assert.equal(project.provider,provider)
  assert(!prompt.includes('other-provider'))
  assert.ok(!Object.hasOwn(chat,'messages'))
  if(calls===2)assert.equal(chat.nativeId,nativeId)
  onStarted(nativeId)
  if(prompt.includes('挂起'))await new Promise(r=>{releaser=r})
  if(signal?.aborted)throw Error('已停止。')
  onText('5')
  return {reply:'引用修改原对象。',nativeId}
}
const bridge=()=>({codex:'test',gemini:'test'})
const s=createMentorStore({file,talk,bridge})
let rev=0
const run=async(op,p={})=>{const x=await s.library({provider,rev,op,...p});rev=x.rev??rev;return x}
const index=await run('list')
assert.equal(index.projects.length,1)
const projectId=(await run('create-project',{name:'C++ 回炉'})).added
await assert.rejects(run('create-project',{name:'C++ 回炉'}),/同名/)
await assert.rejects(run('create-project',{name:'新课',rev:-1}),/刷新/)
const {chat}=await run('create-chat',{scope,projectId})
const chatId=chat.id,ctx={provider,projectId,chatId,model:'m',effort:'medium'}
const abort=new AbortController()
const pending=s.send({...ctx,text:'挂起',material:'private-example',version:0},abort.signal)
await assert.rejects(s.send({...ctx,text:'抢占',version:0}),/更新|重复/)
await run('list')
await assert.rejects(run('delete',{kind:'project',projectId,confirm:true}),/回答/)
releaser()
const done=await pending
assert.equal(done.messages.length,2)
assert.equal(done.messages[0].attached,15)
assert(!readFileSync(file,'utf8').includes('private-example'))
await assert.rejects(s.send({...ctx,text:'拿错会话',version:2,provider:'gemini'}))
await assert.rejects(s.send({...ctx,text:'旧版本',version:0}))
const more=await s.send({...ctx,text:'继续问',version:done.version})
assert.equal(more.messages.length,4)
assert.equal((await run('list',{query:'引用'})).chats[0].match,true)
assert.equal((await run('list',{provider:'gemini'})).chats.length,0)
assert.equal((await run('list',{provider:'chatgpt'})).projects.length,1)
assert.equal((await run('list',{provider:'chatgpt'})).connected,true)
const ensured=await run('ensure-project',{provider:'chatgpt',name:'物理引导流域',workspaceKey:'proj_hydro'})
assert.ok(ensured.ensuredId)
const ensuredAgain=await run('ensure-project',{provider:'chatgpt',name:'物理引导流域',workspaceKey:'proj_hydro'})
assert.equal(ensuredAgain.ensuredId,ensured.ensuredId)
await run('rename',{kind:'project',projectId,name:'推理工程'})
await run('rename',{kind:'chat',projectId,chatId,name:'C++ 引用'})
const copy=createMentorStore({file,talk,bridge})
assert.equal((await copy.library({op:'open',...ctx})).title,'C++ 引用')
await assert.rejects(run('delete',{kind:'chat',projectId,chatId:''}))
await assert.rejects(run('delete',{kind:'chat',projectId,chatId}),/确认/)
await run('delete',{kind:'chat',projectId,chatId,confirm:true})
await assert.rejects(run('open',{chatId,projectId}),/删除/)
await run('delete',{kind:'project',projectId,confirm:true})
await assert.rejects(run('restore',{kind:'chat',projectId,chatId}),/先恢复/)
await run('restore',{kind:'project',projectId})
await run('restore',{kind:'chat',projectId,chatId})
const again=await run('open',ctx)
assert.equal(again.messages.length,4)
const halted=s.send({...ctx,text:'挂起',version:again.version},abort.signal)
abort.abort();releaser()
await assert.rejects(halted,/已停止/)
assert.equal((await run('open',ctx)).interrupted,true)
assert.equal(calls,3)
console.log('Mentor library | CRUD, role isolation, stale versions, busy locks, cancellation, recovery, quota parsing and restart OK')

const target={id:randomUUID(),cwd:tmp,key:randomUUID()},model='gemini-a',prompt='first\n/command\nlast'
const endpoint={exe:'FAKE',target,model,prompt}
const googleLines=[]
function agMock(exe,args,opt){
  assert.equal(exe,'FAKE');assert.equal(opt.cwd,tmp)
  assert(args.includes('--disable-slash-commands'));assert(!args.includes('--dangerously-skip-permissions'))
  assert(!args.join(' ').includes('first'))
  assert.equal(args.includes('--project'),!args.includes('--conversation'))
  const policy=JSON.parse(args[args.indexOf('--settings')+1])
  assert.deepEqual(policy.permissions.deny.map(k=>k.split('(')[0]).sort(),['command','download_url','execute_url','mcp','read_file','read_url','write_file'])
  const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough(),kill:()=>{}})
  const send=m=>child.stdout.write(JSON.stringify(m)+'\n')
  child.stdin.on('data',chunk=>{
    googleLines.push(...chunk.toString().trim().split('\n'))
    queueMicrotask(()=>{
      send({event:'step_update',step_update:{step_type:'agent_response',text_delta:'答'}})
      send({event:'result',result:{conversation_id:nativeId,status:'SUCCESS',response:'回答'}})
      child.emit('close',0)
    })
  })
  queueMicrotask(()=>send({event:'init',conversation_id:nativeId,init:{cwd:tmp,permission_mode:'request-review',model}}))
  return child
}
for(const resume of [undefined,nativeId]){
  let part
  const result=await geminiChat({...endpoint,nativeId:resume},{launch:agMock,onText:t=>{part=t}})
  assert.equal(result.nativeId,nativeId);assert.equal(result.reply,'回答');assert.equal(part,'答')
}
await assert.rejects(geminiChat({...endpoint,model:'other'},{launch:agMock}),/取消发送/)
assert.equal(googleLines.length,2)
assert.ok(googleLines.every(s=>JSON.parse(s).message.content.endsWith(prompt)))
const seen=[]
const connect=(exe,work,{event})=>work(async(method,p)=>{
  seen.push(method)
  const thread={projectId:target.id,id:nativeId,cwd:tmp}
  if(method==='project/read')return {project:{id:target.id,roots:[{path:tmp}],metadata:{edgelab:target.key}}}
  if(method==='account/read')return {account:{type:'chatgpt'}}
  if(method==='thread/read')return {thread}
  if(method==='thread/start'||method==='thread/resume'){
    assert.equal(p.sandbox,'read-only');assert.equal(p.config['features.shell_tool'],false)
    return {thread,model}
  }
  if(method==='thread/name/set')return {}
  assert.equal(method,'turn/start')
  assert.equal(p.input.length,1)
  assert.equal(p.input[0].text,prompt)
  const turn={id:'test',status:'completed'}
  event('item/agentMessage/delta',{itemId:'test',threadId:nativeId,delta:'答'})
  event('item/completed',{threadId:nativeId,item:{type:'agentMessage',text:'最终回答',phase:'final_answer'}})
  event('turn/completed',{threadId:nativeId,turn})
  return {turn}
})
for(const native of [undefined,nativeId]){
  const reply=await codexChat({...endpoint,title:'测试',nativeId:native},{connect})
  assert.equal(reply.reply,'最终回答')
}
await assert.rejects(codexChat({...endpoint,model:'other'},{connect}),/取消发送/)
assert.equal(seen.filter(t=>t==='turn/start').length,2)
assert.equal(seen.filter(t=>t==='thread/resume').length,1)
console.log('Offline protocol tests | no external messages, strict model checks, native IDs, forced ChatGPT, one JSON line per question, stream and resume OK')
