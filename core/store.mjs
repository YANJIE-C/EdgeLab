import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync,copyFileSync,readdirSync,statSync,unlinkSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {home,practice} from './paths.mjs'
import {allLessons,free,version} from '../content/lessons.mjs'
import {rememberFailures} from './adapt.mjs'
import {suiteId} from './examples.mjs'

for(const dir of [home,practice,join(practice,'review'),join(home,'history'),join(home,'checks')])mkdirSync(dir,{recursive:true})
export const digest=s=>createHash('sha256').update(s,'utf8').digest('hex').slice(0,24)
const db=join(home,'progress.json')
export function atomic(file,string,backup=false){
  mkdirSync(dirname(file),{recursive:true})
  const tmp=file+'.'+randomUUID().slice(0,10)+'.tmp'
  writeFileSync(tmp,string,'utf8')
  if(backup && existsSync(file))copyFileSync(file,file+'.bak')
  renameSync(tmp,file)
}
export const read=f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'').replaceAll('\r\n','\n')
function loadDb(){
  if(!existsSync(db))return {schema:1,progress:{},notes:{},saved:[],pages:{},log:[],settings:{}}
  try{return JSON.parse(read(db))}
  catch{
    if(!existsSync(db+'.bak'))throw Error('无法读取进度文件，请检查本地备份。')
    copyFileSync(db,db+'.'+Date.now()+'.bad')
    const restored=JSON.parse(read(db+'.bak'))
    copyFileSync(db+'.bak',db)
    return restored
  }
}
export const state=loadDb()
export function commit(){
  state.changed=Date.now()
  atomic(db,JSON.stringify(state,null,1),true)
}
export function progress(id){
  return state.progress[id]??={attempts:0,fails:0,cleared:0,hints:0,softHint:false,help:0,roundFails:0,round:0,reviews:0,interval:0,independent:0}
}
export function summary(){
  const {progress,log,changed}=state
  return {progress,log:log.slice(-60),changed}
}
export function fileOf(l,review=false){return join(practice,review?'review':'',l.file)}
function checkFile(l,review){return join(home,'checks',(review?'r-':'')+l.id+'.json')}
function historyDir(l,review){
  return join(home,'history',(review?'r-':'')+l.id)
}
function archive(l,review,old) {
  const d=historyDir(l,review)
  mkdirSync(d,{recursive:true})
  const filename=Date.now()+'-'+digest(old).slice(0,6)+'.cpp'
  writeFileSync(join(d,filename),old,'utf8')
  const ordered=readdirSync(d).filter(n=>/^\d+-[a-f0-9]{6}\.cpp$/.test(n)).sort()
  for(const n of ordered.slice(0,-40))unlinkSync(join(d,n))
}
export function history(l,review){
  const dir=historyDir(l,review)
  if(!existsSync(dir))return []
  return readdirSync(dir).filter(n=>/^\d+-[a-f0-9]{6}\.cpp$/.test(n)).sort().reverse().map(n=>({time:Number(n.split('-')[0]),code:read(join(dir,n))}))
}
export function codeState(l,review=false,withResult=true) {
  const file=fileOf(l,review)
  if(!existsSync(file))atomic(file,l.starter)
  if(statSync(file).size>100000)throw Error('练习文件超出 100 KB，请在 VS Code 中精简后重新加载。')
  const code=read(file),rev=digest(code)
  let result=null
  const last=checkFile(l,review)
  if(withResult && existsSync(last)){
    const stored=JSON.parse(read(last))
    if(stored.rev===rev&&stored.version===version&&(stored.suite||'')===suiteId(state.progress[l.id])&&(l!==free||stored.result?.inputRev===(state.input?digest(state.input):null)))result=stored.result
  }
  return {code,rev,result,review,...(review&&l.cpp?{reviewStarter:l.blank}:{})}
}
export function saveFile(l,review,code,base,manual=false) {
  if(typeof code!=='string'||code.length>20000)throw Error('文件最多保留 20,000 个字符。')
  const before=codeState(l,review,false)
  if(before.code===code)return before
  if(base!==before.rev)return {...before,conflict:true}
  const file=fileOf(l,review)
  if(manual||Date.now()-statSync(file).mtimeMs>40000||before.code===l.starter)archive(l,review,before.code)
  atomic(file,code)
  return {code,rev:digest(code),review}
}
function event(id,kind,details) {
  state.log.push({at:Date.now(),id,kind,...details})
  state.log=state.log.slice(-800)
}
export function reveal(l,count){
  let p=progress(l.id)
  if(count>p.hints){
    p.help+=count-p.hints
    p.hints=count
    p.softHint=count===1
    event(l.id,'hint',{count,softHint:p.softHint})
    commit()
  }
  return summary()
}
export function beginReview(l) {
  const p=progress(l.id)
  if(!p.review||p.roundDone){
    const f=fileOf(l,true)
    if(existsSync(f))archive(l,true,read(f))
    atomic(f,l.blank||l.starter)
    const check=checkFile(l,true)
    if(existsSync(check))atomic(check,'{}')
    p.round++
    p.review=true
    p.hints=0
    p.softHint=false
    p.roundFails=0
    p.roundDone=false
    event(l.id,'review')
    commit()
  }
  return {...codeState(l,true),...summary()}
}
export function finishReview(l) {
  const p=progress(l.id)
  p.review=false
  p.hints=0
  p.softHint=false
  p.roundFails=0
  p.roundDone=false
  commit()
  return {...codeState(l,false),...summary()}
}
export function saveResult(l,review,rev,result,now=Date.now(),suite=suiteId(state.progress[l.id])){
  if(suite!==suiteId(state.progress[l.id])||codeState(l,review,false).rev!==rev||!!state.progress[l.id]?.review!==review)
    return {outdated:true}
  atomic(checkFile(l,review),JSON.stringify({rev,version,result,suite}))
  if(l.id===free.id)return summary()
  const p=progress(l.id)
  const passed=result.status==='pass'
  const wasDone=p.roundDone
  p.attempts++
  p.at=now
  p.status=result.status
  if(!passed){
    rememberFailures(l,p,result,now)
    p.fails++
    p.roundFails++
    p.roundDone=false
    p.lastMistake={at:now,tip:result.hint,status:result.status,line:result.errorLine,test:result.cases?.find(t=>!t.pass)}
    if(p.cleared)p.next=Math.min(p.next||now,now)
  } else {
    const previouslyCleared=!!p.cleared
    p.cleared ||= now
    p.lastPassHash=rev
    p.lastPassAt=now
    if(!wasDone){
      const independent=p.hints===0&&p.roundFails===0
      // Only an L1-only first attempt can hold the existing interval. No credit
      // as an independent pass, and no promotion on repeated submissions.
      const light=p.hints===1&&p.roundFails===0
      if(review)p.reviews++
      if(independent)p.independent++
      p.lastIndependent=independent
      p.lastSoftHint=light
      p.roundDone=true
      const days=[1,3,7,14,30]
      const prior=Number.isInteger(p.interval)&&p.interval>=0&&p.interval<days.length?p.interval:0
      if(previouslyCleared&&review&&independent)p.interval=Math.min(prior+1,days.length-1)
      else if(previouslyCleared&&review&&light)p.interval=prior
      else p.interval=0
      p.next=now+days[p.interval]*86400000
      p.roundFails=0
    }
  }
  event(l.id,result.status,{review,hints:p.hints,softHint:passed&&!wasDone&&!!p.lastSoftHint,passed:result.passed,total:result.cases?.length})
  commit()
  return summary()
}
export function checkpoint(){
  const library=allLessons()
  const done=library.filter(l=>state.progress[l.id]?.cleared)
  const due=done.filter(l=>state.progress[l.id].next<=Date.now())
  const rows=library.filter(l=>state.progress[l.id]?.attempts).map(l=>{
    const p=state.progress[l.id]
    return '| '+l.title+' | '+p.attempts+' | '+p.fails+' | '+p.help+' | '+p.independent+' | '+(p.cleared?p.lastSoftHint?'轻引导通过':'已通过':'练习中')+' |'
  })
  const errors=library.filter(l=>state.progress[l.id]?.lastMistake).map(l=>'- '+l.title+' · '+state.progress[l.id].lastMistake.tip)
  return ['# EdgeLab 学习记录','',new Date().toLocaleDateString('zh-CN')+' · 课程 '+version+' · 已完成 '+done.length+'/'+library.length,
    '','当前目标是掌握端侧推理、C++ 与算子部署，理解指标口径并构建可信的性能对照。',
    '','## 需要复习','',due.map(l=>l.title).join('、')||'暂无到期题目','',
    '| 课程 | 提交 | 失误 | 提示 | 独立通过 | 进度 |','|---|---:|---:|---:|---:|---|',...rows,
    '','## C++ 场景判断','',...library.filter(l=>l.cpp&&state.progress[l.id]?.decision).map(l=>{const d=state.progress[l.id].decision;return '- '+l.title+' · '+(d.correct?'上次正确':'待复习')+' · 选择 '+d.attempts+' 次，误选 '+d.mistakes+' 次'}),'','## 最近的错误线索','',...errors,'','## 下次请 Codex 帮我做的事','',
    '先看薄弱点，让我独立解释一道变式。结合 EdgeLab 的课程说明和当前源码，增加一节能运行、可验证、带图解的课，保留旧课程 ID 和所有练习、笔记与进度。',''].join('\n')
}
