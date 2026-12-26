import {useCallback,useEffect,useRef,useState} from 'react'
import {api} from '../../shared'
import {library,clearRun,getPref,setPref,startRun,stopRun,sync,titles,useAccount,useRun} from '../mentor/session'

// X-Ray uses the same streaming transport and private mentor library as chat.
// Only threads for the exact attachment, extraction and scope can be resumed.
export function usePaperMentor(provider,meta,active,preferred){
  const {scope}=meta
  const account=useAccount(provider,active)
  const [data,update]=useState({ready:false,rows:[],chat:null})
  const [error,fail]=useState('')
  const [pending,wait]=useState(false)
  const [choice,pick]=useState(()=>getPref('xray:model:'+provider)||getPref(provider+':model'))
  const [strength,reason]=useState(()=>getPref('xray:effort:'+provider))
  const {chat,rows,ready,connected}=data
  const run=useRun(chat?.id)
  const epoch=useRef(0),locked=useRef(false)
  const models=account.data?.models||[]
  const selected=choice?models.find(m=>m.id===choice):models.find(m=>m.default)||models[0]
  const model=selected?.id||choice||''
  const effort=selected?.efforts?.includes(strength)?strength:selected?.effort||''
  const invalid=!!models.length&&!selected
  const setModel=v=>{pick(v);setPref('xray:model:'+provider,v);setEffort('')}
  const setEffort=v=>{reason(v);setPref('xray:effort:'+provider,v)}
  const current=useRef(preferred||'')
  const reload=useCallback(async(id=current.current)=>{
    const key=++epoch.current
    try{
      const shelf=await library(provider)
      const usable=shelf.projects.filter(t=>!t.deleted)
      const rows=shelf.chats.filter(c=>!c.deleted&&c.scope===scope&&usable.some(v=>v.id===c.projectId))
      const target=rows.find(c=>c.id===id)||rows[0]
      const value=target?await library(provider,{op:'open',chatId:target.id,projectId:target.projectId}):null
      if(key!==epoch.current)return
      if(value&&value.scope!==scope)throw Error('精读记录与当前文档不匹配。')
      current.current=value?.id||''
      update({rows,chat:value,ready:true,connected:shelf.connected})
      fail(id&&!rows.some(c=>c.id===id)?'指定记录已删除或原文范围已变化。请核对当前的精读历史。':'')
    }catch(e){if(key===epoch.current)fail(e.message)}
  },[provider,scope])
  useEffect(()=>{
    reload()
    return ()=>{epoch.current++}
  },[reload])
  useEffect(()=>{
    if(!active||run?.busy||pending)return
    const refresh=()=>reload()
    window.addEventListener('focus',refresh)
    return ()=>window.removeEventListener('focus',refresh)
  },[active,reload,run?.busy,pending])
  useEffect(()=>{
    if(!chat||run?.busy)return
    if(run?.done?.id===chat.id){
      update(old=>({...old,chat:run.done}))
      clearRun(chat.id)
      reload(chat.id)
    }else if(run?.error)reload(chat.id)
  },[run,chat?.id,reload])

  const busy=!!run?.busy||pending
  const preview=async(mode,source,text)=>{
    const params={provider,model,effort,text:text.trim(),
      ...(mode==='read'?{xray:{mode,source}}:
        {chatId:chat.id,version:chat.version,xray:{mode,scope}})}
    const result=await api('paper-xray',{op:'preview',...params})
    if(result.scope!==scope)throw Error('材料已变更，请重新读取。')
    return {params,...result}
  }
  const send=async(prepared,title,draftKey)=>{
    if(locked.current||busy)return
    locked.current=true
    wait(true);fail('')
    epoch.current++
    try{
      const {params,ticket}=prepared
      if(params.provider!==provider||params.model!==model||params.effort!==effort||prepared.scope!==scope)
        throw Error('导师、模型或材料已变化，请重新预览。')
      let target=chat
      if(params.xray.mode==='read'){
        const list=await library(provider,{op:'ensure-project',name:'EdgeLab 论文精读'})
        const project=list.projects.find(row=>row.id===list.ensuredId&&!row.workspaceKey&&!row.dedicated)
        if(!project)throw Error('“EdgeLab 论文精读”已关联其他工作区。请先重命名该项目。')
        const result=await library(provider,{op:'create-chat',scope,projectId:project.id,
          title:('精读 · '+title.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ')).slice(0,70).trim(),rev:list.rev})
        target=result.chat
        current.current=target.id
        update(old=>({...old,chat:target,rows:[target,...old.rows]}))
      }else if(!target||params.chatId!==target.id||params.version!==target.version){
        throw Error('原精读对话已更新，请重新预览。')
      }
      if(target.scope!==scope)throw Error('论文范围已变化，请重新预览。')
      await startRun({...params,chatId:target.id,version:target.version,projectId:target.projectId,
        xray:{...params.xray,ticket,confirmed:true}},[draftKey])
    }catch(e){fail(e.message)}
    finally{wait(false);locked.current=false}
  }
  const warning=error||run?.error||(!account.data?.available&&account.data?.message)||
    (ready&&!connected?'请先在导师共读中关联本机项目。':'')||
    (invalid?'当前模型不可用，请重新选择。':'')
  return {provider,label:titles[provider],account,model,effort,invalid,setModel,setEffort,ready,chat,rows,
    busy,run,reload,preview,send,warning,loadFailed:!ready&&!!error,stop:()=>stopRun(chat?.id),
    refresh:()=>{if(run?.error)clearRun(chat?.id);reload();sync(provider,true)},
    canSend:!!(ready&&connected&&account.data?.available&&selected&&!busy)}
}
