import {useEffect,useRef,useState} from 'react'
import {api,useLatest} from './shared'

export function usePractice({onStats,tell,openModal,first,remember,journal,spaceId,defer=false}){
  const [doc,set]=useState(null),ref=useRef(null),[pending,setPending]=useState(false)
  const [running,setRunning]=useState(false),[status,setStatus]=useState('ready')
  const [conflict,setConflict]=useState(null),editor=useRef(null),[tab,setTab]=useState('tests')
  const [selection,setSelection]=useState(''),[expanded,setExpanded]=useState(false)
  const queue=useRef(Promise.resolve()),timer=useRef(null),conf=useRef(null)
  const failed=useRef(0)
  const draftKey=(id,review)=>'edge:draft:'+spaceId+':'+id+':'+(review?'review':'exercise')
  function keepDraft(d){
    try{
      const k=draftKey(d.id,d.review)
      if(d.dirty)sessionStorage.setItem(k,JSON.stringify({rev:d.rev,code:d.code}))
      else sessionStorage.removeItem(k)
    }catch{}
  }
  const opts=useLatest({onStats,tell,openModal,remember,journal})
  const stdin=journal.input
  function setStdin(s){journal.setInput(s);if(ref.current?.id==='playground')update({old:!!ref.current.result})}
  const update=patch=>{
    ref.current=patch?{...ref.current,...patch}:null
    set(ref.current)
  }
  const conflictWith=d=>{
    conf.current=d
    setConflict(d)
    setStatus('conflict')
    opts.current.openModal('conflict')
  }
  async function write(manual){
    const d=ref.current
    if(!d||conf.current)return false
    if(!d.dirty){if(manual)tell('代码已保存');return true}
    setStatus('saving')
    try {
      const fresh=await api('save',{id:d.id,review:d.review,code:d.code,rev:d.rev,manual})
      if(ref.current?.id!==d.id||ref.current.review!==d.review)return false
      if(fresh.conflict){conflictWith(fresh);return false}
      const dirty=ref.current.code!==fresh.code
      update({rev:fresh.rev,dirty})
      failed.current=0
      keepDraft(ref.current)
      setStatus(dirty?'editing':'saved')
      if(manual&&!dirty)tell('代码已保存')
      return dirty?write(false):true
    }catch(e){
      if(!failed.current||manual)tell(e.message,'warn')
      setStatus('error')
      if(++failed.current<=5&&ref.current?.code.length<=20000){
        clearTimeout(timer.current)
        timer.current=setTimeout(()=>flush(),1000*2**(failed.current-1))
      }
      return false
    }
  }
  const flush=(manual=false)=>{
    clearTimeout(timer.current)
    const run=queue.current.then(()=>write(manual))
    queue.current=run.catch(()=>false)
    return run
  }
  const applyDoc=(id,d)=>{
    clearTimeout(timer.current)
    failed.current=0
    update({id,code:d.code,rev:d.rev,dirty:false,review:d.review,reviewStarter:d.reviewStarter,result:d.result,old:!!d.result&&id==='playground'&&d.input!==opts.current.journal.input})
    if(d.progress)opts.current.onStats(d)
    setTab('tests')
    setStatus('saved')
    setSelection('')
    setExpanded(false)
    conf.current=null;setConflict(null)
  }
  const load=async(id,action='lesson',initial=false)=>{
    if(pending||running)return false
    setPending(true)
    try{
      if(ref.current&&!(await flush()))return false
      const d=await api(action,{id})
      // An edit can happen while a slow lesson request is still in flight.
      if(ref.current?.dirty&&!(await flush()))return false
      applyDoc(id,d)
      let draft
      try{draft=JSON.parse(sessionStorage.getItem(draftKey(id,d.review)))}catch{}
      if(typeof draft?.code==='string'&&typeof draft.rev==='string'&&draft.code!==d.code){
        update({code:draft.code,rev:draft.rev,dirty:true,old:!!d.result})
        if(draft.rev!==d.rev)conflictWith(d)
        else{
          tell('已恢复本页尚未保存的代码，正在重新写入。')
          setStatus('editing')
          timer.current=setTimeout(()=>flush(),300)
        }
      }else keepDraft(ref.current)
      if(!initial)opts.current.remember(id)
      return true
    }catch(e){tell(e.message,'warn');return false}
    finally{setPending(false)}
  }
  function edit(code){
    if(!ref.current)return
    if(!ref.current.dirty)opts.current.remember(ref.current.id)
    update({code,dirty:true,old:!!ref.current.result})
    failed.current=0
    keepDraft(ref.current)
    if(conf.current)return
    setStatus('editing')
    clearTimeout(timer.current)
    timer.current=setTimeout(()=>flush(),550)
  }
  async function replace(code){
    if(!ref.current||!(await flush()))return
    edit(code)
    if(await flush(true))openModal(null)
  }
  async function resolveConflict(useExternal){
    if(!conf.current)return
    const incoming=conf.current
    conf.current=null;setConflict(null);openModal(null)
    if(useExternal){
      try{
        const next=await api('lesson',{id:ref.current.id})
        keepDraft({...ref.current,dirty:false})
        applyDoc(ref.current.id,next)
      }catch(e){conflictWith(incoming);tell(e.message,'warn')}
    }else{
      update({rev:incoming.rev,dirty:true})
      keepDraft(ref.current)
      await flush(true)
    }
  }
  async function sync(){
    const d=ref.current
    if(!d||conf.current||document.hidden||pending||running)return
    try {
      const fresh=await api('lesson',{id:d.id})
      if(ref.current?.id!==d.id || ref.current.rev!==d.rev || conf.current)return
      if(fresh.rev===ref.current.rev&&fresh.review===d.review)return
      if(ref.current.dirty&&fresh.code!==ref.current.code){
        if(fresh.review===d.review)conflictWith(fresh)
        else tell('另一窗口切换了复习模式，请复制当前代码再刷新。','warn')
        return
      }
      if(fresh.review===d.review)keepDraft({...d,dirty:false})
      applyDoc(d.id,fresh)
      tell('已同步 VS Code 中的新版本')
    }catch{}
  }
  const watch=useLatest(sync),started=useRef(false)
  useEffect(()=>{
    // Opening a Python example must not create a C++ file or start polling it.
    if(defer||pending||ref.current||started.current)return
    started.current=true
    load(first,'lesson',true)
  },[defer,pending,first])
  useEffect(()=>{
    const focus=()=>watch.current()
    const retry=()=>{if(failed.current&&ref.current?.dirty&&!conf.current)flush()}
    window.addEventListener('online',retry)
    window.addEventListener('focus',retry)
    window.addEventListener('focus',focus)
    const check=setInterval(focus,5200)
    const leave=e=>{
      const d=ref.current
      if(!d?.dirty)return
      if(!conf.current)api('save',{id:d.id,review:d.review,code:d.code,rev:d.rev},undefined,true).catch(()=>{})
      e.preventDefault()
      e.returnValue=''
    }
    window.addEventListener('beforeunload',leave)
    return()=>{window.removeEventListener('online',retry);window.removeEventListener('focus',retry);window.removeEventListener('focus',focus);window.removeEventListener('beforeunload',leave);clearInterval(check);clearTimeout(timer.current)}
  },[])
  async function run(){
    if(running||pending||!ref.current)return
    opts.current.remember(ref.current.id)
    setRunning(true);setTab('tests')
    try{
      if(!(await flush()))return
      const d=ref.current
      const input=d.id==='playground'?opts.current.journal.input:''
      if(d.id==='playground'&&!(await opts.current.journal.flush()))return
      const data=await api('check',{id:d.id,review:d.review,rev:d.rev,stdin:input})
      if(data.progress)onStats(data)
      if(ref.current.id===d.id){
        const old=data.outdated||d.code!==ref.current.code||(d.id==='playground'&&input!==opts.current.journal.input)
        update({result:data.result,old})
        if(data.result.errorLine&&!old)goto(data.result.errorLine)
      }
    }catch(e){tell(e.message,'warn')}
    finally{setRunning(false)}
  }
  function goto(line,column=1,select=false){
    const e=editor.current
    if(!e)return
    e.focus()
    const n=line||Math.max(1,e.getValue().split('\n').findIndex(l=>l.includes('return '))+1)
    e.revealLineInCenterIfOutsideViewport(n)
    e.setPosition({lineNumber:n,column})
    if(select){
      const s=e.getModel().getLineContent(n)
      const a=s.indexOf('return '),b=s.indexOf(';',a)
      if(a>=0&&b>a+7)e.setSelection({startLineNumber:n,startColumn:a+8,endLineNumber:n,endColumn:b+1})
    }
  }
  async function hint(count){
    if(!doc)return
    setTab('hints')
    try{onStats(await api('hint',{id:doc.id,review:doc.review,count}))}
    catch(e){tell(e.message,'warn')}
  }
  const [opening,setOpening]=useState(false)
  async function vs(source=false,line=1){
    if(opening)return
    setOpening(true)
    try{
      if(!source&&!await flush())return
      tell('正在请求 VS Code 打开文件，更新期间可能需要半分钟。')
      const result=await api('vs',{id:ref.current?.id,source,line:source?line:editor.current?.getPosition()?.lineNumber||1})
      tell(result.note,result.pending?'warn':'ok')
    }catch(e){tell(e.message,'warn')}
    finally{setOpening(false)}
  }
  const expire=(id,review)=>{
    if(ref.current?.id===id&&ref.current.review===review)update({old:true,result:null})
  }
  return {expire,doc,status,pending,running,tab,setTab,load,edit,replace,flush,run,hint,vs,opening,goto,editor,selection,setSelection,conflict,resolveConflict,stdin,setStdin,expanded,setExpanded}
}
