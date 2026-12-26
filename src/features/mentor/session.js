import {useEffect,useState,useSyncExternalStore} from 'react'
import {api,token} from '../../shared'

export const providers=['chatgpt','codex','gemini']
export const titles={chatgpt:'ChatGPT',codex:'Codex',gemini:'Gemini'}
export const effortNames={none:'关闭',minimal:'极低',low:'低',medium:'中',high:'高',xhigh:'超高',max:'最高',ultra:'极致',persistent:'持久'}
export const emptyIndex={projects:[],chats:[],rev:0}
export const promptWith=(text,material)=>[material?'【本次材料】\n'+material.trim():'','【我的问题】\n'+text.trim()].filter(Boolean).join('\n\n')
export const library=(provider,params={})=>api('mentor-library',{provider,op:'list',...params})
export const getPref=(key,fallback='')=>{try{return localStorage.getItem('edge:mentor:'+key)??fallback}catch{return fallback}}
export const setPref=(key,value)=>{try{localStorage.setItem('edge:mentor:'+key,value)}catch{/* Private browser. */}}
export function usePreference(key,fallback){
  const [value,set]=useState(()=>getPref(key,fallback))
  return [value,v=>{set(v);setPref(key,v)}]
}

const accounts={chatgpt:{},codex:{},gemini:{}},listeners=new Set()
const subscribe=f=>{listeners.add(f);return()=>listeners.delete(f)}
const notify=()=>listeners.forEach(f=>f())
const setAccount=(provider,patch)=>{accounts[provider]={...accounts[provider],...patch};notify()}
function changes(provider,data){
  if(!data.available)return ''
  const key='client-'+provider,stamp={app:data.app,cli:data.cli,models:data.models.map(m=>m.id).sort().join(',')}
  let last
  try{last=JSON.parse(getPref(key,'null'))}catch{}
  setPref(key,JSON.stringify(stamp))
  if(!last)return ''
  const items=[]
  if(stamp.app&&last.app&&stamp.app!==last.app)items.push('桌面版已更新到 '+stamp.app)
  if(stamp.cli&&last.cli&&stamp.cli!==last.cli)items.push('命令行已更新到 '+stamp.cli)
  if(last.models!==stamp.models)items.push('可选模型已更新')
  return items.join(' · ')
}
export async function sync(provider,refresh=false){
  const old=accounts[provider]
  if(old.loading||!refresh&&Date.now()-(old.checked||0)<120000)return
  setAccount(provider,{loading:true})
  try{
    const data=await api('mentor-status',{provider,refresh})
    setAccount(provider,{data,change:changes(provider,data)||old.change,loading:false,checked:Date.now()})
  }catch(e){
    setAccount(provider,{data:{...old.data,available:false,stale:!!old.data,message:e.message},loading:false,checked:Date.now()})
  }
}
export function useAccount(provider,visible){
  const state=useSyncExternalStore(subscribe,()=>accounts[provider])
  useEffect(()=>{
    if(!visible)return
    function reload(){
      if(document.hidden)return
      sync(provider)
      for(const other of providers)if(other!==provider)sync(other)
    }
    reload()
    const interval=setInterval(reload,60000)
    window.addEventListener('focus',reload)
    document.addEventListener('visibilitychange',reload)
    return ()=>{clearInterval(interval);window.removeEventListener('focus',reload);document.removeEventListener('visibilitychange',reload)}
  },[provider,visible])
  return state
}
export function formatWindow(minutes){
  if(minutes===10080)return '每周'
  if(!minutes)return '当前'
  if(minutes%1440===0)return minutes/1440+' 天'
  return minutes%60===0?minutes/60+' 小时':minutes+' 分钟'
}
export const resetDate=v=>v?new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(v):'时间未知'
export const percentText=v=>Number.isFinite(v)?v+'%':'未知'
export function draft(key,value){
  try{
    const name='edge:mentor:draft:'+key
    if(value===undefined)return sessionStorage.getItem(name)||''
    if(value)sessionStorage.setItem(name,value)
    else sessionStorage.removeItem(name)
  }catch{return ''}
}
export async function readReply(body,signal,onText){
  const r=await fetch('/api/mentor-send',{method:'POST',signal,headers:{'Content-Type':'application/json','X-EdgeLab':token},body:JSON.stringify(body)})
  if(!r.ok)throw Error((await r.json()).error||'未能连接本机服务。')
  if(!r.body)throw Error('浏览器不支持流式显示，请更新后重试。')
  const reader=r.body.getReader(),decoder=new TextDecoder()
  let tail='',reply=''
  for(;;){
    const {value,done}=await reader.read()
    tail+=decoder.decode(value,{stream:!done})
    const parts=tail.split('\n')
    tail=parts.pop()
    for(const line of parts){
      if(!line)continue
      const item=JSON.parse(line)
      if(item.error)throw Error(item.error)
      if(item.done)return item.done
      if(typeof item.text==='string')onText(reply=item.text)
      else if(typeof item.append==='string')onText(reply+=item.append)
    }
    if(done)break
  }
  throw Error('连接中断。请先查看当前对话，避免重复发送。')
}

// A reply belongs to a chat, not to the mounted panel. Navigating to a lesson or a paper keeps it alive.
const runs=new Map()
export const useRun=id=>useSyncExternalStore(subscribe,()=>runs.get(id))
export function stopRun(id){runs.get(id)?.controller?.abort()}
export function clearRun(id){
  if(!runs.get(id)?.busy){runs.delete(id);notify()}
}
export async function startRun(body,draftKeys){
  const {chatId:id,provider}=body
  if(runs.get(id)?.busy)return
  const controller=new AbortController()
  const assign=patch=>{runs.set(id,{...runs.get(id),...patch});notify()}
  assign({busy:true,question:body.text,text:'',controller,error:'',done:null})
  try{
    const answer=await readReply(body,controller.signal,text=>assign({text}))
    for(const key of draftKeys)draft(key,'')
    assign({busy:false,done:answer,controller:null})
  }catch(e){
    const error=controller.signal.aborted?'已停止。已发送的内容可能保留在客户端。':
      /[\u4e00-\u9fa5]/.test(e.message)?e.message:'连接中断，请先查看原对话再决定是否重发。'
    assign({busy:false,error,controller:null})
  }finally{sync(provider,true)}
}
