// Generic local Desktop Ops workstation suite bridge.
// Discovers a user's locally installed Workstation Ops tool (via .local/desktop-ops.json,
// EDGELAB_DESKTOP_OPS env var, or Windows Desktop .lnk shortcut pointing to a directory with
// config.json + scripts/WorkstationProfile.ps1) without hardcoding any private paths,
// credentials, or server addresses in source code.
import {execFile,spawn} from 'node:child_process'
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {childEnv,home as localDir} from './paths.mjs'

const CONFIG_STORE=join(localDir,'desktop-ops.json')
const CACHE_TTL=60_000
const PROFILE_TTL=45_000

let discoveryCache=null
let profileCache=new Map()

function disabled(){
  return process.env.EDGELAB_TEAM_PREVIEW==='1'||process.env.EDGELAB_NO_RUNNER==='1'
}

function winPs(){
  return join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe')
}

function runWinPs(script,timeout=12000){
  return new Promise((ok,fail)=>{
    if(process.platform!=='win32')return ok('')
    const full="$ProgressPreference='SilentlyContinue'\n[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)\n"+script
    const encoded=Buffer.from(full,'utf16le').toString('base64')
    execFile(winPs(),['-NoProfile','-ExecutionPolicy','Bypass','-EncodedCommand',encoded],{
      windowsHide:true,timeout,maxBuffer:2*1024*1024,env:childEnv()
    },(err,stdout,stderr)=>{
      if(err)return fail(Error((stderr||stdout||err.message||'PowerShell 执行失败').trim()))
      ok((stdout||'').replace(/^\uFEFF/,''))
    })
  })
}

function isValidOpsRoot(dir){
  if(!dir||typeof dir!=='string')return false
  const full=resolve(dir)
  return existsSync(join(full,'config.json'))&&existsSync(join(full,'scripts','WorkstationProfile.ps1'))
}

function readStoredConfig(){
  try{
    if(!existsSync(CONFIG_STORE))return {}
    return JSON.parse(readFileSync(CONFIG_STORE,'utf8'))||{}
  }catch{return {}}
}

function saveStoredConfig(patch){
  mkdirSync(localDir,{recursive:true})
  const next={...readStoredConfig(),...patch}
  writeFileSync(CONFIG_STORE,JSON.stringify(next,null,2)+'\n','utf8')
  discoveryCache=null
  profileCache.clear()
  return next
}

function findLauncherScript(root){
  try{
    const files=readdirSync(root).filter(f=>f.toLowerCase().endsWith('.ps1'))
    return files.length?join(root,files[0]):''
  }catch{return ''}
}

async function resolveShortcutToOpsRoot(lnkPath){
  if(process.platform!=='win32'||!existsSync(lnkPath))return ''
  const escaped=lnkPath.replaceAll("'","''")
  try{
    const out=await runWinPs(`
$ws = New-Object -ComObject WScript.Shell
$s = $ws.CreateShortcut('${escaped}')
[pscustomobject]@{ Target=$s.TargetPath; Args=$s.Arguments; WorkDir=$s.WorkingDirectory } | ConvertTo-Json -Compress
`,5000)
    const info=JSON.parse(out.trim()||'{}')
    const candidates=[]
    if(info.WorkDir)candidates.push(info.WorkDir)
    const m=String(info.Args||'').match(/-File\s+(?:"([^"]+)"|'([^']+)'|(\S+))/i)
    const fileArg=m&&(m[1]||m[2]||m[3])
    if(fileArg)candidates.push(dirname(fileArg))
    if(info.Target&&info.Target.toLowerCase().endsWith('.ps1'))candidates.push(dirname(info.Target))
    for(const c of candidates){
      if(isValidOpsRoot(c))return resolve(c)
    }
  }catch{/* ignore unreadable shortcut */}
  return ''
}

