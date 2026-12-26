import {useEffect,useState} from 'react'
import {trainingId,trainingSpec} from '../content/training-project.mjs'
import {BLUEPRINT_KEY,DOMAIN_TEMPLATES,makeDefaultBlueprint,normalizeExperiment,normalizeInterviewCard,normalizeSourceDoc} from './blueprintData'

export const PROJECTS_KEY='edge:projects:v2'
export const PROJECTS_EVENT='edgelab:projects'
export const SERVERS_KEY='edge:servers:v1'
export const SERVERS_EVENT='edgelab:servers'

const DEFAULT_RUNNER={
  mode:'local',
  localRoot:'',
  opsStationId:'',
  serverId:'',
  sshHost:'',
  sshUser:'',
  sshPort:'',
  remoteRoot:'~',
  relaxHostKey:false,
  runCmd:''
}
const DEFAULT_WORKSPACE={
  codeDir:'',
  envSpec:'',
  dataDir:'',
  reportDir:'reports'
}

function makeId(prefix='proj'){
  return prefix+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6)
}

export function isBuiltinProject(proj){
  if(!proj)return true
  if(proj.isDefault===false)return false
  return proj.templateId==='edge-ai'&&(proj.isDefault===true||/^端侧轻量化推理/.test(proj.name||''))
}

export function makeProject(templateId='edge-ai',overrides={}){
  const base=makeDefaultBlueprint(templateId)
  const tpl=DOMAIN_TEMPLATES.find(d=>d.id===templateId)||DOMAIN_TEMPLATES[0]
  return {
    ...base,
    id:makeId('proj'),
    isDefault:false,
    name:overrides.name??(base.name||tpl.short||'新工科项目'),
    createdAt:Date.now(),
    updatedAt:Date.now(),
    runner:{...DEFAULT_RUNNER,...(overrides.runner||{})},
    workspace:{...DEFAULT_WORKSPACE,...(overrides.workspace||{})},
    runs:[],
    expReports:[],
    paperAnchors:[],
    chart:null,
    reportMd:'',
    ...overrides
  }
}

// A blank project deliberately overrides the legacy "custom" template. That
// template is still useful for users who explicitly choose a generic example.
export function blankFields(name,focus=''){
  return {name:name.trim().slice(0,80),focus:focus.trim().slice(0,240),projectHome:true,
    field:'',stack:'',hardware:'',background:'',goal:'自主学习',plan:[],experiments:[],sources:[],interviews:[],lessonIds:[]}
}
export function prefersProject(){
  try{return JSON.parse(localStorage.getItem(PROJECTS_KEY))?.startMode==='project'}
  catch{return false}
}

function readSaved(){
  const raw=localStorage.getItem(PROJECTS_KEY)
  if(raw!==null){
    const parsed=JSON.parse(raw)
    if(!Array.isArray(parsed?.projects)||parsed.projects.some(p=>!p||typeof p.id!=='string'||!p.id.trim()))throw Error('Invalid project data')
    return parsed
  }
  const legacy=localStorage.getItem(BLUEPRINT_KEY)
  if(legacy!==null){
    const item=JSON.parse(legacy)
    const p=normalizeProject(item)
    if(p&&!item.id)p.id='legacy-project'
    if(!p)throw Error('Invalid legacy data')
    return {projects:[{...p,isDefault:p.templateId==='edge-ai'}],activeId:p.id}
  }
  // This is the first visit. Do not call loadProjectsState(), which supplies
  // an Edge AI example when no persisted workspace exists.
  return {projects:[],activeId:null}
}

// Apply a single change to the latest list to preserve edits in other tabs.
export function writeProjectTask(projectId,patch){
  let state
  try{state=readSaved()}catch{throw Error('无法读取项目，已保留本次输入。')}
  const project=state.projects.find(p=>p.id===projectId)
  if(!project||projectId!==state.activeId)throw Error('项目已切换，请先确认当前项目。')
  if(!Array.isArray(project.plan))throw Error('任务列表需要先在项目管理中核对。')
  if(patch.id){
    const item=project.plan.find(t=>t.id===patch.id)
    if(!item)throw Error('这项任务已被删除，请刷新项目。')
    item.done=Boolean(patch.done)
  }else{
    const title=String(patch.title||'').trim().slice(0,160)
    if(!title||project.plan.length>=40)throw Error('请输入任务标题，每个项目最多 40 项。')
    project.plan.push({id:makeId('task'),title,phase:'自定义',done:false,deliverable:''})
  }
  project.updatedAt=Date.now()
  try{localStorage.setItem(PROJECTS_KEY,JSON.stringify(state))}
  catch{throw Error('本机空间不足，任务尚未保存。')}
  window.dispatchEvent(new CustomEvent(PROJECTS_EVENT,{detail:loadProjectsState()}))
}

