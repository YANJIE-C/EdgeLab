import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {capture} from './child.mjs'
import {codex,home} from './paths.mjs'
import {withCodex,mentorEnv,mentorIssue} from './codex-pipe.mjs'

const providers=['codex','chatgpt','gemini']
export function requireProvider(name){
  if(!providers.includes(name))throw Error('请先选择 ChatGPT、Codex 或 Gemini。')
  return name
}
const cache=new Map(),inflight=new Map()
let codexRawTask=null,codexRawAt=0,codexRawData=null
const ttl=3*60*1000
const isFile=x=>x&&existsSync(x)
const tool=(exe,args,timeout=30000)=>capture(exe,args,'',{cwd:tmpdir(),env:mentorEnv(),timeout,limit:1200000})
const disabled=()=>process.env.EDGELAB_NO_MENTOR_SYNC==='1'
// The app bundle, its CLI and an already downloaded update can have three different versions.
// No network check or update is triggered by probing install metadata.
const versions=String.raw`
$ProgressPreference='SilentlyContinue'
$ErrorActionPreference='SilentlyContinue'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$c=Get-AppxPackage -Name OpenAI.Codex | Sort-Object Version -Descending | Select-Object -First 1
$a=Get-Item -LiteralPath (Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe')
$u=Get-Item -LiteralPath (Join-Path $env:LOCALAPPDATA 'antigravity-updater\pending\Antigravity-x64.exe')
$pending=''
if($u.VersionInfo.ProductName -eq 'Antigravity' -and $a -and ([version]$u.VersionInfo.FileVersion -gt [version]$a.VersionInfo.FileVersion)){$pending=$u.VersionInfo.ProductVersion}
[pscustomobject]@{
 codex=[string]$c.Version
 bundle=[string]$c.InstallLocation
 gemini=[string]$a.VersionInfo.ProductVersion
 pending=[string]$pending
}|ConvertTo-Json -Compress`
let osTask,checkedAt=0
function desktopInfo(){
  if(process.platform!=='win32')return {}
  if(osTask&&Date.now()-checkedAt<6000)return osTask
  checkedAt=Date.now()
  const exe=join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe')
  osTask=tool(exe,['-NoProfile','-NonInteractive','-Command',versions],14500)
    .then(r=>JSON.parse(r.output.trim())).catch(()=>({}))
  return osTask
}
const validId=t=>typeof t==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(t)
const cliVersion=text=>text?.match(/\b\d+\.\d+\.\d+(?:[.-][a-zA-Z0-9.]+)?/)?.[0]||''
const percent=n=>Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n*10)/10)):null
const utcMs=n=>Number.isFinite(n)&&n>0&&n<8640000000000000?n:null
export function codexQuota(q){
  const bucket=q?.rateLimitsByLimitId?.codex||q?.rateLimits
  return [bucket?.primary,bucket?.secondary].filter(x=>x&&(Number.isFinite(x.usedPercent)||x.windowDurationMins)).map(x=>({
    minutes:Number.isFinite(x.windowDurationMins)?x.windowDurationMins:null,
    left:Number.isFinite(x.usedPercent)?percent(100-x.usedPercent):null,
    reset:utcMs(x.resetsAt*1000)
  }))
}
export function geminiQuota(q){
  const groups=q?.command?.data?.groups
  if(!Array.isArray(groups))return []
  return groups.flatMap(g=>Array.isArray(g.buckets)?g.buckets:[])
    .filter(x=>x&&/^gemini[-_]/i.test(x.id)).map(x=>{
      const match=/^(\d+)([mhd])$/.exec(x.window)
      return {minutes:x.window==='weekly'?10080:match?Number(match[1])*({m:1,h:60,d:1440})[match[2]]:null,
        left:Number.isFinite(x.remaining_fraction)?percent(100*x.remaining_fraction):null,reset:utcMs(Date.parse(x.reset_time))}
    }).sort((a,b)=>a.minutes-b.minutes)
}
export function codexModels(list){
  return list.filter(x=>validId(x.model||x.id)&&!x.hidden).map(x=>{
    const id=x.model||x.id
    const efforts=(x.supportedReasoningEfforts||[]).map(t=>t.reasoningEffort).filter(validId)
    return {id,label:(x.displayName||id).slice(0,110),default:!!x.isDefault,efforts,effort:efforts.includes(x.defaultReasoningEffort)?x.defaultReasoningEffort:efforts[0]||''}
  })
}
export function chatModels(list){
  return codexModels(list).map(m=>({
    ...m,
    effort:m.efforts.includes('low')?'low':m.efforts.includes('minimal')?'minimal':m.efforts[0]||m.effort
  }))
}
export function geminiModels(lines){
  const found=new Map()
  for(const line of lines.split(/\r?\n/)){
    const [,id,label]=line.trim().match(/^(gemini-[^\s]+)\s+(.+)$/i)||[]
    if(!validId(id)||/orchestrator/i.test(id))continue
    found.set(id,{id,label:label.trim().slice(0,110),efforts:[],effort:'',default:!found.size})
  }
  return [...found.values()]
}
async function readCodexRaw(exe,force=false){
  if(!force&&codexRawData&&Date.now()-codexRawAt<15000)return codexRawData
  if(codexRawTask)return codexRawTask
  codexRawTask=withCodex(exe,async(send,init)=>{
    const auth=await send('account/read',{refreshToken:false})
    const logged=auth.account?.type==='chatgpt'
    const list=[]
    let cursor
    do{
      const page=await send('model/list',{limit:100,includeHidden:false,cursor})
      list.push(...page.data);cursor=page.nextCursor
    }while(cursor&&list.length<500)
    const quota=logged?codexQuota(await send('account/rateLimits/read').catch(()=>null)):[]
    const result={cli:cliVersion(init.userAgent),logged,list,quota}
    codexRawData=result;codexRawAt=Date.now()
    return result
  }).finally(()=>{codexRawTask=null})
  return codexRawTask
}
async function readCodex(exe,isChat=false,force=false){
  const raw=await readCodexRaw(exe,force)
  return {cli:raw.cli,logged:raw.logged,models:isChat?chatModels(raw.list):codexModels(raw.list),quota:raw.quota}
}
async function readGemini(exe){
  if(!exe)throw Error('未找到 agy。请在 EdgeLab 本地工具目录安装 Antigravity CLI。')
  const cli=cliVersion((await tool(exe,['--version'],6000)).output)
  const get=args=>tool(exe,['--no-server',...args],41000)
  const result=await get(['models'])
  if(result.code)throw Error(mentorIssue(result.err,'Gemini'))
  const models=geminiModels(result.output)
  const usage=await get(['usage','--json']).catch(()=>null)
  let data
  try{data=JSON.parse(usage?.output)}catch{}
  const quota=geminiQuota(data)
  const logged=!!(usage?.code===0&&data?.command?.data?.groups)||(await get(['login','--status']).catch(()=>null))?.code===0
  return {cli,logged,models,quota}
}
const unavailable=(provider,message)=>({provider,logged:false,available:false,models:[],quota:[],at:Date.now(),message})
async function inspect(provider,force=false){
  const old=cache.get(provider)
  const isOpenAi=provider==='codex'||provider==='chatgpt'
  const info=await desktopInfo()
  const bundled=info.bundle&&join(info.bundle,'app/resources/codex.exe')
  const exe=(isOpenAi?[process.env.EDGELAB_CODEX,bundled,codex]:
    [process.env.EDGELAB_AGY,join(home,'tools/agy/agy.exe')]).find(isFile)
  const app=info[isOpenAi?'codex':'gemini']||'',pending=provider==='gemini'?info.pending||'':''
  let state
  try{
    const details=await (isOpenAi?readCodex(exe,provider==='chatgpt',force):readGemini(exe))
    const {logged,models,quota}=details
    const available=logged&&!!models.length
    const message=!logged?(provider==='chatgpt'?'请先用 ChatGPT 账号登录本机桌面端。':provider==='codex'?'请使用 ChatGPT 账号登录 Codex。':'请先在本机 agy 中登录 Gemini。'):
      !models.length?'没有找到可用的聊天模型。':!quota.length?'暂时读不到额度，仍可选择模型。':''
    state={provider,...details,available,message,at:Date.now()}
  }catch(e){
    const label=provider==='chatgpt'?'ChatGPT':provider==='codex'?'Codex':'Gemini'
    const message=/[\u4e00-\u9fa5]/.test(e.message)?e.message:mentorIssue(e.message,label)
    state=unavailable(provider,message)
    if(old?.state.models.length)state={...old.state,stale:true,available:false,message,failedAt:Date.now()}
  }
  Object.assign(state,{app,pending})
  cache.set(provider,{exe,state,updated:Date.now()})
  return state
}
export function mentorStatus({provider,refresh=false}){
  requireProvider(provider)
  if(disabled())return unavailable(provider,'此环境已关闭账号连接，仍可预览和复制提问。')
  if(inflight.has(provider))return inflight.get(provider)
  const prev=cache.get(provider)
  if(prev&&!refresh&&Date.now()-prev.updated<(prev.state.available?ttl:25000))return prev.state
  const job=inspect(provider,refresh).finally(()=>inflight.delete(provider))
  inflight.set(provider,job)
  return job
}
export async function getSession(provider,model,effort){
  const status=await mentorStatus({provider})
  if(!status.available)throw Error(status.message||'当前导师不可用，请刷新后再试。')
  const selected=status.models.find(v=>v.id===model)
  if(!selected||effort&&!selected.efforts.includes(effort))throw Error('所选模型或推理强度不可用，请刷新后重新选择。')
  const exe=cache.get(provider)?.exe
  if(!isFile(exe))throw Error('本机工具可能刚刚更新，请刷新后再试。')
  return {exe,model:selected.id,effort:effort||selected.effort}
}
export function invalidateMentor(provider){
  const targets=(provider==='codex'||provider==='chatgpt')?['codex','chatgpt']:[provider]
  if(provider==='codex'||provider==='chatgpt')codexRawAt=0
  for(const key of targets){
    const value=cache.get(key)
    if(value)value.updated=0
  }
}