async function discoverOpsRoot(){
  if(disabled())return ''
  if(process.env.EDGELAB_DESKTOP_OPS&&isValidOpsRoot(process.env.EDGELAB_DESKTOP_OPS)){
    return resolve(process.env.EDGELAB_DESKTOP_OPS)
  }
  const stored=readStoredConfig()
  if(stored.disabled)return ''
  if(stored.root&&isValidOpsRoot(stored.root))return resolve(stored.root)
  if(process.platform!=='win32')return ''

  // Scan user Desktop .lnk shortcuts generically (no hardcoded personal names)
  const desktopDirs=[
    join(homedir(),'Desktop'),
    join(homedir(),'OneDrive','Desktop')
  ].filter(d=>existsSync(d))
  const lnks=[]
  for(const d of desktopDirs){
    try{
      for(const f of readdirSync(d)){
        if(f.toLowerCase().endsWith('.lnk'))lnks.push(join(d,f))
      }
    }catch{/* ignore */}
  }
  if(!lnks.length)return ''

  // Resolve all Desktop shortcuts in a single fast PowerShell invocation
  const listB64=Buffer.from(JSON.stringify(lnks),'utf8').toString('base64')
  try{
    const out=await runWinPs(`
$json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${listB64}'))
$paths = ConvertFrom-Json $json
$ws = New-Object -ComObject WScript.Shell
$found = @()
foreach ($p in @($paths)) {
  try {
    $s = $ws.CreateShortcut([string]$p)
    $found += [pscustomobject]@{ Link=[string]$p; Target=[string]$s.TargetPath; Args=[string]$s.Arguments; WorkDir=[string]$s.WorkingDirectory }
  } catch {}
}
ConvertTo-Json -InputObject @($found) -Compress
`,12000)
    const raw=JSON.parse(out.trim()||'[]')
    const items=Array.isArray(raw)?raw:[raw]
    for(const info of items){
      const candidates=[]
      if(info?.WorkDir)candidates.push(info.WorkDir)
      const m=String(info?.Args||'').match(/-File\s+(?:"([^"]+)"|'([^']+)'|(\S+))/i)
      const fileArg=m&&(m[1]||m[2]||m[3])
      if(fileArg)candidates.push(dirname(fileArg))
      for(const c of candidates){
        if(isValidOpsRoot(c))return resolve(c)
      }
    }
  }catch{/* ignore */}
  return ''
}

function parseStations(root){
  const cfgPath=join(root,'config.json')
  const cfg=JSON.parse(readFileSync(cfgPath,'utf8').replace(/^\uFEFF/,''))
  const rawList=Array.isArray(cfg.Workstations)?cfg.Workstations:[]
  const stations=[]

  const primaryWs=rawList.find(w=>!w.MonitorType||w.Id==='fzu-gpu')
  if(primaryWs||cfg.HostName){
    const projectDir=cfg.ProjectDirectory||cfg.WorkDirectory||primaryWs?.WorkDirectory||'~'
    const workDir=cfg.WorkDirectory||projectDir
    const gpu=String(cfg.CudaVisibleDevices??primaryWs?.CudaVisibleDevices??'')
    stations.push({
      id:String(primaryWs?.Id||'primary'),
      name:primaryWs?.Name||'主工作站',
      alias:cfg.Alias||primaryWs?.Alias||cfg.HostName,
      host:cfg.HostName||primaryWs?.HostName||'',
      user:cfg.User||primaryWs?.User||'',
      port:Number(cfg.Port||primaryWs?.Port||22),
      projectDir,
      workDir,
      gpu,
      gpuDesc:primaryWs?.GpuDescription||(gpu?`物理 GPU ${gpu}`:''),
      configured:true,
      primary:true,
      hasKnownHosts:false,
      hasServiceWeb:existsSync(join(root,'scripts','Open-ServiceWeb.ps1'))
    })
  }

  for(const w of rawList){
    if(!w||!w.Id||w.Id===primaryWs?.Id)continue
    if(w.MonitorType!=='linux-gpu')continue
    const configured=w.ConnectionConfigured!==false
    if(!configured)continue
    stations.push({
      id:String(w.Id),
      name:String(w.Name||w.Id),
      alias:String(w.Alias||w.HostName||''),
      host:String(w.HostName||''),
      user:String(w.User||''),
      port:Number(w.Port||22),
      projectDir:String(w.WorkDirectory||'~'),
      workDir:String(w.WorkDirectory||'~'),
      gpu:String(w.CudaVisibleDevices??''),
      gpuDesc:String(w.GpuDescription||''),
      configured:true,
      primary:false,
      hasKnownHosts:Boolean(w.KnownHostsFile),
      hasServiceWeb:false
    })
  }

  return {
    available:true,
    name:String(cfg.DisplayName||'桌面运维'),
    root,
    monitorPort:Number(cfg.MonitorPort)||18765,
    launcherScript:findLauncherScript(root),
    hasSshScript:existsSync(join(root,'scripts','Open-Ssh.ps1')),
    hasVscodeScript:existsSync(join(root,'scripts','Open-VSCode.ps1')),
    hasMonitorScript:existsSync(join(root,'scripts','Monitor-Gpu.ps1')),
    hasRemoteWsScript:existsSync(join(root,'scripts','Open-RemoteWorkspace.ps1')),
    hasServiceWebScript:existsSync(join(root,'scripts','Open-ServiceWeb.ps1')),
    stations
  }
}

