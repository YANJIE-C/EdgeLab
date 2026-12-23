import {useRef,useState,useEffect} from 'react'
import {api} from './shared'

// Keep pending writes in this tab across reloads. Serialize each logical field.
// The server compares note/input revisions to avoid overwriting another editor.
function reload(initial,key){
  let drafts={}
  try{drafts=JSON.parse(sessionStorage.getItem(key)||'{}')}catch{}
  const copy={settings:{...initial.settings},pages:{...initial.pages},notes:{...initial.notes},input:initial.input||'',tags:{...initial.tags},meta:{...initial.noteMeta}}
  for(const [k,d] of Object.entries(drafts)){
    if(!d?.body){delete drafts[k];continue}
    const b=d.body
    if(d.action==='note'){
      copy.notes[b.key]=b.value
      if(b.meta)copy.meta[b.key]=b.meta
    }else if(d.action==='settings')Object.assign(copy.settings,b)
    else if(d.action==='page')copy.pages[b.key]=b.page
    else if(d.action==='input')copy.input=b.value
    else if(d.action==='tag')copy.tags[b.key]=b.value
    else delete drafts[k]
  }
  return {copy,drafts}
}

export function useJournal(initial,tell){
  const storageKey='edge:unsaved:'+initial.spaceId
  const [start]=useState(()=>reload(initial,storageKey))
  const [data,setData]=useState(start.copy)
  const queue=useRef(start.drafts), timers=useRef({}),busy=useRef({}),errors=useRef({}), conflicts=useRef({})
  const versions=useRef({...initial.noteRevs,'@input':initial.inputRev})
  const [status,setStatus]=useState('saved'),[problem,showProblem]=useState(null)
  function remember(){
    try{
      if(Object.keys(queue.current).length)sessionStorage.setItem(storageKey,JSON.stringify(queue.current))
      else sessionStorage.removeItem(storageKey)
    }catch{}
  }
  function refresh(){
    const conflict=Object.values(conflicts.current)[0]
    showProblem(conflict||null)
    setStatus(conflict?'conflict':Object.keys(errors.current).length?'error':Object.keys(queue.current).length?'saving':'saved')
  }
  function pause(k,delay){
    clearTimeout(timers.current[k])
    timers.current[k]=setTimeout(()=>send(k),delay)
  }
  function send(k,leaving=false){
    clearTimeout(timers.current[k])
    if(conflicts.current[k])return Promise.resolve(false)
    if(busy.current[k])return busy.current[k]
    const ticket=queue.current[k]
    if(!ticket)return Promise.resolve(true)
    const {action,body}=ticket
    const job=api(action,body,undefined,leaving).then(res=>{
      delete errors.current[k]
      if(res.conflict){
        conflicts.current[k]={k,action,key:body.key,remote:res.value,rev:res.rev}
        tell('另一窗口也修改了内容。点顶部“版本冲突”核对两边。','warn')
        return false
      }
      if('rev' in res){
        versions.current[body.key||'@input']=res.rev
        if(queue.current[k])queue.current[k].body.base=res.rev
      }
      if(queue.current[k]===ticket)delete queue.current[k]
      return true
    }).catch(e=>{
      if(!errors.current[k])tell('内容尚未写入本机。恢复连接会重试，'+e.message,'warn')
      errors.current[k]=(errors.current[k]||0)+1
      if(!leaving&&errors.current[k]<=5)pause(k,Math.min(20000,1000*2**(errors.current[k]-1)))
      return false
    }).finally(()=>{
      delete busy.current[k]
      remember();refresh()
    }).then(ok=>ok&&queue.current[k]?send(k,leaving):ok)
    busy.current[k]=job
    return job
  }
  function later(key,action,body){
    const prior=queue.current[key]?.body
    if(action==='settings')body={...prior,...body}
    if(action==='note'||action==='input')body.base=prior?.base??versions.current[body.key||'@input']??null
    queue.current[key]={action,body}
    remember();refresh()
    if(!conflicts.current[key])pause(key,360)
  }
  const flush=async(leaving=false)=>(await Promise.all(Object.keys(queue.current).map(k=>send(k,leaving)))).every(Boolean)
  const changeSettings=delta=>{
    setData(d=>({...d,settings:{...d.settings,...delta}}))
    later('settings','settings',delta)
  }
  const saveNote=(key,value,meta)=>{
    const last=queue.current['n:'+key]?.body?.meta
    setData(d=>({...d,notes:{...d.notes,[key]:value},meta:{...d.meta,[key]:{...d.meta[key],...meta,at:Date.now()}}}))
    later('n:'+key,'note',{key,value,meta:meta||last})
  }
  const rememberPage=(key,page)=>{
    setData(d=>({...d,pages:{...d.pages,[key]:page}}))
    later('p:'+key,'page',{key,page})
  }
  const setInput=value=>{
    setData(d=>({...d,input:value}));later('stdin','input',{value})
  }
  const setTag=(key,value)=>{
    setData(d=>({...d,tags:{...d.tags,[key]:value}}))
    later('t:'+key,'tag',{key,value})
  }
  function resolve(choice){
    if(!problem)return
    const {k,key,remote,rev,action}=problem
    const old=queue.current[k].body
    delete conflicts.current[k]
    delete queue.current[k]
    versions.current[key||'@input']=rev
    if(choice==='local'){
      later(k,action,{...old,base:rev})
    }else if(choice==='merge'){
      saveNote(key,[remote,old.value].filter(Boolean).join('\n\n'),old.meta)
    }else{
      setData(d=>action==='note'?{...d,notes:{...d.notes,[key]:remote}}:{...d,input:remote})
    }
    remember();refresh()
  }
  useEffect(()=>{
    const finish=()=>flush(true)
    const online=()=>flush()
    const leave=e=>{
      if(Object.keys(errors.current).length||Object.keys(conflicts.current).length){e.preventDefault();e.returnValue=''}
    }
    if(Object.keys(queue.current).length){refresh();flush()}
    window.addEventListener('online',online)
    window.addEventListener('focus',online)
    window.addEventListener('pagehide',finish)
    window.addEventListener('beforeunload',leave)
    return()=>{
      for(const timer of Object.values(timers.current))clearTimeout(timer)
      window.removeEventListener('online',online)
      window.removeEventListener('focus',online)
      window.removeEventListener('pagehide',finish)
      window.removeEventListener('beforeunload',leave)
    }
  },[])
  return {...data,changeSettings,saveNote,setTag,rememberPage,setInput,flush,status,problem,resolve}
}