export function savedProjects(){
  try{
    const {projects,activeId}=readSaved()
    return projects.map(({id,name})=>({id,name,active:id===activeId}))
  }
  catch{return []}
}

export function chooseStart(mode,{name='',focus='',id}={}){
  if(!['blank','continue','study'].includes(mode))throw Error('请选择启动方式。')
  if(mode==='blank'&&!name.trim())throw Error('请填写一个项目名称。')
  try{
    const current=readSaved()
    if(mode==='blank'){
      const project=makeProject('custom',blankFields(name,focus))
      current.projects=[project,...current.projects]
      current.activeId=project.id
    }else if(mode==='continue'){
      if(!current.projects.some(p=>p.id===id))throw Error('Missing project')
      current.activeId=id
    }else if(!current.projects.length)return
    current.startMode=mode==='study'?'study':'project'
    localStorage.setItem(PROJECTS_KEY,JSON.stringify(current))
    window.dispatchEvent(new CustomEvent(PROJECTS_EVENT,{detail:loadProjectsState()}))
  }catch{
    throw Error('没有保存启动选择。请刷新核对已有项目和浏览器存储，原数据已保留。')
  }
}

function normalizeProject(raw){
  if(!raw||typeof raw!=='object')return null
  const base=makeDefaultBlueprint(raw.templateId||'edge-ai')
  const runnerSrc=raw.runner&&typeof raw.runner==='object'?raw.runner:{}
  const wsSrc=raw.workspace&&typeof raw.workspace==='object'?raw.workspace:{}
  const w=Number(raw.weeks),m=Number(raw.dailyMins)
  return {
    ...base,
    ...raw,
    id:typeof raw.id==='string'&&raw.id.trim()?raw.id.trim():makeId('proj'),
    goal:typeof raw.goal==='string'&&raw.goal.trim()?raw.goal.trim().slice(0,120):base.goal,
    weeks:Number.isFinite(w)&&w>=1&&w<=200?Math.round(w):base.weeks,
    dailyMins:Number.isFinite(m)&&m>=5&&m<=960?Math.round(m):base.dailyMins,
    plan:Array.isArray(raw.plan)?raw.plan.filter(x=>x&&typeof x.title==='string'&&x.title.trim()).slice(0,40):base.plan,
    experiments:Array.isArray(raw.experiments)?raw.experiments.map(normalizeExperiment).filter(Boolean).slice(0,24):base.experiments,
    sources:Array.isArray(raw.sources)?raw.sources.map(normalizeSourceDoc).filter(Boolean).slice(0,16):(base.sources||[]),
    interviews:Array.isArray(raw.interviews)?raw.interviews.map(normalizeInterviewCard).filter(Boolean).slice(0,30):(base.interviews||[]),
    lessonIds:Array.isArray(raw.lessonIds)?[...new Set(raw.lessonIds.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim().slice(0,48)))].slice(0,40):[],
    runner:{
      mode:runnerSrc.mode==='ssh'?'ssh':'local',
      localRoot:typeof runnerSrc.localRoot==='string'?runnerSrc.localRoot.slice(0,260):'',
      opsStationId:typeof runnerSrc.opsStationId==='string'?runnerSrc.opsStationId.slice(0,64):'',
      serverId:typeof runnerSrc.serverId==='string'?runnerSrc.serverId.slice(0,64):'',
      sshHost:typeof runnerSrc.sshHost==='string'?runnerSrc.sshHost.slice(0,120):'',
      sshUser:typeof runnerSrc.sshUser==='string'?runnerSrc.sshUser.slice(0,64):'',
      sshPort:runnerSrc.sshPort===''||runnerSrc.sshPort===null||runnerSrc.sshPort===undefined?'':(Number.isInteger(Number(runnerSrc.sshPort))&&Number(runnerSrc.sshPort)>=1&&Number(runnerSrc.sshPort)<=65535?Number(runnerSrc.sshPort):''),
      remoteRoot:typeof runnerSrc.remoteRoot==='string'&&runnerSrc.remoteRoot.trim()?runnerSrc.remoteRoot.slice(0,260):'~',
      relaxHostKey:Boolean(runnerSrc.relaxHostKey),
      runCmd:typeof runnerSrc.runCmd==='string'?runnerSrc.runCmd.slice(0,600):''
    },
    workspace:{
      codeDir:typeof wsSrc.codeDir==='string'?wsSrc.codeDir.slice(0,260):'',
      envSpec:typeof wsSrc.envSpec==='string'?wsSrc.envSpec.slice(0,240):'',
      dataDir:typeof wsSrc.dataDir==='string'?wsSrc.dataDir.slice(0,260):'',
      reportDir:typeof wsSrc.reportDir==='string'&&wsSrc.reportDir.trim()?wsSrc.reportDir.slice(0,260):'reports'
    },
    runs:Array.isArray(raw.runs)?raw.runs.slice(0,15):[],
    expReports:Array.isArray(raw.expReports)?raw.expReports.filter(r=>r&&typeof r.md==='string').slice(0,20):[],
    paperAnchors:Array.isArray(raw.paperAnchors)?raw.paperAnchors.filter(a=>a&&typeof a.filename==='string').slice(0,40):[],
    chart:raw.chart&&typeof raw.chart==='object'&&Array.isArray(raw.chart.labels)&&Array.isArray(raw.chart.series)?raw.chart:null,
    reportMd:typeof raw.reportMd==='string'?raw.reportMd.slice(0,48000):''
  }
}