export async function getDesktopOps(force=false){
  if(disabled())return {available:false,stations:[]}
  if(!force&&discoveryCache&&Date.now()-discoveryCache.at<CACHE_TTL){
    return discoveryCache.data
  }
  const root=await discoverOpsRoot()
  if(!root){
    const empty={available:false,stations:[]}
    discoveryCache={at:Date.now(),data:empty}
    return empty
  }
  try{
    const data=parseStations(root)
    discoveryCache={at:Date.now(),data}
    return data
  }catch{
    const empty={available:false,stations:[]}
    discoveryCache={at:Date.now(),data:empty}
    return empty
  }
}

// Resolve full sanctioned SSH launch profile for a Desktop Ops workstation via its own
// WorkstationProfile.ps1 & WorkstationSshCredential.ps1 (DPAPI helper only; never reads plaintext secrets).
export async function resolveOpsSshProfile(stationId){
  const ops=await getDesktopOps()
  if(!ops.available)throw Error('未检测到桌面运维配置，请在「服务器管理」中绑定桌面运维目录或快捷方式。')
  const stMeta=ops.stations.find(s=>s.id===stationId)
  if(!stMeta)throw Error('未找到对应的桌面运维工作站：'+stationId)

  const cached=profileCache.get(stationId)
  if(cached&&Date.now()-cached.at<PROFILE_TTL)return cached.profile

  const rootEsc=ops.root.replaceAll("'","''")
  const idEsc=stationId.replaceAll("'","''")
  const out=await runWinPs(`
$appRoot = '${rootEsc}'
. (Join-Path $appRoot 'scripts\\WorkstationProfile.ps1')
$cfg = Get-Content -LiteralPath (Join-Path $appRoot 'config.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$st = Get-LauncherProfile $cfg $appRoot '${idEsc}'
$login = $null
$savedEnvKey = ''
$credScript = Join-Path $appRoot 'scripts\\WorkstationSshCredential.ps1'
if (Test-Path -LiteralPath $credScript) {
  . $credScript
  $target = '{0}@{1}:{2}' -f $st.User, $st.HostName, $st.Port
  $login = Get-WorkstationSavedLogin $target
  if ($login -and (Get-Command Enable-WorkstationSavedLogin -ErrorAction SilentlyContinue)) {
    Enable-WorkstationSavedLogin $login
    foreach ($e in Get-ChildItem Env:) {
      if ($e.Name -match 'CREDENTIAL_TARGET$' -and $e.Value -eq $login.Target) { $savedEnvKey = $e.Name }
    }
  }
}
[pscustomobject]@{
  id = '${idEsc}'
  name = [string]$st.Name
  alias = [string]$st.Alias
  host = [string]$st.HostName
  user = [string]$st.User
  port = [int]$st.Port
  directory = [string]$st.Directory
  gpu = [string]$st.Gpu
  sshOptions = @($st.SshOptions)
  knownHostsFile = [string]$st.KnownHostsFile
  savedTarget = if ($login) { [string]$login.Target } else { '' }
  savedHelper = if ($login) { [string]$login.Helper } else { '' }
  savedEnvKey = [string]$savedEnvKey
} | ConvertTo-Json -Compress
`,12000)

  let parsed
  try{parsed=JSON.parse(out.trim())}
  catch{throw Error('解析桌面运维工作站配置失败：'+stationId)}

  const profile={
    id:parsed.id,
    name:parsed.name||stMeta.name,
    alias:parsed.alias||stMeta.alias,
    host:parsed.host||stMeta.host,
    user:parsed.user||stMeta.user,
    port:Number(parsed.port||stMeta.port||22),
    directory:parsed.directory||stMeta.projectDir,
    gpu:parsed.gpu??stMeta.gpu??'',
    sshOptions:Array.isArray(parsed.sshOptions)?parsed.sshOptions.filter(Boolean):[],
    knownHostsFile:parsed.knownHostsFile||'',
    savedLogin:(parsed.savedTarget&&parsed.savedHelper)?{target:parsed.savedTarget,helper:parsed.savedHelper,envKey:parsed.savedEnvKey||''}:null
  }
  profileCache.set(stationId,{at:Date.now(),profile})
  return profile
}

