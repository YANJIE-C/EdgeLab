import {existsSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {capture} from './child.mjs'
import {checkPort} from './pack-port.mjs'
import {checkSource} from './course-sources.mjs'
import {runToolkit} from './toolkit.mjs'
import {checkLesson,closeChecks} from './torch-session.mjs'
import {home, root, python, childEnv} from './paths.mjs'
import {atomic, read} from './store.mjs'
import {units} from '../content/scaffold.mjs'
import {checks,matchAnswer} from '../content/scaffold-checks.mjs'

import {trainingId} from '../content/training-project.mjs'
const kit=join(root,'examples','edge_starter')
const worker=join(root,'tools','torch_lesson.py')
const byId=new Map(units.map(u=>[u.id,u]))
const defaultPython=join(root,'.local','tools','torch-cpu',...(process.platform==='win32'?['Scripts','python.exe']:['bin','python']))
const readKit=name=>readFileSync(join(kit,name),'utf8').replaceAll('\r\n','\n')
let running=false

function runtime(){
  const path=process.env.EDGELAB_TORCH_PYTHON||defaultPython
  const disabled=process.env.EDGELAB_TEAM_PREVIEW==='1'||process.env.EDGELAB_NO_RUNNER==='1'
  return {path,disabled,available:!disabled&&existsSync(path)}
}
function load(file){
  if(!existsSync(file))return {file,units:{},days:[],rewrite:null,port:null}
  try{
    const doc=JSON.parse(read(file))
    if(doc?.format!==1||!Array.isArray(doc.units))throw Error()
    const entries={}
    for(const r of doc.units){
      if(!byId.has(r?.id)||!Number.isSafeInteger(r.rev)||typeof r.code!=='string'||r.code.length>4000||
        !Number.isInteger(r.hint)||r.hint<0||r.hint>3||!Number.isSafeInteger(r.attempts))throw Error()
      entries[r.id]=r
    }
    // The project has a dedicated file. Old single-course profiles predate notes.
    const {days=[],rewrite=null,port=null}=doc
    if(!Array.isArray(days)||days.length>70||new Set(days.map(item=>item.day)).size!==days.length||
      days.some(item=>!validNote(item)||!Number.isSafeInteger(item.rev)))throw Error()
    for(const attempt of [rewrite,port]){
      if(attempt!==null&&(!Number.isSafeInteger(attempt.rev)||typeof attempt.passed!=='boolean'||
        typeof attempt.code!=='string'||attempt.code.length>4000))throw Error()
    }
    return {file,units:entries,days,rewrite,port}
  }catch{throw Error('脚手架草稿读取失败，原文件仍保留。请检查学习备份。')}
}
function validNote({day,note,done}){
  return ((Number.isInteger(day)&&day>=1&&day<=30)||(typeof day==='string'&&/^custom:[\w-]{1,60}$/.test(day)))&&typeof note==='string'&&note.length<=1600&&
    typeof done==='boolean'&&(!done||Boolean(note.trim()))
}
function persist({file,units,days,rewrite,port}){
  const data={format:1,units:Object.values(units)}
  if(file===join(home,'training-edge30-v1.json'))Object.assign(data,{days,rewrite,port})
  atomic(file,JSON.stringify(data,null,1),true)
}
function save(state,record){
  state.units[record.id]=record
  persist(state)
  return record
}
function started(state,unit){
  return state.units[unit.id]||{id:unit.id,code:unit.starter,rev:0,hint:0,attempts:0,passed:false,revealed:false,quiz:false,transfer:false}
}
function conflict(record){
  return {conflict:true,record,message:'另一个窗口已更新本节。先复制当前草稿，再载入最新版本。'}
}
function sourceFor(unit){
  const text=readKit(unit.file)
  const part=text.slice(text.indexOf('def '+unit.id+'('))
  const solution=part.split(/\n(?=\S)/)[0].trimEnd()+'\n'
  if(!solution.startsWith('def '+unit.id+'('))throw Error('练习和参考文件没有对齐。')
  return solution
}
async function run(input,signal){
  const {available,path,disabled}=runtime()
  const exe=available?path:python
  if(disabled)throw Error('协作预览和受限环境关闭了本地 Python 调用。')
  if(!exe||(!available&&input.op!=='archive'))throw Error('尚未设置 PyTorch 环境。打开「运行环境」查看安装方法。')
  if(running)throw Error('本机还有一个练习在运行，请等待它结束。')
  running=true
  try{
    const env=childEnv()
    Object.assign(env,{CUDA_VISIBLE_DEVICES:'',OMP_NUM_THREADS:'1',MKL_NUM_THREADS:'1',OPENBLAS_NUM_THREADS:'1'})
    if(input.op==='check')return await checkLesson(exe,worker,env,input,signal)
    if(input.op==='project')closeChecks()
    const result=await capture(exe,['-I','-B','-X','utf8',worker],JSON.stringify(input),{timeout:120000,limit:256000,signal,env})
    try{
      const answer=JSON.parse(result.output)
      if(result.code!==0||typeof answer.ok!=='boolean')throw Error()
      return answer
    }catch{throw Error('练习进程未正常返回。请检查 Python 环境、依赖和可用内存。')}
  }finally{running=false}
}

export async function scaffold(p,signal){
  if(p.project!=null&&p.project!==trainingId)throw Error('未知实训项目。')
  if(p.op==='source-status')return checkSource(p.answer)
  if(p.op==='kit-run'||p.op==='kit-archive')return runToolkit(p.answer,p.op==='kit-archive',runtime(),signal)
  const file=join(home,p.project===trainingId?'training-edge30-v1.json':'scaffold-v1.json')
  const state=load(file)
  const {available,disabled}=runtime()
  if(p.op==='open'){
    return {available,disabled,canDownload:!disabled&&Boolean(available||python),
      units:units.map(u=>started(state,u)),readme:readKit('README.md'),days:state.days,rewrite:state.rewrite,port:state.port}
  }
  if(['note','rewrite','port'].includes(p.op)&&p.project!==trainingId)throw Error('请先在实训台选择对应项目。')
  if(p.op==='note'){
    const draft=p.answer
    if(!draft||!validNote(draft))throw Error('请选择第 1 到 30 天，记录最多 1600 字。完成前先写一句自己的验证结果。')
    const {day,note,done,rev}=draft
    const previous=state.days.find(item=>item.day===day)
    if(!previous&&state.days.length>=70)throw Error('项目实战记录已满，请先导出备份。')
    if((previous?.rev??0)!==rev)return {stale:true,days:state.days}
    const item={day,note,done,rev:rev+1}
    state.days=state.days.filter(d=>d.day!==day).concat(item)
    persist(state)
    return {ok:true,days:state.days}
  }
  if(p.op==='rewrite'||p.op==='port'){
    const key=p.op
    if(disabled)throw Error('当前环境已关闭专项测试。')
    const {code,rev}=p.answer||{}
    if(typeof code!=='string'||code.length>4000)throw Error('请写一个不超过 4000 字符的 pack 函数。')
    if((state[key]?.rev??0)!==rev)return {stale:true,[key]:state[key]}
    const result=key==='port'?await checkPort(code):await run({op:'check',unit:'pack',code,rewrite:true},signal)
    const fresh=load(file)
    if((fresh[key]?.rev??0)!==rev)return {stale:true,[key]:fresh[key]}
    if(!result.environment&&!signal?.aborted){
      fresh[key]={code,rev:rev+1,passed:result.ok}
      persist(fresh)
    }
    return {ok:result.ok,[key]:fresh[key],result}
  }
  if(p.op==='sample')return run({op:'archive'},signal)
  if(p.op==='project'||p.op==='archive'){
    const all=units.map(u=>started(state,u))
    if(all.some(r=>!r.passed||p.revs?.[r.id]!==r.rev))throw Error('先通过八节测试。其他窗口改过练习时，请刷新后再试。')
    const result=await run({op:p.op,sources:Object.fromEntries(all.map(r=>[r.id,r.code]))},signal)
    const fresh=load(file)
    if(all.some(r=>fresh.units[r.id]?.rev!==r.rev))throw Error('运行期间有代码变动，请用最新草稿再验证一次。')
    return result
  }
  const unit=byId.get(p.id)
  if(!unit)throw Error('没有这节脚手架练习。')
  const record=started(state,unit)
  if(record.rev!==p.rev)return conflict(record)
  if(p.op==='save'){
    if(typeof p.code!=='string'||p.code.length>4000||!Number.isInteger(p.hint)||p.hint<0||p.hint>3)throw Error('每节最多 4000 字符，提示级别为 0 到 3。')
    const changed=p.code!==record.code
    const hint=Math.max(p.hint,record.hint)
    if(!changed&&hint===record.hint)return {record}
    return {record:save(state,{...record,rev:record.rev+1,code:p.code,hint,passed:!changed&&record.passed,transfer:!changed&&Boolean(record.transfer)})}
  }
  if(p.op==='quiz'||p.op==='transfer'){
    const spec=checks[unit.id],quiz=p.op==='quiz'
    if(quiz&&(!Number.isInteger(p.answer)||!spec.choices[p.answer]))throw Error('请选择题目里的选项。')
    if(!quiz&&(!record.passed||typeof p.answer!=='string'||p.answer.length>80))throw Error('请先运行本节测试，再填写自己的答案。')
    const ok=quiz?p.answer===spec.correct:matchAnswer(spec,p.answer)
    if(!ok||record[p.op])return {ok,record}
    return {ok,record:save(state,{...record,rev:record.rev+1,[p.op]:true})}
  }
  if(p.op==='solution'){
    const code=sourceFor(unit)
    const keep=record.revealed?record:save(state,{...record,rev:record.rev+1,revealed:true})
    return {record:keep,code}
  }
  if(p.op==='check'){
    const result=await run({op:'check',unit:p.id,code:record.code},signal)
    const latest=load(file),current=started(latest,unit)
    if(current.rev!==record.rev)return conflict(current)
    if(result.environment)return {record,result}
    return {record:save(latest,{...record,rev:record.rev+1,attempts:record.attempts+1,passed:result.ok,transfer:Boolean(result.ok&&record.transfer)}),result}
  }
  throw Error('不支持这个练习操作。')
}