export function loadProjectsState(){
  try{
    const raw=localStorage.getItem(PROJECTS_KEY)
    if(raw){
      const parsed=JSON.parse(raw)
      const list=Array.isArray(parsed?.projects)?parsed.projects.map(normalizeProject).filter(Boolean):[]
      if(list.length){
        const activeId=list.some(p=>p.id===parsed.activeId)?parsed.activeId:list[0].id
        return {projects:list,activeId,startMode:parsed.startMode==='project'?'project':'study'}
      }
    }
    // Migrate existing single blueprint seamlessly
    const legacy=localStorage.getItem(BLUEPRINT_KEY)
    if(legacy){
      const bp=normalizeProject(JSON.parse(legacy))
      if(bp)return {projects:[{...bp,isDefault:bp.templateId==='edge-ai'}],activeId:bp.id}
    }
  }catch{/* ignore malformed storage */}
  const first=makeProject('edge-ai',{isDefault:true})
  return {projects:[first],activeId:first.id}
}

// Register the course once, only when the workbench is used. Preserve the
// original project objects and selection, including fields added by other tools.
export function registerTrainingProject(activate=false,restore=false){
  try{
    const raw=localStorage.getItem(PROJECTS_KEY)
    const legacy=!raw&&localStorage.getItem(BLUEPRINT_KEY)
    if(legacy&&!normalizeProject(JSON.parse(legacy)))return false
    const source=raw?JSON.parse(raw):loadProjectsState()
    if(!Array.isArray(source?.projects)||source.projects.some(p=>!p||typeof p.id!=='string'))return false
    if(!activate&&!restore&&(source.startMode==='project'||source.projects.some(p=>p.projectHome)))return true
    const found=source.projects.some(p=>p.id===trainingId)
    if(source.trainingInstalled&&!found&&!restore)return true
    if(source.trainingInstalled&&found&&(!activate||source.activeId===trainingId))return true
    const projects=found?source.projects:[...source.projects,makeProject('custom',trainingSpec())]
    const payload={...source,projects,activeId:activate?trainingId:source.activeId,trainingInstalled:true}
    localStorage.setItem(PROJECTS_KEY,JSON.stringify(payload))
    window.dispatchEvent(new CustomEvent(PROJECTS_EVENT,{detail:loadProjectsState()}))
    return true
  }catch{return false}
}