export async function configureDesktopOps(p={}){
  if(disabled())throw Error('协作预览或受限环境已关闭本机运维工具绑定。')
  if(p.reset){
    saveStoredConfig({root:'',disabled:false})
    return await getDesktopOps(true)
  }
  if(p.disable){
    saveStoredConfig({root:'',disabled:true})
    return {available:false,stations:[]}
  }
  const raw=String(p.path||'').trim().replace(/^["']|["']$/g,'')
  if(!raw)throw Error('请输入桌面运维文件夹路径或 .lnk 快捷方式路径。')
  let root=''
  if(raw.toLowerCase().endsWith('.lnk')){
    root=await resolveShortcutToOpsRoot(raw)
  }else if(raw.toLowerCase().endsWith('.ps1')||raw.toLowerCase().endsWith('config.json')){
    const parent=dirname(raw)
    if(isValidOpsRoot(parent))root=resolve(parent)
  }else if(isValidOpsRoot(raw)){
    root=resolve(raw)
  }
  if(!root)throw Error('未在该路径找到有效的桌面运维配置（需包含 config.json 与 scripts/WorkstationProfile.ps1）。')
  saveStoredConfig({root,disabled:false})
  return await getDesktopOps(true)
}

export async function pickDesktopOpsPath(){
  if(disabled())throw Error('协作预览或受限环境已关闭本机文件选择。')
  if(process.platform!=='win32')throw Error('快捷方式选择仅支持 Windows，请直接填写目录路径。')
  const out=await runWinPs(`
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.OpenFileDialog
$dlg.Title = '选择桌面运维快捷方式 (.lnk) 或 config.json'
$dlg.Filter = '快捷方式或配置文件 (*.lnk;config.json;*.ps1)|*.lnk;config.json;*.ps1|所有文件 (*.*)|*.*'
$dlg.InitialDirectory = [Environment]::GetFolderPath('Desktop')
$dlg.DereferenceLinks = $false
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$owner.ShowInTaskbar = $false
$owner.WindowState = 'Minimized'
$owner.StartPosition = 'CenterScreen'
$owner.Show()
$owner.Activate()
$res = $dlg.ShowDialog($owner)
$owner.Close()
if ($res -eq [System.Windows.Forms.DialogResult]::OK -and $dlg.FileName) {
  Write-Output $dlg.FileName
}
`,180000)
  const picked=out.trim()
  if(!picked)return {cancelled:true}
  const ops=await configureDesktopOps({path:picked})
  return {cancelled:false,ops}
}

export async function getOpsResourceStatus(stationId){
  const ops=await getDesktopOps()
  if(!ops.available)return {ok:false,running:false}
  const id=stationId||ops.stations[0]?.id||''
  const url=`http://127.0.0.1:${ops.monitorPort}/api/status?workstation=${encodeURIComponent(id)}`
  const ctrl=new AbortController()
  const timer=setTimeout(()=>ctrl.abort(),1200)
  try{
    const res=await fetch(url,{signal:ctrl.signal})
    if(!res.ok)return {ok:false,running:false,monitorUrl:`http://127.0.0.1:${ops.monitorPort}/`}
    const data=await res.json()
    if(!data?.ok||!data?.gpu)return {ok:false,running:true,needsLogin:true,monitorUrl:`http://127.0.0.1:${ops.monitorPort}/`}
    return {
      ok:true,
      running:true,
      monitorUrl:`http://127.0.0.1:${ops.monitorPort}/`,
      stationId:data.workstation?.id||id,
      cpu:Number(data.cpu?.percent),
      gpu:Number(data.gpu?.percent),
      memory:Number(data.memory?.percent),
      tasks:Number(data.gpu?.processCount||0)
    }
  }catch{
    return {ok:false,running:false,monitorUrl:`http://127.0.0.1:${ops.monitorPort}/`}
  }finally{
    clearTimeout(timer)
  }
}

export async function runOpsAction(p={}){
  if(disabled())throw Error('协作预览或受限环境已关闭本机工具启动。')
  if(process.platform!=='win32')throw Error('桌面运维启动器仅支持 Windows 环境。')
  const ops=await getDesktopOps()
  if(!ops.available)throw Error('未检测到已绑定的桌面运维工具。')

  const action=String(p.action||'')
  const stationId=String(p.stationId||ops.stations[0]?.id||'')
  const station=ops.stations.find(s=>s.id===stationId)||ops.stations[0]
  if(!station)throw Error('没有可用的桌面运维工作站。')

  const launchPs=(scriptPath,extraArgs=[],hidden=false)=>{
    if(!existsSync(scriptPath))throw Error('桌面运维目录缺少对应脚本：'+scriptPath)
    const args=['-NoProfile','-ExecutionPolicy','Bypass']
    if(hidden)args.push('-WindowStyle','Hidden')
    if(action==='app')args.splice(1,0,'-STA')
    args.push('-File',scriptPath,...extraArgs)
    const child=spawn(winPs(),args,{
      cwd:ops.root,
      detached:true,
      stdio:'ignore',
      windowsHide:hidden,
      env:childEnv()
    })
    child.unref()
  }

  if(action==='app'){
    if(!ops.launcherScript)throw Error('未找到桌面运维主启动脚本 (.ps1)。')
    launchPs(ops.launcherScript,[],true)
    return {ok:true,message:`已启动「${ops.name}」桌面运维主面板。`}
  }
  if(action==='ssh'){
    launchPs(join(ops.root,'scripts','Open-Ssh.ps1'),['-WorkstationId',station.id],false)
    return {ok:true,message:`已打开 ${station.name} 的独立实验终端（GPU ${station.gpu||'默认'}）。`}
  }
  if(action==='vscode'){
    const extra=['-WorkstationId',station.id]
    if(p.remotePath&&typeof p.remotePath==='string'&&p.remotePath.startsWith('/'))extra.push('-RemotePath',p.remotePath)
    launchPs(join(ops.root,'scripts','Open-VSCode.ps1'),extra,true)
    return {ok:true,message:`正在用 VS Code 打开 ${station.name}（${p.remotePath||station.projectDir}）。`}
  }
  if(action==='monitor'){
    launchPs(join(ops.root,'scripts','Monitor-Gpu.ps1'),['-ListenPort',String(ops.monitorPort),'-WorkstationId',station.id],true)
    return {ok:true,monitorUrl:`http://127.0.0.1:${ops.monitorPort}/`,message:`已启动 ${station.name} 网页资源监控（127.0.0.1:${ops.monitorPort}）。`}
  }
  if(action==='remote-files'){
    launchPs(join(ops.root,'scripts','Open-RemoteWorkspace.ps1'),['-WorkstationId',station.id],true)
    return {ok:true,message:`已启动 ${station.name} 远程文件（SFTP / 映射盘）。`}
  }
  if(action==='service-web'){
    launchPs(join(ops.root,'scripts','Open-ServiceWeb.ps1'),[],false)
    return {ok:true,message:`已启动 ${station.name} 一键 SSH 网页隧道。`}
  }
  throw Error('未知的桌面运维操作：'+action)
}
