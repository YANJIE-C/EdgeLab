import {useEffect,useRef,useState} from 'react'
import {api,saveDownload} from '../../shared'
import {units} from '../../../content/scaffold.mjs'

function remember(key,value){
  try{
    if(value===null)localStorage.removeItem(key)
    else localStorage.setItem(key,JSON.stringify(value))
  }catch{/* Server saves remain authoritative when storage is disabled. */}
}
function read(key){
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}

export function useScaffold(space,project){
  const post=(op,data={},signal)=>api('scaffold',{op,...data,project},signal,op==='save')
  const prefix='edgelab:torch:v1:'+space+':'
  const [desk,setDesk]=useState(null),[index,setIndex]=useState(0),[busy,changeBusy]=useState('')
  const [error,warn]=useState(''),[conflict,block]=useState(null),[saving,status]=useState('已保存')
  const [result,show]=useState(null),[solution,explain]=useState(''),[report,reportSet]=useState(null)
  const latest=useRef(null),timer=useRef(),pending=useRef(new Set()),queue=useRef(Promise.resolve())
  const lock=useRef(false),blocked=useRef(null),request=useRef(null)
  const hold=r=>{blocked.current=r;block(r)}
  const update=record=>{
    const rows=latest.current.units.map(r=>r.id===record.id?record:r)
    latest.current={...latest.current,units:rows};setDesk(latest.current)
  }
  const get=id=>latest.current.units.find(r=>r.id===id)
  const flush=()=>{
    clearTimeout(timer.current)
    queue.current=queue.current.then(async()=>{
      if(blocked.current)return false
      try{
        for(const id of pending.current){
          while(pending.current.has(id)){
            const sent=get(id)
            const {record,conflict}=await post('save',{id,rev:sent.rev,code:sent.code,hint:sent.hint})
            if(conflict){hold(record);status('保存冲突');return false}
            if(sent!==get(id)){
              const row={...get(id),rev:record.rev}
              update(row)
              remember(prefix+id,row)
            }else{
              update(record)
              pending.current.delete(id)
              const cache=read(prefix+id)
              if(cache?.code===sent.code&&cache.hint===sent.hint)remember(prefix+id,null)
            }
          }
        }
        if(saving==='未保存')warn('')
        status('已保存')
        return true
      }catch(e){warn(e.message);status('未保存');return false}
    })
    return queue.current
  }
  useEffect(()=>{
    let mounted=true
    post('open').then(data=>{
      if(!mounted)return
      const recovery=[]
      data.units=data.units.map(record=>{
        const draft=read(prefix+record.id)
        if(!draft||typeof draft.code!=='string'||draft.code.length>4000||!Number.isInteger(draft.hint)||draft.hint<0||draft.hint>3)return record
        if(draft.code===record.code&&draft.hint<=record.hint){remember(prefix+record.id,null);return record}
        const copy={...record,hint:Math.max(record.hint,draft.hint),code:draft.code,passed:false,transfer:false}
        if(draft.rev!==record.rev)recovery.push(record)
        else pending.current.add(record.id)
        return copy
      })
      if(recovery.length){hold(recovery[0]);status('保存冲突')}
      latest.current=data
      setDesk(data)
      const last=data.units.findIndex(r=>r.id===(recovery[0]?.id||read(prefix+'last')))
      setIndex(last>=0?last:Math.max(0,data.units.findIndex(r=>!r.passed)))
      if(pending.current.size)flush()
      const old=read(prefix+'summary')
      if(validReport(old?.report)&&data.units.every(r=>r.passed&&old?.revs?.[r.id]===r.rev))reportSet(old.report)
    }).catch(e=>{if(mounted)warn(e.message)})
    const onExit=()=>{if(pending.current.size)flush()}
    window.addEventListener('pagehide',onExit)
    return ()=>{
      mounted=false
      clearTimeout(timer.current)
      window.removeEventListener('pagehide',onExit)
      request.current?.abort()
      onExit()
    }
  },[space])

  const unit=units[index],row=desk?.units[index]
  function edit(change){
    if(lock.current||blocked.current)return
    const old=get(unit.id)
    const next={...old,...change}
    if(old.code===next.code&&old.hint===next.hint)return
    if(next.code.length>4000){warn('这次输入超过 4000 字符，已保留原来的代码。长程序可在下载的工程里编辑。');return false}
    if(next.code!==old.code){
      next.passed=false;next.transfer=false;show(null);reportSet(null);remember(prefix+'summary',null)
    }
    pending.current.add(unit.id)
    remember(prefix+unit.id,next)
    update(next)
    warn('');status('保存中…')
    clearTimeout(timer.current)
    timer.current=setTimeout(flush,360)
  }
  function choose(i){
    if(lock.current||blocked.current||i===index)return
    if(pending.current.size)flush()
    setIndex(i);show(null);explain('');warn('');remember(prefix+'last',units[i].id)
  }
  function recover(){
    const backup={}
    for(const rec of latest.current.units){
      const draft=read(prefix+rec.id)
      if(draft?.code!==undefined)backup[rec.id]=draft.code
    }
    backup[blocked.current.id]=get(blocked.current.id).code
    saveDownload('edge-starter-drafts.json',JSON.stringify(backup,null,2),'application/json')
    for(const id of Object.keys(backup))remember(prefix+id,null)
    pending.current.clear()
    location.reload()
  }
  async function action(op,answer){
    if(lock.current||blocked.current)return
    lock.current=true;changeBusy(op);warn('')
    if(op==='check')show(null)
    const ctrl=new AbortController()
    request.current=ctrl
    try{
      if(!await flush())return
      const rec=get(unit.id)
      const revs=Object.fromEntries(latest.current.units.map(r=>[r.id,r.rev]))
      const reply=await post(op,{id:unit.id,rev:rec.rev,revs,answer},ctrl.signal)
      if(reply.conflict){hold(reply.record);status('保存冲突');return}
      if(op==='note'||op==='rewrite'||op==='port'){
        const change=op==='note'?{days:reply.days}:{[op]:reply[op]}
        latest.current={...latest.current,...change}
        setDesk(latest.current)
        return reply
      }
      if(reply.record)update(reply.record)
      if(op==='check')show(reply.result)
      if(op==='solution')explain(reply.code)
      if(op==='project'){
        if(!reply.ok)throw Error(reply.message)
        reportSet(reply.report)
        remember(prefix+'summary',{revs,report:reply.report})
      }
      if(op==='archive'||op==='sample'){
        if(!reply.ok||!reply.zip)throw Error(reply.message||'工程生成失败。')
        const binary=Uint8Array.from(atob(reply.zip),s=>s.charCodeAt(0))
        saveDownload(op==='archive'?'my-edge-starter.zip':'edge-starter-example.zip',binary,'application/zip')
      }
      return reply.ok
    }catch(e){warn(e.name==='AbortError'?'已停止，本次不计结果。':e.message)}
    finally{lock.current=false;request.current=null;changeBusy('')}
  }
  return {desk,unit,row,index,space,project,edit,choose,action,busy,solution,hideSolution:()=>explain(''),result,report,
    error,saving,flush,conflict,recover,cancel:()=>request.current?.abort()}
}
function validReport(data){
  return Array.isArray(data?.train_loss)&&data.train_loss.length===8&&data.train_loss.every(Number.isFinite)
    &&['pytorch','ort'].every(k=>Number.isFinite(data.timings?.[k]?.p50_ms)&&Number.isFinite(data.timings?.[k]?.p95_ms))
    &&(!data.probe||['prepared','fresh','reuse'].every(k=>Number.isFinite(data.probe.timings?.[k]?.p50_ms)&&Number.isFinite(data.probe.timings?.[k]?.p95_ms)))
    &&Number.isFinite(data.max_abs_error)&&data.validation?.both&&data.validation?.only_a&&data.validation?.only_b
}
