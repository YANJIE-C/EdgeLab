import {join} from 'node:path'
import {existsSync,readdirSync,readFileSync,mkdirSync,statSync,unlinkSync,writeFileSync} from 'node:fs'
import {root,home} from './paths.mjs'
import {library,units,free} from '../content/lessons.mjs'
import {cppLessons} from '../content/cpp.mjs'
import {extras} from '../content/extra.mjs'
import {projects} from '../content/projects.mjs'
import {judge} from './judge.mjs'

const baseLessons=library.length, baseUnits=units.length
const dir=join(root,'content/updates'), personal=join(home,'courses')
const reserved=new Set([...cppLessons.map(l=>l.id),'pitch','gruprofile','switch','teacher','edge','tail','constructor','prototype','con','prn','aux','nul'])
const safe=s=>typeof s==='string'&&s.trim()&&s.length<12000
const numeric=n=>Number.isFinite(n)&&Math.abs(n)<=1e10
const idPattern=/^[a-z][a-z0-9_]{1,40}$/
function coachingGuide(input){
  if(input===undefined)return
  if(!Array.isArray(input)||input.length!==5||!input.every(x=>safe(x)&&x.length<=600))throw Error('principles 应依次包含场景、原理、适用条件、局限和验证办法这五段短文。')
  return input.map(x=>x.trim())
}
function validate(l,ids) {
  coachingGuide(l.principles)
  if(typeof l?.id!=='string'||!idPattern.test(l.id)||ids.has(l.id)||l.id in Object.prototype||reserved.has(l.id)||/^(?:com|lpt)\d$/.test(l.id))throw Error('题号格式错误、保留或已存在，请使用唯一小写题号。')
  if(typeof l.name!=='string'||!/^[a-zA-Z]\w{0,36}$/.test(l.name)||![l.title,l.request,l.concept,l.objective,l.interview,l.reason,l.starter,l.signature].every(safe))
    throw Error('请检查函数名、标题、引导与起始代码。')
  if(!Array.isArray(l.params)||!l.params.length||l.params.some(p=>!safe(p))||!Array.isArray(l.tips)||l.tips.length!==3||l.tips.some(t=>!safe(t)))throw Error('需要参数列表和三条提示。')
  if(!Array.isArray(l.cases)||l.cases.length<3||l.cases.length>80||l.cases.some(c=>!numeric(c.expected)||!Array.isArray(c.args)||c.args.length!==l.params.length||c.args.some(v=>!numeric(v)&&!(Array.isArray(v)&&v.length<=256&&v.every(numeric)))))throw Error('请检查数值测试输入与参考值。')
}
export function normalize(l,unit=baseUnits){
  const {id,name,title,objective,signature,params,starter,concept,request,interview,reason,tips,cases}=l
  const proj=projects.find(p=>p.id===id)
  return {id,name,title,objective,signature,params,starter,concept,request,interview,reason,tips,principles:coachingGuide(l.principles),unit,file:id+'.cpp',gpu:false,viz:proj?.viz||'example',lines:proj?.lines||null,terms:[],mins:proj?.mins||12,tag:proj?'项目实战':'拓展训练',cta:proj?'定位第一个 TODO，从这里开始写。':'检查每个输入，完成函数。',tests:cases.map((t,i)=>({args:t.args,expected:t.expected,hidden:i>=3}))}
}
export function refresh(){
  const errors=[]
  const next=[],chapters=[],ids=new Set([free.id,...library.slice(0,baseLessons).map(l=>l.id)])
  for(const folder of [dir,personal]){
    for(const name of existsSync(folder)?readdirSync(folder).filter(f=>f.endsWith('.json')).sort():[]){
      try{
        if(statSync(join(folder,name)).size>350000)throw Error('文件过大。')
        const pack=JSON.parse(readFileSync(join(folder,name),'utf8').replace(/^\uFEFF/,''))
        if(!safe(pack.unit)||!Array.isArray(pack.lessons)||!pack.lessons.length)throw Error('请检查 unit 和 lessons。')
        const bucket=[],tmp=new Set(ids)
        const unit=baseUnits+(chapters.includes(pack.unit)?chapters.indexOf(pack.unit):chapters.length)
        for(const lesson of pack.lessons){
          validate(lesson,tmp)
          tmp.add(lesson.id)
          bucket.push(normalize(lesson,unit))
        }
        for(const lesson of bucket)ids.add(lesson.id)
        if(!chapters.includes(pack.unit))chapters.push(pack.unit)
        next.push(...bucket)
      }catch(e){errors.push(name+' · '+e.message.slice(0,160))}
    }
  }
  library.splice(baseLessons,Infinity,...next)
  units.splice(baseUnits,Infinity,...chapters)
  return {added:next.length,errors,projects:projects.map(({id,title,objective,track,mins})=>({id,title,objective,track,mins,installed:ids.has(id)})),available:extras.map((l,unit)=>({id:l.id,title:l.title,objective:l.objective,unit:l.id==='plus_align16'?1:unit,installed:ids.has(l.id)}))}
}