// Write only the chosen task onto the latest project list. Never restore
// a task deleted in another window while the notebook was being saved.
export function markTrainingTask(id,done){
  const state=JSON.parse(localStorage.getItem(PROJECTS_KEY)||'null')
  const project=state?.projects?.find(p=>p.id===trainingId)
  const task=project?.plan?.find(d=>d.id===id)
  if(!task)throw Error('这条任务已移除。笔记已另存到练习档案。')
  if(Boolean(task.done)!==done){
    task.done=done
    project.updatedAt=Date.now()
    localStorage.setItem(PROJECTS_KEY,JSON.stringify(state))
    window.dispatchEvent(new CustomEvent(PROJECTS_EVENT,{detail:loadProjectsState()}))
  }
  return project.plan
}

export function saveProjectsState(state){
  const list=state.projects.map(normalizeProject).filter(Boolean)
  const safeList=list.length?list:[makeProject('edge-ai')]
  const activeId=safeList.some(p=>p.id===state.activeId)?state.activeId:safeList[0].id
  const payload={projects:safeList,activeId}
  try{
    const prior=JSON.parse(localStorage.getItem(PROJECTS_KEY)||'null')
    if(prior?.startMode)payload.startMode=prior.startMode
    if(prior?.trainingInstalled||list.some(p=>p.id===trainingId))payload.trainingInstalled=true
    localStorage.setItem(PROJECTS_KEY,JSON.stringify(payload))
  }catch{/* An in-memory workspace remains usable when storage is unavailable. */}
  window.dispatchEvent(new CustomEvent(PROJECTS_EVENT,{detail:payload}))
  return payload
}

export function useProjects(){
  const [state,setState]=useState(()=>loadProjectsState())
  useEffect(()=>{
    const onEv=e=>setState(e.detail||loadProjectsState())
    const onSt=e=>{if(e.key===PROJECTS_KEY)setState(loadProjectsState())}
    window.addEventListener(PROJECTS_EVENT,onEv)
    window.addEventListener('storage',onSt)
    return()=>{
      window.removeEventListener(PROJECTS_EVENT,onEv)
      window.removeEventListener('storage',onSt)
    }
  },[])

  const active=state.projects.find(p=>p.id===state.activeId)||state.projects[0]
  const commit=next=>setState(saveProjectsState(next))

  const selectProject=id=>{
    if(location.hash.startsWith('#learn/')&&id!==state.activeId)history.replaceState(null,'','#learn')
    if(state.projects.some(p=>p.id===id))commit({...state,activeId:id})
  }
  const createProject=(templateId='edge-ai',customName='',extra={})=>{
    const tpl=DOMAIN_TEMPLATES.find(d=>d.id===templateId)
    const name=(customName||extra?.name||'').trim()||(tpl?.name||'新工科方向项目')
    const proj=makeProject(templateId,{...extra,isDefault:false,name})
    commit({projects:[proj,...state.projects],activeId:proj.id})
    return proj
  }
  const updateProject=(id,patch)=>{
    const projects=state.projects.map(p=>p.id===id?{...p,...patch,updatedAt:Date.now()}:p)
    commit({...state,projects})
  }
  const updateActive=patch=>updateProject(active.id,patch)
  const deleteProject=id=>{
    const rest=state.projects.filter(p=>p.id!==id)
    if(!rest.length){
      const fresh=prefersProject()?makeProject('custom',blankFields('我的项目')):makeProject('edge-ai',{isDefault:true})
      commit({projects:[fresh],activeId:fresh.id})
      return
    }
    commit({projects:rest,activeId:state.activeId===id?rest[0].id:state.activeId})
  }
  const recordRun=(run,autoChart=null)=>{
    const runs=[{...run,id:makeId('run')},...(active.runs||[])].slice(0,15)
    updateActive({runs,...(autoChart?{chart:autoChart}:{})})
  }

  return {
    projects:state.projects,
    startMode:state.startMode,
    active,
    activeId:active.id,
    selectProject,
    createProject,
    updateProject,
    updateActive,
    deleteProject,
    recordRun
  }
}

