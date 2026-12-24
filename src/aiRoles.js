import {useEffect,useState} from 'react'

export const AI_ROLES_KEY='edge:ai-roles:v1'
export const AI_ROLES_EVENT='edgelab:ai-roles'

export const AI_ROLES=[
  {id:'mentor',label:'学习导师',desc:'实训台、源码精读、论文与面试日常答疑'},
  {id:'refactor',label:'方向与计划重构',desc:'新建工科方向、重构阶段计划与定制实训题'},
  {id:'report',label:'实验报告与可视化',desc:'解析实验运行日志、撰写报告与生成数据图表'}
]

const VALID_ROLES=new Set(AI_ROLES.map(r=>r.id))
const DEFAULT_ENTRY={provider:'codex',model:'',effort:''}

export const DEFAULT_AI_ROLES={
  mentor:{...DEFAULT_ENTRY},
  refactor:{...DEFAULT_ENTRY},
  report:{...DEFAULT_ENTRY}
}

function normalizeEntry(raw){
  const src=raw&&typeof raw==='object'?raw:{}
  return {
    provider:['chatgpt','codex','gemini'].includes(src.provider)?src.provider:'codex',
    model:typeof src.model==='string'?src.model.trim().slice(0,100):'',
    effort:typeof src.effort==='string'?src.effort.trim().slice(0,40):''
  }
}

export function loadAiRoles(){
  try{
    const raw=localStorage.getItem(AI_ROLES_KEY)
    if(!raw)return {...DEFAULT_AI_ROLES}
    const parsed=JSON.parse(raw)
    return {
      mentor:normalizeEntry(parsed?.mentor),
      refactor:normalizeEntry(parsed?.refactor),
      report:normalizeEntry(parsed?.report)
    }
  }catch{
    return {...DEFAULT_AI_ROLES}
  }
}

export function getRoleConfig(role='mentor'){
  const all=loadAiRoles()
  return all[VALID_ROLES.has(role)?role:'mentor']||{...DEFAULT_ENTRY}
}

export function saveAiRoles(next){
  const clean={
    mentor:normalizeEntry(next?.mentor),
    refactor:normalizeEntry(next?.refactor),
    report:normalizeEntry(next?.report)
  }
  try{localStorage.setItem(AI_ROLES_KEY,JSON.stringify(clean))}catch{/* ignore private storage */}
  window.dispatchEvent(new CustomEvent(AI_ROLES_EVENT,{detail:clean}))
  return clean
}

export function updateRoleConfig(role,patch){
  const key=VALID_ROLES.has(role)?role:'mentor'
  const current=loadAiRoles()
  const merged=normalizeEntry({...current[key],...patch})
  // Reset model/effort when switching provider unless explicitly provided in patch
  if(patch.provider&&patch.provider!==current[key].provider){
    if(patch.model===undefined)merged.model=''
    if(patch.effort===undefined)merged.effort=''
  }
  return saveAiRoles({...current,[key]:merged})
}

export function useAiRoles(){
  const [roles,setRoles]=useState(()=>loadAiRoles())
  useEffect(()=>{
    const onEv=e=>setRoles(e.detail||loadAiRoles())
    const onSt=e=>{if(e.key===AI_ROLES_KEY)setRoles(loadAiRoles())}
    window.addEventListener(AI_ROLES_EVENT,onEv)
    window.addEventListener('storage',onSt)
    return()=>{
      window.removeEventListener(AI_ROLES_EVENT,onEv)
      window.removeEventListener('storage',onSt)
    }
  },[])
  const setRole=(role,patch)=>setRoles(updateRoleConfig(role,patch))
  const resetRoles=()=>setRoles(saveAiRoles(DEFAULT_AI_ROLES))
  return {roles,setRole,resetRoles}
}

export function useRoleConfig(role='mentor'){
  const {roles,setRole}=useAiRoles()
  const key=VALID_ROLES.has(role)?role:'mentor'
  return [roles[key]||DEFAULT_ENTRY,patch=>setRole(key,patch)]
}
