import {useNavigation,useCatalog} from './contexts'
import {useEffect,useRef,useState} from 'react'
import {api,useLatest,useStored} from './shared'

export const files=(op,arg={},beacon=false)=>api('files',{...arg,op},undefined,beacon)
export const nameOf=path=>path?.split('/').at(-1)||''
export const parentOf=path=>path?.split('/').slice(0,-1).join('/')||''
export const inside=(path,root)=>path===root||path?.startsWith(root+'/')
export const isCpp=path=>/\.(c|cpp|cc|cxx)$/i.test(path||'')
export const language=path=>({py:'python',js:'javascript',ts:'typescript',json:'javascript',md:'markdown',yaml:'yaml',yml:'yaml',go:'go',rs:'rust',java:'java',txt:'plaintext',cmake:'plaintext'})[nameOf(path).split('.').at(-1).toLowerCase()]||'cpp'
export const cppTemplate='#include <iostream>\n\nint main() {\n    std::cout << "Hello, EdgeLab!" << std::endl;\n    return 0;\n}\n'
export function useFiles() {
  const {view,fileRequest,tell,setFileState,fileSync,modal:globalModal}=useNavigation()
  const {data}=useCatalog()
  const base='files:'+data.spaceId
  const [last,remember]=useStored(base+':last','')
  const [tabs,setTabs]=useStored(base+':tabs',[])
  const views=useRef(new Map())
  const [collapsed,fold]=useStored(base+':collapsed',[])
  const [db,setDB]=useState({rows:[],trash:[]}),[query,search]=useState(''),[matches,setMatches]=useState([])
  const [modal,dialog]=useState(null),[status,state]=useState('ready'),[active,setActive]=useState(null)
  const [running,runState]=useState(false),[loading,loadState]=useState(false),[result,render]=useState(null)
  const [stdin,setInput]=useState(''),[panel,side]=useState(false),[bottom,setBottom]=useState('output')
  const [folder,point]=useState(''),[caret,move]=useState({lineNumber:1,column:1})
  const [action,menu]=useState(''),[opening,launch]=useState(false)
  const version=useRef(0),current=useRef(null),timer=useRef(),pending=useRef(null),handle=useRef(null)
  const ready=useRef(false),requestNo=useRef(0),checking=useRef(false),refreshId=useRef(0)
  const live=useLatest({view,modal,query,running,globalModal,stdin,bottom,result})
  const draftKey=path=>base+':draft:'+path
  const commit=d=>{current.current=d;setActive(d)}
  const changeState=s=>{state(s);setFileState?.(s)}
  function backup(doc,clear=false) {
    try {
      if(clear)sessionStorage.removeItem(draftKey(doc.path))
      else sessionStorage.setItem(draftKey(doc.path),JSON.stringify({code:doc.code,rev:doc.rev}))
    }catch{}
  }
  async function refresh() {
    const k=++refreshId.current
    try{
      const v=await files('list')
      if(k===refreshId.current){
        setDB(v)
        if(!v.cut){
          const visible=new Set(v.rows.filter(r=>!r.folder).map(r=>r.path))
          setTabs(prev=>(Array.isArray(prev)?prev:[]).filter(path=>path===current.current?.path||visible.has(path)))
        }
      }
      return v
    }catch(e){tell(e.message,'warn');return null}
  }
  function newDoc(doc){
    clearTimeout(timer.current)
    const old=current.current,epoch=++version.current
    const sameFile=old&&doc?.path===old.path
    if(old&&!sameFile&&handle.current){
      const {stdin,bottom,result}=live.current
      views.current.set(old.path,{rev:old.rev,state:handle.current.saveViewState(),stdin,bottom,result})
      if(views.current.size>20)views.current.delete(views.current.keys().next().value)
    }
    commit(doc)
    remember(doc?.path||'')
    const saved=doc&&views.current.get(doc.path)
    render(!sameFile&&!doc?.dirty&&saved?.rev===doc?.rev?saved?.result||null:null)
    if(!sameFile){
      setInput(saved?.stdin||'');setBottom(saved?.bottom??'output')
      move({lineNumber:1,column:1})
    }
    if(doc) {
      setTabs(prev=>prev.includes(doc.path)?prev:[...prev,doc.path].slice(-12))
      if(!sameFile)requestAnimationFrame(()=>{
        if(epoch!==version.current||!handle.current)return
        if(saved?.state)handle.current.restoreViewState(saved.state)
        const pos=handle.current.getPosition()
        if(pos)move(pos)
      })
      point(parentOf(doc.path))
      fold(prev=>prev.filter(x=>!inside(doc.path,x)))
    }
    changeState(!doc?'ready':doc.conflict?'conflict':doc.dirty?'editing':'saved')
  }
  async function save(manual=false,beacon=false){
    clearTimeout(timer.current)
    while(pending.current)await pending.current
    const doc=current.current
    if(!doc)return true
    if(doc.conflict){
      if(manual)dialog({op:'conflict'})
      return false
    }
    if(!doc.dirty){
      if(manual)tell('当前文件已保存。')
      return true
    }
    changeState('saving')
    const writing=files('save',{path:doc.path,rev:doc.rev,code:doc.code},beacon&&doc.code.length<20000)
    const flight=writing.then(fresh=>{
      const now=current.current
      if(!now||now.path!==doc.path)return true
      if(fresh.conflict){
        commit({...now,conflict:fresh})
        changeState('conflict')
        if(live.current.view==='files'&&!live.current.modal)dialog({op:'conflict'})
        return false
      }
      const dirty=now.code!==doc.code
      const next={...fresh,code:now.code,dirty}
      commit(next)
      backup(next,!dirty)
      changeState(dirty?'editing':'saved')
      setDB(old=>({...old,rows:old.rows.map(r=>r.path===doc.path?{...r,rev:fresh.rev,modified:fresh.modified}:r)}))
      if(dirty)timer.current=setTimeout(save,850)
      else if(manual)tell('文件已保存。')
      return !dirty
    }).catch(e=>{
      changeState('error')
      tell(e.message+' 草稿仍在当前标签页，可另存副本。','warn')
      return false
    }).finally(()=>{if(pending.current===flight)pending.current=null})
    pending.current=flight
    return flight
  }
  function type(code) {
    const doc=current.current
    if(!doc||code===doc.code)return
    const next={...doc,code,dirty:true}
    commit(next);render(null)
    backup(next)
    clearTimeout(timer.current)
    changeState(next.conflict?'conflict':'editing')
    if(!next.conflict)timer.current=setTimeout(save,1000)
  }
  async function external(){
    const d=current.current
    if(!d||pending.current||d.dirty||d.conflict||checking.current||live.current.modal||live.current.view!=='files')return
    checking.current=true
    try{
      const fresh=await files('read',{path:d.path})
      if(current.current===d&&(d.rev!==fresh.rev||d.missing)){
        newDoc(fresh)
        tell('已同步磁盘上的最新代码。')
      }
    }catch{
      if(current.current===d&&!d.missing){
        commit({...d,missing:true})
        changeState('error')
        tell('原文件已移动或暂不可读，可另存当前内容。','warn')
      }
    }finally{checking.current=false}
  }
  async function open(path,line,skipSave=false){
    const token=++requestNo.current
    loadState(true)
    try{
      if(!skipSave&&!await save())return false
      if(token!==requestNo.current)return false
      if(!skipSave&&current.current?.path===path&&!line&&!current.current.missing){
        side(false);menu('');handle.current?.focus()
        return true
      }
      let doc=await files('read',{path})
      if(token!==requestNo.current)return false
      if(current.current?.dirty){
        if(!await save()||token!==requestNo.current)return false
        if(current.current.path===path)doc=current.current
      }
      let draft
      try{draft=JSON.parse(sessionStorage.getItem(draftKey(path)))}catch{}
      if(draft&&typeof draft.code==='string'&&draft.code!==doc.code){
        const conflict=draft.rev!==doc.rev?doc:null
        newDoc({...doc,code:draft.code,dirty:true,conflict})
        if(conflict)dialog({op:'conflict'})
        else {timer.current=setTimeout(save,2000);tell('已找回上次未保存的草稿。')}
      }else {backup(doc,true);newDoc(doc)}
      side(false);menu('')
      if(line)setTimeout(()=>{
        if(current.current?.path!==path||requestNo.current!==token)return
        handle.current?.setPosition({lineNumber:line,column:1})
        handle.current?.revealLineInCenter(line)
      },120)
      return true
    }catch(e){if(token===requestNo.current)tell(e.message,'warn');return false}
    finally{if(token===requestNo.current)loadState(false)}
  }
  async function closeTab(path){
    if(current.current?.path===path){
      const token=++requestNo.current
      loadState(false)
      if(current.current.conflict){dialog({op:'conflict'});return}
      if(!await save()||token!==requestNo.current)return
      const i=tabs.indexOf(path)
      const next=tabs[i+1]||tabs[i-1]
      if(next){
        if(!await open(next))return
      }else newDoc(null)
    }
    setTabs(prev=>prev.filter(t=>t!==path))
    views.current.delete(path)
  }
  async function check(){
    if(running||!current.current||!isCpp(current.current.path))return
    if(!await save())return
    const doc=current.current,seq=version.current
    runState(true);render(null);setBottom('output')
    try{
      const r=await files('run',{path:doc.path,rev:doc.rev,stdin})
      if(current.current===doc&&seq===version.current){render({...r.result,stdin});setBottom('output')}
    }catch(e){tell(e.message,'warn');await external()}
    finally{runState(false)}
  }
  async function openVS(){
    if(!await save()||!current.current)return
    launch(true)
    try{
      const r=await files('vs',{path:current.current.path,line:handle.current?.getPosition()?.lineNumber||1})
      tell(r.note,r.pending?'warn':'ok')
    }catch(e){tell(e.message,'warn')}
    finally{launch(false)}
  }
  const show=options=>{menu('');dialog(options)}
  const close=()=>dialog(null)
  const create=(isFolder,parent=folder,copy)=>show({op:'create',folder:isFolder,parent,name:copy?.name||'',...copy})
  async function perform(options) {
    const {op,entry}=options
    const doc=current.current
    const linked=entry&&doc&&inside(doc.path,entry.path)
    const path=doc?.path
    if(op==='version'){
      type(options.code);close();tell('已取回历史版本，可用 Ctrl+Z 撤销。');return
    }
    if(op==='disk'){
      const fresh=await files('read',{path})
      backup(doc,true);newDoc(fresh);close();return
    }
    if(op==='mine'){
      if(!doc.conflict)return
      commit({...doc,rev:doc.conflict.rev,dirty:true,conflict:null})
      close()
      await save(true)
      return
    }
    const rescue=options.rescue&&path===options.rescue
    if(!rescue&&!await save())throw Error('当前草稿还没有保存，请先处理冲突或另存副本。')
    const rev=entry&&!entry.folder&&linked?current.current.rev:entry?.rev
    let args={op,name:options.name,parent:options.parent}
    if(op==='create')args={...args,folder:options.folder,code:options.code}
    if(op==='move'||op==='trash')args={...args,path:entry.path,rev,confirmed:op==='trash'}
    if(op==='restore')args.id=entry.id
    const result=await files(op,args)
    if(op==='move'){
      const movePath=path=>inside(path,entry.path)?result.path+path.slice(entry.path.length):path
      setTabs(prev=>[...new Set(prev.map(movePath))])
      fold(prev=>[...new Set(prev.map(movePath))])
      for(const [k,s] of [...views.current]){
        const destination=movePath(k)
        if(destination!==k){views.current.delete(k);views.current.set(destination,s)}
      }
    }
    if(rescue){backup(doc,true);newDoc(null)}
    close();search('');menu('')
    const updated=await refresh()
    if(op==='trash'){
      if(linked)newDoc(null)
      const keep=t=>!inside(t,entry.path)
      setTabs(prev=>prev.filter(keep))
      fold(prev=>prev.filter(keep))
      for(const t of views.current.keys())if(!keep(t))views.current.delete(t)
      if(inside(folder,entry.path))point(parentOf(entry.path))
      tell('已移入代码库回收站，可随时恢复。');return
    }
    if(op==='move'&&linked){
      const next=result.path+path.slice(entry.path.length)
      await open(next,null,true)
    }else if(updated?.rows.find(r=>r.path===result.path)?.folder){
      point(result.path)
      fold(prev=>prev.filter(k=>!inside(result.path,k)))
    }else await open(result.path,null,true)
    if(op==='restore')tell('已恢复。')
    if(op==='create'&&options.from)tell('已保存练习副本，原练习不受影响。')
  }
  const actions=useLatest({save,open,show,refresh,external,check})
  useEffect(()=>{
    fileSync.current=(...args)=>actions.current.save(...args)
    const blur=()=>{if(!document.hidden)return;actions.current.save(false,true)}
    const pagehide=()=>{actions.current.save(false,true)}
    const unload=e=>{if(current.current?.dirty){e.preventDefault();e.returnValue=true}}
    const focus=()=>{if(live.current.view==='files'){actions.current.external();actions.current.refresh()}}
    const key=e=>{
      if(live.current.view!=='files'||live.current.modal||live.current.globalModal||e.target.closest?.('.monaco-editor'))return
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();actions.current.save(true)}
      if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();actions.current.check()}
      if(e.key==='Escape'){menu('');side(false)}
    }
    const timer1=setInterval(()=>{if(!document.hidden&&live.current.view==='files')actions.current.external()},3600)
    document.addEventListener('visibilitychange',blur);window.addEventListener('pagehide',pagehide)
    window.addEventListener('beforeunload',unload);window.addEventListener('focus',focus);window.addEventListener('keydown',key)
    return()=>{
      clearInterval(timer1);clearTimeout(timer.current);fileSync.current=null
      document.removeEventListener('visibilitychange',blur);window.removeEventListener('pagehide',pagehide)
      window.removeEventListener('beforeunload',unload);window.removeEventListener('focus',focus);window.removeEventListener('keydown',key)
    }
  },[])
  useEffect(()=>{
    if(view!=='files')return
    let mounted=true
    refresh().then(res=>{
      if(!mounted||!res)return
      if(!ready.current){
        ready.current=true
        if(!fileRequest&&last&&res.rows.some(r=>r.path===last&&!r.folder))open(last)
      }else external()
    })
    return()=>{mounted=false}
  },[view])
  useEffect(()=>{
    if(!fileRequest)return
    if(fileRequest.path)open(fileRequest.path,fileRequest.line)
    else if(fileRequest.code!==undefined)create(false,folder,fileRequest)
  },[fileRequest])
  useEffect(()=>{
    if(!query){setMatches([]);return}
    let valid=true
    const t=setTimeout(()=>files('list',{query}).then(res=>{if(valid)setMatches(res.rows)}).catch(e=>tell(e.message,'warn')),170)
    return()=>{valid=false;clearTimeout(t)}
  },[query,db])
  return {active,status,db,folder,point,collapsed,fold,action,menu,handle,search,query,matches,refresh,open,create,save,type,check,openVS,show,close,modal,perform,
    running,result,loading,opening,stdin,setInput,bottom,setBottom,panel,side,caret,move,tabs,closeTab}
}