export function loadServers(){
  try{
    const raw=localStorage.getItem(SERVERS_KEY)
    const list=raw?JSON.parse(raw):[]
    if(!Array.isArray(list))return []
    return list.filter(s=>s&&typeof s.host==='string'&&s.host.trim()).map(s=>({
      id:typeof s.id==='string'&&s.id?s.id:makeId('srv'),
      name:String(s.name||s.host).trim().slice(0,60),
      host:String(s.host).trim().slice(0,120),
      port:s.port===''||s.port===null||s.port===undefined?'':(Number.isInteger(Number(s.port))&&Number(s.port)>=1&&Number(s.port)<=65535?Number(s.port):''),
      user:String(s.user||'').trim().slice(0,64),
      remoteRoot:String(s.remoteRoot||'~').trim().slice(0,260)||'~',
      authType:s.authType==='password'?'password':'key',
      relaxHostKey:Boolean(s.relaxHostKey)
    })).slice(0,40)
  }catch{return []}
}

export function saveServers(list){
  const clean=list.map(s=>({
    id:s.id||makeId('srv'),
    name:String(s.name||s.host).trim().slice(0,60),
    host:String(s.host||'').trim().slice(0,120),
    port:s.port===''||s.port===null||s.port===undefined?'':(Number.isInteger(Number(s.port))&&Number(s.port)>=1&&Number(s.port)<=65535?Number(s.port):''),
    user:String(s.user||'').trim().slice(0,64),
    remoteRoot:String(s.remoteRoot||'~').trim().slice(0,260)||'~',
    authType:s.authType==='password'?'password':'key',
    relaxHostKey:Boolean(s.relaxHostKey)
  })).filter(s=>s.host)
  try{localStorage.setItem(SERVERS_KEY,JSON.stringify(clean))}catch{/* ignore */}
  window.dispatchEvent(new CustomEvent(SERVERS_EVENT,{detail:clean}))
  return clean
}

export function useServers(){
  const [servers,setServers]=useState(()=>loadServers())
  useEffect(()=>{
    const onEv=e=>setServers(Array.isArray(e.detail)?e.detail:loadServers())
    const onSt=e=>{if(e.key===SERVERS_KEY)setServers(loadServers())}
    window.addEventListener(SERVERS_EVENT,onEv)
    window.addEventListener('storage',onSt)
    return()=>{
      window.removeEventListener(SERVERS_EVENT,onEv)
      window.removeEventListener('storage',onSt)
    }
  },[])
  const upsertServer=item=>{
    const id=item.id||makeId('srv')
    const entry={...item,id}
    const exists=servers.some(s=>s.id===id)
    const next=exists?servers.map(s=>s.id===id?entry:s):[entry,...servers]
    setServers(saveServers(next))
    return entry
  }
  const removeServer=id=>setServers(saveServers(servers.filter(s=>s.id!==id)))
  return {servers,upsertServer,removeServer}
}

export function normalizeChartSpec(raw){
  if(!raw||typeof raw!=='object')return null
  const labels=Array.isArray(raw.labels)?raw.labels.map(x=>String(x)).slice(0,40):[]
  const rawSeries=Array.isArray(raw.series)?raw.series:[]
  const series=rawSeries.map((s,i)=>({
    name:String(s?.name||'指标 '+(i+1)).slice(0,40),
    values:Array.isArray(s?.values)?s.values.map(v=>Number(v)):[]
  })).filter(s=>s.values.length&&s.values.every(Number.isFinite)).slice(0,6)
  if(!labels.length||!series.length)return null
  const len=Math.min(labels.length,...series.map(s=>s.values.length))
  if(len<1)return null
  return {
    title:String(raw.title||'实验数据可视化').slice(0,80),
    kind:raw.kind==='line'?'line':'bar',
    unit:String(raw.unit||'').slice(0,24),
    xLabel:String(raw.xLabel||'').slice(0,40),
    labels:labels.slice(0,len),
    series:series.map(s=>({...s,values:s.values.slice(0,len)}))
  }
}

