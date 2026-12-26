import {useEffect,useRef,useState} from 'react'
import {clearRun,emptyIndex,getPref,library,setPref,useRun} from './session'

export function useLibrary({provider,scope,visible,space,workspaceKey='',workspaceName='',autoBind=false}){
  const key='last:'+space+':'+provider+':'+(workspaceKey?workspaceKey+':':'')+scope
  const [index,replace]=useState(emptyIndex),[projectId,pick]=useState(''),[chat,read]=useState(null)
  const [ready,init]=useState(false),[changing,lock]=useState(false),[error,fail]=useState('')
  const [query,search]=useState(''),[shelf,toggle]=useState(false)
  const epoch=useRef(0),mutating=useRef(false),term=useRef('')
  const run=useRun(chat?.id)
  const project=index.projects.find(t=>t.id===projectId&&!t.deleted)
  const remember=(pid,id)=>setPref(key,JSON.stringify([pid,id||'']))
  function show(flag){toggle(flag);fail('');if(!flag)search('')}
  async function select(pid,id,close=true){
    const ticket=++epoch.current
    try{
      fail('')
      const value=id?await library(provider,{op:'open',projectId:pid,chatId:id}):null
      if(ticket!==epoch.current)return
      pick(pid);read(value);remember(pid,id)
      if(close)show(false)
    }catch(e){if(ticket===epoch.current)fail(e.message)}
  }
  async function reload(){
    if(mutating.current)return
    const ticket=++epoch.current
    try{
      let data=await library(provider,{query:term.current})
      if(ticket!==epoch.current)return
      let boundId=''
      if(autoBind&&workspaceKey&&workspaceName){
        const matched=data.projects.find(t=>!t.deleted&&(t.workspaceKey===workspaceKey||t.name.toLowerCase()===workspaceName.trim().toLowerCase()))
        if(matched){
          boundId=matched.id
        }else{
          const ensured=await library(provider,{op:'ensure-project',name:workspaceName.trim().slice(0,48),workspaceKey,query:term.current})
          if(ticket!==epoch.current)return
          data=ensured
          boundId=ensured.ensuredId||''
        }
      }
      const all=data.projects.filter(t=>!t.deleted)
      const rows=data.chats.filter(t=>!t.deleted&&all.some(p=>p.id===t.projectId))
      let saved
      try{saved=JSON.parse(getPref(key,'null'))}catch{}
      const last=ready?[projectId,chat?.id]:saved
      // The most recently edited project can be an unrelated research workspace.
      // Only reuse a different destination after the learner chose it for this topic.
      const fallback=scope.startsWith('study:')?all.find(g=>!g.workspaceKey&&!g.dedicated):all[0]
      const targetPid=boundId||(all.find(g=>g.id===last?.[0])?.id)||fallback?.id||''
      const selected=rows.find(c=>c.id===last?.[1]&&c.projectId===targetPid)||
        rows.find(c=>c.projectId===targetPid&&c.scope===scope)||
        (!boundId&&rows.find(c=>c.id===last?.[1]&&c.projectId===last?.[0]))||
        (!last&&!boundId&&rows.find(c=>c.scope===scope))
      const pid=boundId||selected?.projectId||targetPid
      const value=selected?await library(provider,{op:'open',projectId:pid,chatId:selected.id}):null
      if(ticket!==epoch.current)return
      replace(data);pick(pid);read(value);init(true);fail('')
    }catch(e){if(ticket===epoch.current)fail(e.message)}
  }
  useEffect(()=>{if(visible)reload()},[visible,workspaceKey,autoBind])
  useEffect(()=>{
    if(!visible)return
    const refresh=()=>{if(!run?.busy)reload()}
    window.addEventListener('focus',refresh)
    return ()=>window.removeEventListener('focus',refresh)
  })
  useEffect(()=>{
    term.current=query
    if(!ready)return
    let stale=false
    const timer=setTimeout(()=>library(provider,{query}).then(data=>{
      if(!stale&&!mutating.current)replace(old=>old.rev>data.rev?old:data)
    }).catch(e=>{if(!stale)fail(e.message)}),140)
    return ()=>{stale=true;clearTimeout(timer)}
  },[query])
  useEffect(()=>{
    if(!run||run.busy)return
    if(run.done&&run.done.id===chat?.id){
      read(run.done);clearRun(chat.id)
    }
    reload()
  },[run?.busy,chat?.id])
  async function change(params){
    if(mutating.current)return
    mutating.current=true;lock(true);fail('');epoch.current++
    try{
      const data=await library(provider,{...params,query:term.current,rev:index.rev})
      replace(data)
      if(params.op==='create-chat'){
        pick(params.projectId);read(data.chat);remember(params.projectId,data.chat.id);show(false)
        return data.chat
      }
      if(params.op==='create-project'){
        pick(data.added);read(null);remember(data.added);search('');show(false)
      }else if(params.op==='delete'&&params.projectId===projectId&&(!params.chatId||params.chatId===chat?.id)){
        const pid=data.projects.find(p=>p.id===projectId&&!p.deleted)?.id||data.projects.find(p=>!p.deleted)?.id||''
        pick(pid);read(null);remember(pid)
      }else if(params.op==='rename'&&params.chatId&&chat?.id===params.chatId){
        read(c=>({...c,...data.chats.find(t=>t.id===c.id)}))
      }else if(params.op==='restore'&&!projectId){pick(params.projectId);remember(params.projectId)}
      return true
    }catch(e){
      fail(e.message)
      if(/刷新/.test(e.message)){
        const data=await library(provider,{query:term.current}).catch(()=>null)
        if(data)replace(data)
      }
      return false
    }finally{mutating.current=false;lock(false)}
  }
  const newChat=(pid=projectId)=>change({op:'create-chat',scope,projectId:pid})
  return {index,project,projectId,chat,run,ready,changing,error,fail,query,search,shelf,show,select,change,newChat,reload}
}