export function parseLesson(raw){
  if(typeof raw!=='string'||raw.length>24000)throw Error('请提供不超过 24,000 字符的课程 JSON。')
  let input
  try {input=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1))}
  catch{throw Error('未得到有效的课程 JSON，请检查格式后重试。')}
  if(!input||Array.isArray(input))throw Error('每次请添加一道题。')
  const {id,title,signature,objective,concept,request,tips,reason,interview,starter,reference,cases}=input
  if(!safe(signature)||!/^(?:int|double) [A-Za-z]\w{0,36}\((?:int|double) [A-Za-z]\w*(?:,\s*(?:int|double) [A-Za-z]\w*){0,5}\)$/.test(signature))throw Error('函数应接收 1–6 个 int 或 double 标量，并返回 int 或 double。')
  const params=signature.slice(signature.indexOf('(')+1,-1).split(',').map(v=>v.trim().split(' ').at(-1))
  const name=signature.split('(')[0].split(' ').at(-1)
  const l={id,title,signature,name,params,objective,concept,request,tips,reason,interview,starter,cases,reference,principles:coachingGuide(input.principles)}
  validate(l,new Set([free.id,...projects.map(p=>p.id),...library.map(c=>c.id)]))
  if(!safe(reference)||!starter.includes(signature)||!reference.includes(signature)||starter===reference)throw Error('起始实现与参考实现应不同，且都应包含完全一致的函数签名。')
  if(cases.length<6||cases.length>24||new Set(cases.map(c=>JSON.stringify(c.args))).size!==cases.length)throw Error('请输入 6–24 组互不重复的用例。')
  const types=signature.split('(')[1].split(',').map(x=>x.trim().startsWith('int '))
  const valid=(v,int)=>numeric(v)&&(!int||Number.isInteger(v)&&v>=-2147483648&&v<=2147483647)
  if(cases.some(c=>!valid(c.expected,signature.startsWith('int '))||c.args.some((v,i)=>!valid(v,types[i]))))throw Error('测试数据含越界整数或非标量参数。')
  if(title.length>60||starter.length>5000||reference.length>5000)throw Error('请精简标题或实现。')
  return l
}
// This is an explicit consistency check, not proof of semantic correctness.
export async function verifyExtension(raw,projectId){
  const l=projectId?projects.find(p=>p.id===projectId):parseLesson(raw)
  if(!l||library.some(t=>t.id===l.id))throw Error('项目不存在或已加入。')
  const lesson=normalize(l)
  const solved=await judge(lesson,l.reference)
  if(solved.status!=='pass'){
    const t=solved.cases?.find(t=>!t.pass)
    const reason=t?'输入 '+JSON.stringify(t.args)+' 得到 '+t.actual+'，期望 '+t.expected:'请检查能否以 C++17 编译和运行。'
    throw Error('参考实现未通过自测。'+reason)
  }
  const start=await judge(lesson,l.starter)
  if(start.status!=='fail')throw Error(start.status==='pass'?'起始代码已经全对，请留出要实现的部分。':'起始代码无法正常运行，请先修正编译或越界错误。')
  return {lesson:l,passed:solved.passed,starterPassed:start.passed}
}
export function install(checked){
  const l=checked.lesson
  const file=join(personal,l.id+'.json')
  if(existsSync(file)||library.some(v=>v.id===l.id))throw Error('题号已存在，已保留原题和进度。')
  mkdirSync(personal,{recursive:true})
  const {reference:_reference,...task}=l
  writeFileSync(file,JSON.stringify({unit:projects.some(p=>p.id===l.id)?'项目实战':'个性化加练',lessons:[task]},null,2),'utf8')
  return l.id
}
export function removePersonal(id){
  if(typeof id!=='string'||!idPattern.test(id))throw Error('题号格式不正确。')
  const file=join(personal,id+'.json')
  if(!existsSync(file))throw Error('仅支持删除用户自建或导入的个人拓展题，内置课程受保护。')
  unlinkSync(file)
  return {ok:true,id}
}
export function builtin(id){
  const l=extras.find(e=>e.id===id)
  if(!l)throw Error('没有这道拓展题。')
  return JSON.stringify(l)
}