export function parseChartFromText(text){
  const src=String(text||'').trim()
  if(!src)return null

  // 1. Prefer fenced ```edgelab-chart or ```json blocks
  const fences=[...src.matchAll(/```(?:edgelab-chart|json)\s*([\s\S]*?)```/gi)]
  for(const m of fences){
    try{
      const spec=normalizeChartSpec(JSON.parse(m[1].trim()))
      if(spec)return spec
    }catch{/* continue */}
  }

  // 2. Direct JSON object
  if(src.startsWith('{')){
    try{
      const spec=normalizeChartSpec(JSON.parse(src))
      if(spec)return spec
    }catch{/* continue */}
  }

  // 3. Markdown table (| Method | NSE | RMSE |)
  const mdLines=src.split(/\r?\n/).map(s=>s.trim())
  for(let idx=0;idx<mdLines.length-2;idx++){
    if(!mdLines[idx].includes('|')||!/^\|?\s*:?-{2,}:?\s*\|/.test(mdLines[idx+1]))continue
    const splitRow=line=>line.replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim())
    const header=splitRow(mdLines[idx])
    if(header.length<2)continue
    const body=[]
    for(let j=idx+2;j<mdLines.length&&mdLines[j].includes('|');j++){
      const cells=splitRow(mdLines[j])
      if(cells.length>=2)body.push(cells)
    }
    if(body.length>=2){
      const numericCols=[]
      for(let c=1;c<header.length;c++){
        const vals=body.map(r=>{
          const m=String(r[c]||'').replace(/,/g,'').match(/-?\d+(?:\.\d+)?/)
          return m?Number(m[0]):NaN
        })
        if(vals.every(Number.isFinite))numericCols.push({name:header[c].replace(/\*\*/g,'')||'指标 '+c,values:vals})
      }
      if(numericCols.length){
        return normalizeChartSpec({
          title:'实验报告指标对比',
          kind:body.length>5?'line':'bar',
          xLabel:header[0].replace(/\*\*/g,''),
          labels:body.map(r=>r[0].replace(/\*\*/g,'')),
          series:numericCols
        })
      }
    }
  }

  // 4. CSV / TSV table (first column labels, numeric columns series)
  const lines=src.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  if(lines.length>=2){
    const sep=lines[0].includes('\t')?'\t':lines[0].includes(',')?',':null
    if(sep){
      const rows=lines.map(l=>l.split(sep).map(c=>c.trim().replace(/^"|"$/g,'')))
      const cols=rows[0].length
      if(cols>=2&&rows.slice(1).every(r=>r.length>=2)){
        const numericCols=[]
        for(let c=1;c<cols;c++){
          const vals=rows.slice(1).map(r=>Number(r[c]))
          if(vals.length>=2&&vals.every(Number.isFinite))numericCols.push({name:rows[0][c]||'Col '+c,values:vals})
        }
        if(numericCols.length){
          return normalizeChartSpec({
            title:'CSV 实验指标对比',
            kind:rows.length>5?'line':'bar',
            xLabel:rows[0][0],
            labels:rows.slice(1).map(r=>r[0]),
            series:numericCols
          })
        }
      }
    }
  }

  // 4. Key-value metrics from terminal logs (e.g. "P50: 12.4 ms" or "macro_f1 = 81.48")
  const kvLabels=[],kvVals=[]
  const seen=new Set()
  for(const line of lines){
    const m=line.match(/^([A-Za-z\u4e00-\u9fa5][A-Za-z0-9_\u4e00-\u9fa5 /()-]{0,28})\s*[:=]\s*(-?\d+(?:\.\d+)?)\s*([%a-zA-Zμ/]*)$/)
    if(!m)continue
    const key=m[1].trim(),val=Number(m[2])
    if(!Number.isFinite(val)||seen.has(key))continue
    seen.add(key)
    kvLabels.push(m[3]?key+' ('+m[3]+')':key)
    kvVals.push(val)
    if(kvLabels.length>=12)break
  }
  if(kvLabels.length>=2){
    return normalizeChartSpec({
      title:'运行日志提取指标',
      kind:'bar',
      labels:kvLabels,
      series:[{name:'实测值',values:kvVals}]
    })
  }
  return null
}

