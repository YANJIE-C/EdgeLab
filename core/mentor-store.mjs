import {existsSync,readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {home} from './paths.mjs'
import {atomic} from './store.mjs'
import {requireProvider,getSession,mentorStatus} from './mentor-status.mjs'
import {uuid,createDedicated,deskBinding,deskName} from './mentor-projects.mjs'
import {askMentor} from './mentor-native.mjs'
import {confirmPaper} from './paper-xray.mjs'
import {readProjectMemory,validMemoryKey} from './project-memory.mjs'

const dbPath=join(home,'mentor-library.json')
const must=(v,msg='请检查项目、对话和输入。')=>{if(!v)throw Error(msg)}
const now=()=>Date.now()
const projectRecord=(provider,name,workspaceKey='')=>({id:randomUUID(),provider,name,...(workspaceKey?{workspaceKey}:{}),updated:now()})
const chatRecord=(projectId,scope,title)=>({
  id:randomUUID(),projectId,scope,title:title||'新对话',auto:!title,updated:now(),version:0,messages:[]
})
const short=(s,limit)=>{
  must(typeof s==='string'&&s.trim()&&s.trim().length<=limit&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s),'请输入 1 到 '+limit+' 字的单行名称。')
  return s.trim()
}
const checkScope=v=>{
  must(typeof v==='string'&&/^[a-zA-Z0-9_:-]{1,160}$/.test(v),'无法识别当前学习主题。')
  return v
}
function load(file){
  if(!existsSync(file)){
    const fresh={schema:1,rev:0,projects:['codex','chatgpt','gemini'].map(p=>projectRecord(p,deskName)),chats:[]}
    atomic(file,JSON.stringify(fresh))
    return fresh
  }
  try{
    const doc=JSON.parse(readFileSync(file,'utf8'))
    must(doc.schema===1&&Number.isSafeInteger(doc.rev)&&Array.isArray(doc.projects)&&Array.isArray(doc.chats))
    for(const p of doc.projects){must(uuid(p.id));requireProvider(p.provider)}
    for(const c of doc.chats)must(uuid(c.id)&&doc.projects.some(p=>p.id===c.projectId)&&Array.isArray(c.messages))
    if(!doc.projects.some(p=>p.provider==='chatgpt')){
      doc.projects.push(projectRecord('chatgpt',deskName))
    }
    return doc
  }catch{throw Error('导师记录暂时无法读取，已保留原文件和备份。')}
}
const keys=(p,fields)=>fields.reduce((out,key)=>({...out,[key]:p[key]}),{})
const describe=p=>({...keys(p,['id','name','provider','updated','deleted','workspaceKey']),dedicated:!!p.nativeId})
const card=c=>({...keys(c,['id','projectId','title','scope','updated','version','deleted','interrupted','model','effort']),count:c.messages.length,linked:!!c.nativeId})
const detail=c=>({...card(c),messages:c.messages,session:c.nativeId||null})
const badVersion='对话已在其他窗口更新。请刷新列表后重试。'
export function createMentorStore({file=dbPath,talk=askMentor,bridge=deskBinding,create=createDedicated}={}){
  let doc
  const busy=new Set(),building=new Set()
  const read=()=>doc??=load(file)
  const write=fn=>{
    // Synchronous commit after re-reading the latest in-process revision. Do not swap memory before the atomic rename.
    const next=structuredClone(read())
    const result=fn(next)
    next.rev++
    atomic(file,JSON.stringify(next),true)
    doc=next
    return result
  }
  function findProject(d,p,id=p.projectId,trash=false){
    const project=d.projects.find(v=>v.id===id&&v.provider===p.provider)
    must(project&&(trash||!project.deleted),'项目不存在或已删除。')
    return project
  }
  function findChat(d,p,trash=false){
    const chat=d.chats.find(c=>c.id===p.chatId)
    must(chat&&(trash||!chat.deleted),'对话不存在或已删除。')
    findProject(d,p,chat.projectId,trash)
    must(!p.projectId||p.projectId===chat.projectId)
    return chat
  }
  function list(p,added){
    const d=read(),projects=d.projects.filter(t=>t.provider===p.provider).sort((a,b)=>b.updated-a.updated)
    const ids=new Set(projects.map(t=>t.id))
    const chats=d.chats.filter(t=>ids.has(t.projectId)).sort((a,b)=>b.updated-a.updated)
    const q=typeof p.query==='string'?p.query.trim().toLocaleLowerCase().slice(0,100):''
    const matches=t=>!q||t.title.toLocaleLowerCase().includes(q)||t.messages.some(m=>m.text.toLocaleLowerCase().includes(q))
    let connected=false
    const bKey=p.provider==='chatgpt'?'codex':p.provider
    try{connected=!!bridge()[bKey]}catch{}
    return {projects:projects.map(describe),chats:chats.map(t=>({...card(t),match:matches(t),busy:busy.has(t.id)})),rev:d.rev,connected,added}
  }
  const update=(p,fn)=>{
    must(p.rev===read().rev,'项目列表已更新，请刷新后重试。')
    return write(fn)
  }
  async function library(p,signal){
    requireProvider(p.provider)
    if(p.op==='list')return list(p)
    if(p.op==='open')return detail(findChat(read(),p))
    if(p.op==='ensure-project'){
      const name=short(p.name,48)
      const wk=validMemoryKey(p.workspaceKey)?p.workspaceKey:''
      const existing=read().projects.find(v=>v.provider===p.provider&&!v.deleted&&((wk&&v.workspaceKey===wk)||v.name.toLocaleLowerCase()===name.toLocaleLowerCase()))
      if(existing){
        if((wk&&!existing.workspaceKey)||existing.name!==name){
          write(d=>{
            const row=d.projects.find(v=>v.id===existing.id)
            if(row){
              if(wk&&!row.workspaceKey)row.workspaceKey=wk
              if(wk&&row.workspaceKey===wk&&row.name!==name&&!d.projects.some(o=>o!==row&&o.provider===p.provider&&!o.deleted&&o.name.toLocaleLowerCase()===name.toLocaleLowerCase()))row.name=name
              row.updated=now()
            }
          })
        }
        return {...list(p,existing.id),ensuredId:existing.id}
      }
      const created=projectRecord(p.provider,name,wk)
      write(d=>{
        const dup=d.projects.find(v=>v.provider===p.provider&&!v.deleted&&((wk&&v.workspaceKey===wk)||v.name.toLocaleLowerCase()===name.toLocaleLowerCase()))
        if(!dup)d.projects.push(created)
      })
      const target=read().projects.find(v=>v.provider===p.provider&&!v.deleted&&((wk&&v.workspaceKey===wk)||v.name.toLocaleLowerCase()===name.toLocaleLowerCase()))||created
      return {...list(p,target.id),ensuredId:target.id}
    }
    if(p.op==='create-project'){
      const name=short(p.name,48)
      const unique=v=>v.provider===p.provider&&!v.deleted&&v.name.toLocaleLowerCase()===name.toLocaleLowerCase()
      must(!read().projects.some(unique),'已有同名项目。')
      const key=p.provider+'/'+name.toLocaleLowerCase()
      must(!building.has(key),'正在创建同名项目。')
      must(p.rev===read().rev,'项目列表已更新，请刷新后重试。')
      building.add(key)
      try{
        const t=projectRecord(p.provider,name)
        if(p.dedicated===true){
          const info=await mentorStatus({provider:p.provider})
          const session=await getSession(p.provider,info.models[0]?.id)
          t.nativeId=await create(t,session,signal)
        }
        write(d=>{must(!d.projects.some(unique),'已有同名项目。');d.projects.push(t)})
        return list(p,t.id)
      }finally{building.delete(key)}
    }
    if(p.op==='create-chat'){
      const c=update(p,d=>{
        const project=findProject(d,p)
        const chat=chatRecord(project.id,checkScope(p.scope),p.title?short(p.title,76):'')
        project.updated=now();d.chats.push(chat)
        return chat
      })
      return {...list(p,c.id),chat:detail(c)}
    }
    must(['rename','delete','restore'].includes(p.op))
    must(p.kind==='project'&&!('chatId' in p)||p.kind==='chat'&&uuid(p.chatId),'请明确要操作的项目或对话。')
    const restoring=p.op==='restore'
    update(p,d=>{
      const project=findProject(d,p,p.projectId,restoring)
      const chat=p.chatId?findChat(d,p,restoring):null
      const t=chat||project
      must(restoring===!!t.deleted,'记录状态已经变化，请刷新后重试。')
      must(!chat||!project.deleted,'请先恢复所在项目。')
      must(!d.chats.some(c=>busy.has(c.id)&&(chat?chat.id===c.id:c.projectId===project.id)),'导师仍在回答，结束后再操作。')
      if(p.op==='delete'){
        must(p.confirm===true,'删除前请确认。')
        t.deleted=now()
      }else if(restoring){
        delete t.deleted
        if(!chat&&d.projects.some(v=>v!==t&&v.provider===t.provider&&!v.deleted&&v.name.toLowerCase()===t.name.toLowerCase()))t.name=t.name.slice(0,36)+' · '+t.id.slice(0,8)
      }else if(chat){
        chat.title=short(p.name,76);chat.auto=false
      }else{
        const name=short(p.name,48)
        must(!building.has(p.provider+'/'+name.toLocaleLowerCase()),'正在创建同名项目。')
        must(!d.projects.some(v=>v!==project&&v.provider===p.provider&&!v.deleted&&v.name.toLowerCase()===name.toLowerCase()),'已有同名项目。')
        project.name=name
      }
      t.updated=project.updated=now()
      if(chat)chat.version++
    })
    return list(p)
  }
  async function send(p,signal,emit=()=>{}){
    requireProvider(p.provider)
    const raw=p.text
    must(typeof raw==='string'&&raw.trim()&&raw.length<=3600,'请填写 1 到 3600 字的问题。')
    must(p.material===undefined||typeof p.material==='string'&&p.material.length<=6500,'请缩短所附材料。')
    const material=p.material?.trim()||'',text=raw.trim()
    const d=read(),chat=findChat(d,p),project=findProject(d,p,chat.projectId)
    must(chat.version===p.version,badVersion)
    must(!busy.has(chat.id),'正在回答这条对话，请勿重复发送。')
    must(typeof p.model==='string'&&typeof (p.effort??'')==='string')
    must(!signal?.aborted,'已停止。')
    const special=!!chat.scope?.startsWith('xray:')
    must(special===!!p.xray,'请从这篇论文的精读页预览并发送问题。')
    const paper=special?confirmPaper(p,chat):null
    const prompt=paper?.prompt||[material?'【本次材料】\n'+material:'','【我的问题】\n'+text].filter(Boolean).join('\n\n')
    const memKey=validMemoryKey(p.workspaceKey)?p.workspaceKey:(validMemoryKey(project.workspaceKey)?project.workspaceKey:'')
    // Check the saved topic too, including when the conversation is reopened elsewhere.
    const study=chat.scope?.startsWith('study:')||p.fromStudy===true
    const memory=!special&&!study&&memKey?readProjectMemory(memKey):''
    busy.add(chat.id)
    const title=chat.auto?Array.from(text.replace(/\s+/gu,' ')).slice(0,29).join(''):chat.title
    let started=false,lastWrite=0,previous=''
    try{
      const onStarted=nativeId=>{
        must(!started&&uuid(nativeId)&&(!chat.nativeId||nativeId===chat.nativeId),'无法确认原会话，已中止。')
        write(db=>{
          const row=findChat(db,p)
          must(row.version===p.version,badVersion)
          row.nativeId=nativeId
          row.title=title;row.auto=false;row.interrupted=true;row.version++;row.updated=now()
        })
        started=true
      }
      const result=await talk({project:{...project},chat:cardWithId(chat),model:p.model,effort:p.effort,prompt,memory,
        paperReading:special,title:special?'Nature Paper X-Ray · 论文精读':(study||project.name===deskName)?title:project.name+' · '+title},
        {signal,onStarted,onText:value=>{
          if(signal?.aborted||now()-lastWrite<(special?150:65))return
          // Long readings can span tens of thousands of characters. Re-sending
          // each full prefix would make the local stream grow quadratically.
          if(special&&value.startsWith(previous))emit({append:value.slice(previous.length)})
          else emit({text:value})
          previous=value;lastWrite=now()
        }})
      must(!signal?.aborted,'已停止。')
      must(started&&result.reply&&typeof result.reply==='string','本次回答不完整，请查看原会话。')
      const complete=write(db=>{
        const row=findChat(db,p)
        must(row.nativeId===result.nativeId&&row.version===p.version+1,badVersion)
        const at=now()
        row.messages.push({me:true,text,attached:paper?.meta?.chars||material.length,at,
          ...(paper?.meta?{xray:paper.meta}:{})},{me:false,text:result.reply,model:p.model,effort:p.effort,at})
        row.updated=findProject(db,p,row.projectId).updated=at
        row.model=p.model;row.effort=p.effort;row.version++
        delete row.interrupted
        return detail(row)
      })
      return complete
    }finally{busy.delete(chat.id)}
  }
  const cardWithId=c=>({...card(c),nativeId:c.nativeId})
  return {library,send}
}
export const mentorStore=createMentorStore()
