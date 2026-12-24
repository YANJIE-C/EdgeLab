import {useEffect,useState} from 'react'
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
    runs:[],
    chart:null,
    reportMd:'',
    ...overrides
  }
}

function normalizeProject(raw){
  if(!raw||typeof raw!=='object')return null
  const base=makeDefaultBlueprint(raw.templateId||'edge-ai')
  const runnerSrc=raw.runner&&typeof raw.runner==='object'?raw.runner:{}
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
    runs:Array.isArray(raw.runs)?raw.runs.slice(0,15):[],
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
        return {projects:list,activeId}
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

export function saveProjectsState(state){
  const list=state.projects.map(normalizeProject).filter(Boolean)
  const safeList=list.length?list:[makeProject('edge-ai')]
  const activeId=safeList.some(p=>p.id===state.activeId)?state.activeId:safeList[0].id
  const payload={projects:safeList,activeId}
  try{localStorage.setItem(PROJECTS_KEY,JSON.stringify(payload))}catch{/* ignore */}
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
      const fresh=makeProject('edge-ai',{isDefault:true})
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

  // 3. CSV / TSV table (first column labels, numeric columns series)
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