export function buildProjectMemoryMarkdown(proj){
  if(!proj)return ''
  const ws=proj.workspace||{}
  const rn=proj.runner||{}
  const lines=[
    `# 项目记忆：${proj.name||'当前研究项目'}`,
    '',
    '## 1. 研究目标与方向',
    `- **研究领域**：${proj.field||'未设定'}`,
    `- **核心聚焦**：${proj.focus||'未设定'}`,
    `- **目标导向**：${proj.goal||'科研与工程实践'}（${proj.weeks||8} 周，每日 ${proj.dailyMins||90} 分钟）`,
    `- **技术栈与库**：${proj.stack||'待补充'}`,
    `- **算力与硬件**：${proj.hardware||'本机 / 远程 GPU'}`,
    '',
    '## 2. 实验环境与目录约定',
    `- **运行位置**：${rn.mode==='ssh'?'远程 SSH '+(rn.sshHost||'未指定')+' ('+(rn.remoteRoot||'~')+')':'本机 ('+(rn.localRoot||'默认目录')+')'}`,
    `- **代码目录 (codeDir)**：${ws.codeDir||rn.localRoot||rn.remoteRoot||'当前工作目录'}`,
    `- **运行环境 (envSpec)**：${ws.envSpec||'默认系统/当前激活环境'}`,
    `- **数据目录 (dataDir)**：${ws.dataDir||'./data'}`,
    `- **报告目录 (reportDir)**：${ws.reportDir||'reports'}`
  ]
  if((proj.sources||[]).length){
    lines.push('','## 3. 项目核心源码全局架构')
    for(const doc of proj.sources.slice(0,12)){
      const secs=(doc.sections||[]).map(s=>`${s.title}(L${s.a}-${s.b})`).join(' → ')
      lines.push(`- **${doc.filename}**（${doc.title}）：${doc.summary||''}${secs?' ｜ 模块流程：'+secs:''}`)
    }
  }
  if((proj.experiments||[]).length){
    lines.push('','## 4. 实验设计与消融清单')
    for(const e of proj.experiments.slice(0,10)){
      lines.push(`- [${e.status==='done'?'x':' '}] **${e.name}**${e.metrics?'（指标：'+e.metrics+'）':''}${e.cmd?' · 命令：`'+e.cmd+'`':''}`)
    }
  }
  if(proj.chart?.labels?.length){
    const s0=proj.chart.series?.[0]
    lines.push('','## 5. 最新可视化结论',`- 图表「${proj.chart.title}」：${proj.chart.labels.map((lb,idx)=>`${lb}=${s0?.values?.[idx]??'—'}${proj.chart.unit||''}`).join('，')}`)
  }
  if(proj.reportMd){
    lines.push('','## 6. 最近实验报告摘要',proj.reportMd.slice(0,700).trim())
  }
  if((proj.paperAnchors||[]).length){
    lines.push('','## 7. 论文公式 ↔ 源码双向锚点')
    for(const a of proj.paperAnchors.slice(0,10)){
      lines.push(`- 《${a.paperTitle||'论文'}》第 ${a.page} 页 ↔ \`${a.filename}:L${a.startLine}-${a.endLine}\`：${a.note||a.quote?.slice(0,90)||''}`)
    }
  }
  return lines.join('\n')
}

export function parseExperimentKit(text){
  const src=String(text||'').trim()
  if(!src)return null
  const fences=[...src.matchAll(/```(?:edgelab-exp-kit|edgelab-experiment|json)\s*([\s\S]*?)```/gi)]
  for(const m of fences){
    try{
      const obj=JSON.parse(m[1].trim())
      if(!obj||typeof obj!=='object')continue
      const files=Array.isArray(obj.files)?obj.files.filter(f=>f&&typeof f.path==='string'&&f.path.trim()&&typeof f.content==='string').map(f=>({
        path:f.path.trim().replace(/^[/\\]+/,'').slice(0,180),
        desc:String(f.desc||f.summary||'').slice(0,140),
        content:f.content
      })).slice(0,12):[]
      const experiments=Array.isArray(obj.experiments)?obj.experiments.filter(e=>e&&typeof e.name==='string'&&e.name.trim()).slice(0,12):[]
      const setupCmd=typeof obj.setupCmd==='string'?obj.setupCmd.trim().slice(0,500):''
      const runCmd=typeof obj.runCmd==='string'?obj.runCmd.trim().slice(0,500):''
      const idea=typeof obj.idea==='string'?obj.idea.trim().slice(0,2000):''
      if(files.length||setupCmd||runCmd||experiments.length){
        return {idea,setupCmd,runCmd,files,experiments}
      }
    }catch{/* continue */}
  }
  return null
}

export function buildExperimentDesignPrompt(proj,ws,connRoot,openFile){
  const codeDir=ws?.codeDir||connRoot||'.'
  const envSpec=ws?.envSpec||'当前默认 Python/CUDA 环境'
  const dataDir=ws?.dataDir||'./data'
  const reportDir=ws?.reportDir||'reports'
  return `请作为资深科研实验架构师，结合项目记忆与我的当前实验环境，为「${proj.name}」设计一轮可落地复现的实验方案、核心代码脚本与运行命令。

我的环境落位约定：
- 代码写入目录：\`${codeDir}\`
- 运行环境：\`${envSpec}\`
- 数据存放目录：\`${dataDir}\`
- 实验报告与指标输出目录：\`${reportDir}\`${openFile?`\n- 当前打开参考文件：\`${openFile}\``:''}

请先用简短要点说明实验假设、对照/消融设计和评价指标，然后在末尾**必须**输出一个可直接自动写入环境的 \`\`\`edgelab-exp-kit JSON 代码块（代码中使用上述数据目录和报告目录，并在 stdout 打印清晰的可解析指标行如 \`MetricName: 0.85\` 或输出 CSV）：
\`\`\`edgelab-exp-kit
{
  "idea": "一句话概括本轮实验核心假设与验证目标",
  "setupCmd": "可选环境依赖安装命令（如无需安装留空字符串）",
  "runCmd": "一键运行实验并输出指标的终端命令",
  "files": [
    {
      "path": "run_exp.py",
      "desc": "主实验与消融评测脚本（自动保存指标到 reports/）",
      "content": "# 完整可直接运行的代码\\n"
    }
  ],
  "experiments": [
    {
      "name": "Baseline vs Ours 消融对比",
      "hypothesis": "核心改进预期带来的收益",
      "metrics": "核心指标（如 NSE / RMSE / P50_ms）",
      "cmd": "python run_exp.py --mode ablation"
    }
  ]
}
\`\`\``
}

export function buildExperimentReportPrompt(proj,selectedRun,kind='report'){
  const runSummary=selectedRun
    ?`最近运行命令：\`${selectedRun.cmd}\`（${selectedRun.mode==='ssh'?'远程 SSH '+selectedRun.target:'本机'}，退出码 ${selectedRun.code}，耗时 ${selectedRun.durationMs} ms）`
    :'尚未记录运行日志，请结合项目研究方向与已有指标给出模板。'
  if(kind==='chart'){
    return `请分析我附上的「${proj.name}」实验数据与运行日志，提炼出最核心的可对比指标，严格输出：
1. 一个合法的 \`\`\`edgelab-chart JSON 代码块（仅使用实测日志中真实出现的数字，严禁捏造数据）：
\`\`\`edgelab-chart
{
  "title": "图表标题",
  "kind": "bar",
  "unit": "单位（如 ms / % / MiB）",
  "xLabel": "横轴说明",
  "labels": ["配置A", "配置B"],
  "series": [{"name": "指标1", "values": [10.2, 6.4]}]
}
\`\`\`
2. 用 3–5 句话解释这张图表揭示的工程结论、瓶颈位置与下一步验证建议。`
  }
  return `请作为资深工科实验分析师，结合我附上的「${proj.name}」研究方向与本次实验日志（${runSummary}），生成一份结构化的 Markdown 实验报告：
1. **实验目的与环境配置**（明确标注本机/远程服务器、执行命令与已知条件，未提供的条件标明待补全，严禁编造数据）；
2. **核心指标结果与对照分析**（用 Markdown 表格整理日志中的真实数值；如果适合画图，同时附上一个 \`\`\`edgelab-chart JSON 代码块以便我在实验台一键可视化）；
3. **异常现象与根因诊断**（如有报错、性能抖动或非零退出码，给出最可能原因和定位命令）；
4. **下一轮可执行的消融/优化动作**（给出 2–3 条带 \`- [ ]\` 的具体任务与命令建议）。`
}
