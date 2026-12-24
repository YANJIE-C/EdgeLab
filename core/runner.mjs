import {spawn,execFile} from 'node:child_process'
import {existsSync,lstatSync,statSync,mkdirSync,readdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {homedir} from 'node:os'
import {dirname,extname,basename,join,resolve,sep} from 'node:path'
import {childEnv,practice,root as repoRoot,shell as pwsh} from './paths.mjs'
import {getDesktopOps,resolveOpsSshProfile} from './desktopOps.mjs'

const MAX_BYTES=512*1024
const MAX_DIR_ITEMS=1500
const MAX_OUTPUT=256*1024

function findSsh(){
  const candidates=[
    process.env.EDGELAB_SSH,
    'C:/Windows/System32/OpenSSH/ssh.exe',
    '/usr/bin/ssh',
    '/usr/local/bin/ssh'
  ].filter(Boolean)
  return candidates.find(p=>existsSync(p))||(process.platform==='win32'?'ssh.exe':'ssh')
}

function findSshKeygen(){
  const candidates=[
    'C:/Windows/System32/OpenSSH/ssh-keygen.exe',
    '/usr/bin/ssh-keygen',
    '/usr/local/bin/ssh-keygen'
  ]
  return candidates.find(p=>existsSync(p))||(process.platform==='win32'?'ssh-keygen.exe':'ssh-keygen')
}

function findLocalShell(){
  if(pwsh&&existsSync(pwsh))return {exe:pwsh,args:cmd=>['-NoLogo','-NoProfile','-NonInteractive','-Command',cmd]}
  if(process.platform==='win32'){
    const winPs=join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe')
    return {exe:winPs,args:cmd=>['-NoLogo','-NoProfile','-NonInteractive','-Command','[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); '+cmd]}
  }
  return {exe:'/bin/sh',args:cmd=>['-lc',cmd]}
}

function assertEnabled(){
  if(process.env.EDGELAB_TEAM_PREVIEW==='1'||process.env.EDGELAB_NO_RUNNER==='1'){
    throw Error('协作预览或受限环境已关闭本地/远程终端与文件操作。')
  }
}

function validateHost(host){
  const clean=String(host||'').trim()
  if(!clean||!/^[a-zA-Z0-9][a-zA-Z0-9._@:\-\[\]]{0,119}$/.test(clean))throw Error('请输入合法的 SSH 主机地址、IP 或别名，例如 192.168.1.10 或 lab-l20。')
  return clean
}

function validateUser(user){
  const clean=String(user||'').trim()
  if(!clean)return ''
  if(!/^[a-zA-Z0-9._-]{1,64}$/.test(clean))throw Error('SSH 用户名包含非法字符。')
  return clean
}

function validatePort(port){
  if(port===undefined||port===null||port===''||port===0)return null
  const n=Number(port)
  if(!Number.isInteger(n)||n<1||n>65535)throw Error('SSH 端口需为 1–65535 的整数（留空则沿用 ~/.ssh/config 或默认 22）。')
  return n
}

function validateRel(rel,allowEmpty=false,posix=false){
  if(rel===undefined||rel===null||rel===''){
    if(allowEmpty)return ''
    throw Error('请先选择目标文件。')
  }
  const raw=posix?String(rel):String(rel).replaceAll('\\','/')
  const clean=raw.replace(/^\/+|\/+$/g,'')
  if(!clean&&allowEmpty)return ''
  if(!clean||clean.length>400||clean.includes('\0')||clean.includes('\n')||clean.includes('\r'))throw Error('文件路径无效。')
  const parts=clean.split('/')
  if(parts.some(p=>!p||p==='.'||p==='..'))throw Error('不允许越界路径（..）。')
  return clean
}

function validateRemoteRoot(raw){
  const clean=String(raw||'~').trim()||'~'
  if(clean.length>320||/[\0\r\n]/.test(clean))throw Error('远程目录路径无效。')
  return clean
}

function defaultLocalRoot(){
  const dir=join(practice,'我的代码')
  if(!existsSync(dir))mkdirSync(dir,{recursive:true})
  return dir
}

function resolveLocalRoot(raw){
  const input=String(raw||'').trim()
  const target=input?resolve(input):defaultLocalRoot()
  if(!existsSync(target))throw Error('本机目录不存在，请检查路径后重试。')
  const st=statSync(target)
  if(!st.isDirectory())throw Error('请选择有效的本机文件夹。')
  return target
}

function resolveLocalTarget(rootDir,rel,mustExist=true){
  const clean=validateRel(rel,false)
  const full=resolve(rootDir,clean)
  const prefix=rootDir.endsWith(sep)?rootDir:rootDir+sep
  if(full!==rootDir&&!full.startsWith(prefix))throw Error('文件路径超出所选工作目录。')
  if(mustExist){
    if(!existsSync(full))throw Error('目标文件不存在，请刷新文件树。')
    const st=statSync(full)
    if(!st.isFile())throw Error('仅支持读取普通文本文件。')
  }
  return {full,clean}
}

export async function listHosts(){
  const hosts=[]
  const cfgPath=join(homedir(),'.ssh','config')
  if(process.env.EDGELAB_TEAM_PREVIEW!=='1'&&process.env.EDGELAB_NO_RUNNER!=='1'&&existsSync(cfgPath)){
    try{
      const lines=readFileSync(cfgPath,'utf8').split(/\r?\n/)
      for(const line of lines){
        const m=line.match(/^\s*Host\s+(.+)$/i)
        if(!m)continue
        for(const token of m[1].trim().split(/\s+/)){
          if(!token||/[*?!/]/.test(token)||token.startsWith('-'))continue
          if(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$/.test(token)&&!hosts.includes(token))hosts.push(token)
        }
      }
    }catch{/* ignore unreadable ssh config */}
  }
  const sshExe=findSsh()
  const desktopOps=await getDesktopOps()
  return {
    hosts:hosts.slice(0,40),
    sshAvailable:existsSync(sshExe),
    defaultLocalRoot:defaultLocalRoot(),
    desktopOps
  }
}

function sshTargetOf(p){
  const host=validateHost(p.sshHost)
  const user=validateUser(p.sshUser)
  const target=(user&&!host.includes('@'))?`${user}@${host}`:host
  const port=validatePort(p.sshPort)
  const password=typeof p.sshPassword==='string'?p.sshPassword:''
  const relaxHostKey=Boolean(p.relaxHostKey)
  return {host,user,target,port,password,relaxHostKey,extraSshOptions:[],knownHostsFile:'',savedLogin:null,gpu:'',opsStationId:''}
}

async function resolveSshSpec(p){
  const opsId=typeof p.opsStationId==='string'?p.opsStationId.trim():''
  if(opsId){
    const prof=await resolveOpsSshProfile(opsId)
    const password=typeof p.sshPassword==='string'?p.sshPassword:''
    return {
      host:prof.host,
      user:prof.user,
      target:prof.alias,
      port:prof.port,
      password,
      relaxHostKey:Boolean(p.relaxHostKey),
      extraSshOptions:prof.sshOptions||[],
      knownHostsFile:prof.knownHostsFile||'',
      savedLogin:prof.savedLogin||null,
      gpu:prof.gpu||'',
      opsStationId:prof.id
    }
  }
  return sshTargetOf(p)
}

function sshLaunchOptions(spec){
  const args=[]
  if(spec.extraSshOptions?.length){
    args.push(...spec.extraSshOptions)
  }
  args.push(
    '-o','ConnectTimeout=12',
    '-o','ServerAliveInterval=15',
    '-o','NumberOfPasswordPrompts=1'
  )
  if(spec.relaxHostKey){
    args.push('-o','StrictHostKeyChecking=no','-o','UserKnownHostsFile='+(process.platform==='win32'?'NUL':'/dev/null'))
  }else if(spec.knownHostsFile){
    args.push('-o','StrictHostKeyChecking=yes')
  }else{
    args.push('-o','StrictHostKeyChecking=accept-new')
  }

  const env=childEnv()
  if(spec.password){
    args.push('-o','PreferredAuthentications=password,keyboard-interactive,publickey')
    const askpass=join(repoRoot,'tools',process.platform==='win32'?'ssh-askpass.cmd':'ssh-askpass.sh')
    env.SSH_ASKPASS=askpass
    env.SSH_ASKPASS_REQUIRE='force'
    env.DISPLAY='edgelab:0'
    env.EDGELAB_NODE=process.execPath
    env.EDGELAB_SSH_PASS=spec.password
  }else if(spec.savedLogin?.helper&&spec.savedLogin?.target){
    args.push('-o','PreferredAuthentications=password,keyboard-interactive,publickey')
    if(spec.savedLogin.envKey)env[spec.savedLogin.envKey]=spec.savedLogin.target
    env.SSH_ASKPASS=spec.savedLogin.helper
    env.SSH_ASKPASS_REQUIRE='force'
    env.DISPLAY='desktop'
  }else{
    args.push('-o','BatchMode=yes')
  }

  if(spec.port!==null)args.push('-p',String(spec.port))
  if(spec.opsStationId&&spec.user&&!spec.target.includes('@')){
    args.push('-l',spec.user)
  }
  args.push('--',spec.target)
  return {args,env}
}

function formatSshError(stderr,stdout,fallback){
  const raw=(stderr||stdout||fallback||'').trim()
  if(/REMOTE HOST IDENTIFICATION HAS CHANGED|Host key verification failed|Host key for .+ has changed/i.test(raw)){
    return 'SSH 主机指纹已变更（实验室内网重装系统/容器后常见）：请勾选「允许主机指纹变更」后重试连接。'
  }
  if(/Permission denied/i.test(raw)){
    return 'SSH 认证未通过（Permission denied）：如该服务器未配置免密密钥，请在连接设置中填写用户名与密码。'
  }
  if(/Connection timed out|Operation timed out/i.test(raw)){
    return 'SSH 连接超时：请确认服务器在线、端口正确，以及本机与目标机网络互通（如校园网/VPN）。'
  }
  if(/Connection refused/i.test(raw)){
    return 'SSH 连接被拒绝（Connection refused）：请检查端口号或服务器 SSH 服务是否启动。'
  }
  if(/Could not resolve hostname/i.test(raw)){
    return '无法解析主机名：请检查输入的 IP / 域名或 ~/.ssh/config 别名是否正确。'
  }
  const tail=raw.split(/\r?\n/).filter(Boolean).slice(-2).join(' · ')
  return 'SSH 连接或执行失败：'+(tail||'请检查主机地址、端口与认证方式。')
}

function execSsh(spec,remoteScript,stdinText='',timeout=25000){
  return new Promise((resolveDone,reject)=>{
    const sshExe=findSsh()
    const {args,env}=sshLaunchOptions(spec)
    const proc=execFile(sshExe,[...args,remoteScript],{
      windowsHide:true,timeout,maxBuffer:6*1024*1024,env
    },(err,stdout,stderr)=>{
      if(err){
        return reject(Error(formatSshError(stderr,stdout,err.message)))
      }
      resolveDone({stdout:stdout||'',stderr:stderr||''})
    })
    proc.stdin.on('error',()=>{})
    proc.stdin.end(stdinText)
  })
}

const b64=s=>Buffer.from(String(s),'utf8').toString('base64')
const J_START='__EDGELAB_JSON__'
const J_END='__END_EDGELAB_JSON__'

function extractMarkedJson(stdout){
  const text=String(stdout||'')
  const a=text.lastIndexOf(J_START)
  const b=a>=0?text.indexOf(J_END,a+J_START.length):-1
  const payload=(a>=0&&b>a)?text.slice(a+J_START.length,b):text.trim()
  return JSON.parse(payload)
}

function sortEntries(entries){
  return entries.sort((a,b)=>{
    if(a.folder!==b.folder)return a.folder?-1:1
    if(a.hidden!==b.hidden)return a.hidden?1:-1
    return a.name.localeCompare(b.name,'zh-CN',{numeric:true,sensitivity:'base'})
  })
}

// VS Code-style single-directory lazy listing: lists 100% of immediate children of (root + dir)
// without wasting quota inside deep hidden folders (.conda / .anaconda / node_modules).
export async function listTree(p){
  assertEnabled()
  const mode=p.mode==='ssh'?'ssh':'local'
  const subDir=validateRel(p.dir||'',true,mode==='ssh')

  if(mode==='local'){
    const rootDir=resolveLocalRoot(p.localRoot)
    const targetDir=subDir?resolve(rootDir,subDir):rootDir
    const prefix=rootDir.endsWith(sep)?rootDir:rootDir+sep
    if(targetDir!==rootDir&&!targetDir.startsWith(prefix))throw Error('目录超出所选工作区。')
    if(!existsSync(targetDir)||!statSync(targetDir).isDirectory())throw Error('目标目录不存在。')
    const names=readdirSync(targetDir)
    const entries=[]
    let truncated=false
    for(const name of names){
      if(entries.length>=MAX_DIR_ITEMS){truncated=true;break}
      const full=join(targetDir,name)
      let lst,st
      try{lst=lstatSync(full);st=lst.isSymbolicLink()?statSync(full):lst}
      catch{continue}
      const folder=st.isDirectory()
      if(!folder&&!st.isFile())continue
      entries.push({
        path:subDir?subDir+'/'+name:name,
        name,
        folder,
        hidden:name.startsWith('.'),
        symlink:lst.isSymbolicLink(),
        size:folder?0:st.size,
        mtime:Math.round(st.mtimeMs)
      })
    }
    return {mode:'local',root:rootDir,dir:subDir,entries:sortEntries(entries),truncated}
  }

  const spec=await resolveSshSpec(p)
  const remoteRoot=validateRemoteRoot(p.remoteRoot)
  const pyCode=`import os,json,base64
raw=base64.b64decode("${b64(remoteRoot)}").decode("utf-8")
sub=base64.b64decode("${b64(subDir)}").decode("utf-8")
root=os.path.abspath(os.path.expanduser(raw))
target=os.path.abspath(os.path.join(root,sub)) if sub else root
if not os.path.isdir(target):
    raise SystemExit("DIR_NOT_FOUND:"+target)
entries=[]
truncated=False
try:
    names=os.listdir(target)
except Exception as e:
    raise SystemExit("LIST_ERR:"+str(e))
for name in names:
    if len(entries)>=${MAX_DIR_ITEMS}:
        truncated=True
        break
    try:
        name.encode("utf-8")
    except UnicodeEncodeError:
        continue
    if not name or not name.strip() or any(ord(c)<32 for c in name):
        continue
    full=os.path.join(target,name)
    try:
        lst=os.lstat(full)
        is_link=os.path.islink(full)
        st=os.stat(full) if is_link else lst
    except Exception:
        continue
    is_dir=os.path.isdir(full)
    if not is_dir and not os.path.isfile(full):
        continue
    rel_p=(sub+"/"+name) if sub else name
    entries.append({
        "path":rel_p,
        "name":name,
        "folder":is_dir,
        "hidden":name.startswith("."),
        "symlink":is_link,
        "size":0 if is_dir else int(st.st_size),
        "mtime":int(st.st_mtime*1000)
    })
print("${J_START}"+json.dumps({"root":root,"dir":sub,"entries":entries,"truncated":truncated},ensure_ascii=True)+"${J_END}")
`
  const script=`PYTHONIOENCODING=utf-8 python3 -c 'import base64;exec(base64.b64decode("${b64(pyCode)}").decode())'`
  const {stdout}=await execSsh(spec,script,'',22000)
  let parsed
  try{parsed=extractMarkedJson(stdout)}
  catch{throw Error('远程目录读取失败，请确认服务器已安装 python3 且目标目录存在。')}
  return {
    mode:'ssh',
    host:spec.host,
    port:spec.port,
    root:parsed.root,
    dir:parsed.dir||'',
    entries:sortEntries(parsed.entries||[]),
    truncated:Boolean(parsed.truncated)
  }
}

export async function readTargetFile(p){
  assertEnabled()
  const mode=p.mode==='ssh'?'ssh':'local'
  if(mode==='local'){
    const rootDir=resolveLocalRoot(p.localRoot)
    const {full,clean}=resolveLocalTarget(rootDir,p.path,true)
    const st=statSync(full)
    if(st.size>MAX_BYTES)throw Error('仅支持在内置编辑器查看 512 KiB 以内的文本文件。')
    const bytes=readFileSync(full)
    let code
    try{code=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
    catch{throw Error('该文件不是 UTF-8 文本文件（可能是二进制、模型权重或图像）。')}
    if(code.includes('\0'))throw Error('该文件包含二进制内容，无法直接编辑。')
    return {path:clean,code:code.replace(/^\uFEFF/,'').replaceAll('\r\n','\n'),size:st.size,ext:extname(clean).slice(1).toLowerCase()}
  }

  const spec=await resolveSshSpec(p)
  const remoteRoot=validateRemoteRoot(p.remoteRoot)
  const clean=validateRel(p.path,false,true)
  const pyCode=`import os,base64,json
root=os.path.abspath(os.path.expanduser(base64.b64decode("${b64(remoteRoot)}").decode()))
rel=base64.b64decode("${b64(clean)}").decode()
full=os.path.abspath(os.path.join(root,rel))
if not os.path.isfile(full):
    raise SystemExit("NOT_FILE")
st=os.stat(full)
if st.st_size>${MAX_BYTES}:
    raise SystemExit("TOO_LARGE")
data=open(full,"rb").read()
print("${J_START}"+json.dumps({"size":int(st.st_size),"b64":base64.b64encode(data).decode("ascii")},ensure_ascii=True)+"${J_END}")
`
  const script=`PYTHONIOENCODING=utf-8 python3 -c 'import base64;exec(base64.b64decode("${b64(pyCode)}").decode())'`
  const {stdout}=await execSsh(spec,script,'',22000)
  const parsed=extractMarkedJson(stdout)
  const bytes=Buffer.from(parsed.b64,'base64')
  let code
  try{code=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
  catch{throw Error('远程文件不是 UTF-8 文本文件（可能是二进制或压缩包）。')}
  if(code.includes('\0'))throw Error('远程文件包含二进制内容，无法直接编辑。')
  return {path:clean,code:code.replace(/^\uFEFF/,'').replaceAll('\r\n','\n'),size:parsed.size,ext:extname(clean).slice(1).toLowerCase()}
}

export async function writeTargetFile(p){
  assertEnabled()
  const code=typeof p.code==='string'?p.code:''
  if(code.includes('\0')||Buffer.byteLength(code,'utf8')>MAX_BYTES)throw Error('仅支持保存 512 KiB 以内的 UTF-8 纯文本。')
  const mode=p.mode==='ssh'?'ssh':'local'
  if(mode==='local'){
    const rootDir=resolveLocalRoot(p.localRoot)
    const {full,clean}=resolveLocalTarget(rootDir,p.path,false)
    mkdirSync(dirname(full),{recursive:true})
    const tmp=full+'.edgelab.tmp'
    writeFileSync(tmp,code,'utf8')
    renameSync(tmp,full)
    return {ok:true,path:clean,size:Buffer.byteLength(code,'utf8')}
  }

  const spec=await resolveSshSpec(p)
  const remoteRoot=validateRemoteRoot(p.remoteRoot)
  const clean=validateRel(p.path,false,true)
  const pyCode=`import os,sys,base64,json
root=os.path.abspath(os.path.expanduser(base64.b64decode("${b64(remoteRoot)}").decode()))
rel=base64.b64decode("${b64(clean)}").decode()
full=os.path.abspath(os.path.join(root,rel))
os.makedirs(os.path.dirname(full),exist_ok=True)
raw=base64.b64decode(sys.stdin.read().strip())
tmp=full+".edgelab.tmp"
with open(tmp,"wb") as f:
    f.write(raw)
os.replace(tmp,full)
print("${J_START}"+json.dumps({"ok":True,"size":len(raw)},ensure_ascii=True)+"${J_END}")
`
  const script=`PYTHONIOENCODING=utf-8 python3 -c 'import base64;exec(base64.b64decode("${b64(pyCode)}").decode())'`
  const {stdout}=await execSsh(spec,script,b64(code),25000)
  const parsed=extractMarkedJson(stdout)
  return {ok:true,path:clean,size:parsed.size}
}

export async function makeTargetDir(p){
  assertEnabled()
  const mode=p.mode==='ssh'?'ssh':'local'
  if(mode==='local'){
    const rootDir=resolveLocalRoot(p.localRoot)
    const {full,clean}=resolveLocalTarget(rootDir,p.path,false)
    mkdirSync(full,{recursive:true})
    return {ok:true,path:clean}
  }
  const spec=await resolveSshSpec(p)
  const remoteRoot=validateRemoteRoot(p.remoteRoot)
  const clean=validateRel(p.path,false,true)
  const pyCode=`import os,base64,json
root=os.path.abspath(os.path.expanduser(base64.b64decode("${b64(remoteRoot)}").decode()))
rel=base64.b64decode("${b64(clean)}").decode()
full=os.path.abspath(os.path.join(root,rel))
os.makedirs(full,exist_ok=True)
print("${J_START}"+json.dumps({"ok":True},ensure_ascii=True)+"${J_END}")
`
  const script=`PYTHONIOENCODING=utf-8 python3 -c 'import base64;exec(base64.b64decode("${b64(pyCode)}").decode())'`
  await execSsh(spec,script,'',20000)
  return {ok:true,path:clean}
}

export function pickLocalDir(p={}){
  assertEnabled()
  if(process.platform!=='win32')throw Error('原生文件夹选择框目前仅支持 Windows，请直接输入本地路径。')
  const initial=typeof p.initial==='string'&&p.initial.trim()&&existsSync(p.initial.trim())?resolve(p.initial.trim()):defaultLocalRoot()
  const psScript=`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Windows.Forms
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$owner.StartPosition = 'CenterScreen'
$owner.Opacity = 0
$owner.ShowInTaskbar = $false
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = '选择 EdgeLab 本机实验项目文件夹'
$dlg.UseDescriptionForTitle = $true
$dlg.ShowNewFolderButton = $true
$init = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${b64(initial)}'))
if (Test-Path -LiteralPath $init) { $dlg.SelectedPath = $init }
$owner.Show()
$owner.Activate()
$res = $dlg.ShowDialog($owner)
$owner.Close()
$owner.Dispose()
if ($res -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.SelectedPath }
`
  const winPs=join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe')
  return new Promise((resolveDone,reject)=>{
    execFile(winPs,['-NoProfile','-STA','-Command',psScript],{
      windowsHide:true,timeout:120000,maxBuffer:256*1024,env:childEnv()
    },(err,stdout,stderr)=>{
      if(err)return reject(Error('无法打开系统文件夹选择框：'+(stderr||err.message)))
      const chosen=(stdout||'').trim()
      resolveDone({ok:true,path:chosen,cancelled:!chosen})
    })
  })
}

function ensureLocalPublicKey(){
  const sshDir=join(homedir(),'.ssh')
  const candidates=['id_ed25519.pub','id_ecdsa.pub','id_rsa.pub'].map(f=>join(sshDir,f))
  let pubPath=candidates.find(p=>existsSync(p))
  let generated=false
  if(!pubPath){
    mkdirSync(sshDir,{recursive:true})
    const privPath=join(sshDir,'id_ed25519')
    pubPath=privPath+'.pub'
    return new Promise((resolveDone,reject)=>{
      execFile(findSshKeygen(),['-t','ed25519','-N','','-f',privPath,'-C','edgelab-local'],{
        windowsHide:true,timeout:15000,env:childEnv()
      },(err,stdout,stderr)=>{
        if(err||!existsSync(pubPath))return reject(Error('本机生成 SSH 密钥失败：'+(stderr||err?.message||'请检查 ~/.ssh 目录权限。')))
        const pubKey=readFileSync(pubPath,'utf8').trim().split(/\r?\n/)[0]?.trim()||''
        if(!/^(?:ssh-ed25519|ssh-rsa|ecdsa-sha2-\S+)\s+[A-Za-z0-9+/=]+/.test(pubKey))return reject(Error('生成的公钥格式无效。'))
        resolveDone({pubKey,keyFile:basename(pubPath),generated:true})
      })
    })
  }
  const pubKey=readFileSync(pubPath,'utf8').trim().split(/\r?\n/)[0]?.trim()||''
  if(!/^(?:ssh-ed25519|ssh-rsa|ecdsa-sha2-\S+)\s+[A-Za-z0-9+/=]+/.test(pubKey)){
    throw Error('本机公钥文件格式异常，请检查 '+basename(pubPath)+'。')
  }
  return Promise.resolve({pubKey,keyFile:basename(pubPath),generated})
}

// One-time password auth -> appends local public key into remote ~/.ssh/authorized_keys
// and immediately verifies passwordless key-based login. Password is never saved to disk.
export async function installSshKey(p){
  assertEnabled()
  const spec=sshTargetOf(p)
  if(!spec.password)throw Error('请先输入一次服务器密码，以授权将本机 SSH 公钥写入服务器。')
  const {pubKey,keyFile,generated}=await ensureLocalPublicKey()
  const cmd=`umask 077 && mkdir -p ~/.ssh && chmod 700 ~/.ssh && KEY=$(printf '%s' '${b64(pubKey)}' | base64 -d) && touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys && if grep -qxF "$KEY" ~/.ssh/authorized_keys; then echo EDGELAB_ALREADY; else printf '%s\\n' "$KEY" >> ~/.ssh/authorized_keys && echo EDGELAB_ADDED; fi`
  const {stdout}=await execSsh(spec,cmd,'',25000)
  const status=stdout.includes('EDGELAB_ALREADY')?'already':'added'

  let verified=false,verifyHint=''
  try{
    const check=await execSsh({...spec,password:''},'echo EDGELAB_KEY_OK','',15000)
    verified=check.stdout.includes('EDGELAB_KEY_OK')
  }catch(e){
    verifyHint=e.message
  }
  const msg=verified
    ?(status==='already'?'本机公钥（'+keyFile+'）已在服务器上，免密验证通过！':(generated?'已自动生成并写入本机公钥（'+keyFile+'），以后可直接免密登录！':'已将本机公钥（'+keyFile+'）写入服务器，以后可直接免密登录！'))
    :'公钥已写入 ~/.ssh/authorized_keys，但免密自检未通过（可能服务器目录权限过宽或未开启 PubkeyAuthentication）：'+verifyHint
  return {ok:true,status,verified,keyFile,generated,message:msg}
}

function killTree(proc){
  if(!proc||proc.killed)return
  try{
    if(process.platform==='win32'&&proc.pid){
      spawn('taskkill',['/PID',String(proc.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'})
    }else{
      proc.kill('SIGTERM')
    }
  }catch{/* ignore */}
}

export async function execCommand(p,signal,emit){
  assertEnabled()
  const command=String(p.command||'').trim()
  if(!command||command.length>4000)throw Error('请输入要运行的终端命令（不超过 4000 字）。')
  const mode=p.mode==='ssh'?'ssh':'local'
  const timeoutMs=Math.min(600000,Math.max(5000,(Number(p.timeoutSec)||180)*1000))
  const started=Date.now()

  let exe,args,cwd,env=childEnv()
  if(mode==='local'){
    cwd=resolveLocalRoot(p.localRoot)
    const sh=findLocalShell()
    exe=sh.exe
    args=sh.args(command)
  }else{
    const spec=await resolveSshSpec(p)
    const remoteRoot=validateRemoteRoot(p.remoteRoot)
    const gpuEnvLine=spec.gpu&&/^\d+(,\d+)*$/.test(spec.gpu)?`os.environ["CUDA_VISIBLE_DEVICES"]="${spec.gpu}"\n`:''
    const pyExec=`import os,sys,base64,subprocess
root=os.path.abspath(os.path.expanduser(base64.b64decode("${b64(remoteRoot)}").decode()))
cmd=base64.b64decode("${b64(command)}").decode()
if not os.path.isdir(root):
    sys.stderr.write("目录不存在: "+root+"\\n");sys.exit(2)
${gpuEnvLine}os.chdir(root)
p=subprocess.run(cmd,shell=True)
sys.exit(p.returncode)
`
    exe=findSsh()
    const opts=sshLaunchOptions(spec)
    args=[...opts.args,`PYTHONIOENCODING=utf-8 python3 -c 'import base64;exec(base64.b64decode("${b64(pyExec)}").decode())'`]
    env=opts.env
    cwd=practice
  }

  return new Promise((resolveDone,reject)=>{
    const proc=spawn(exe,args,{cwd,windowsHide:true,env,stdio:['ignore','pipe','pipe']})
    let outBuf='',errBuf='',truncated=false,finished=false
    const onAbort=()=>{
      if(finished)return
      finished=true
      clearTimeout(timer)
      killTree(proc)
      resolveDone({code:130,aborted:true,durationMs:Date.now()-started,stdout:outBuf,stderr:errBuf+'\n[已手动停止]',truncated})
    }
    if(signal?.aborted)return onAbort()
    signal?.addEventListener('abort',onAbort,{once:true})
    const timer=setTimeout(()=>{
      if(finished)return
      finished=true
      killTree(proc)
      resolveDone({code:124,timedOut:true,durationMs:Date.now()-started,stdout:outBuf,stderr:errBuf+'\n[命令执行超时已终止]',truncated})
    },timeoutMs)

    const push=(stream,buf)=>{
      const text=buf.toString('utf8')
      if(emit)emit({chunk:text,stream})
      if(stream==='stdout'){
        if(outBuf.length<MAX_OUTPUT)outBuf+=text.slice(0,MAX_OUTPUT-outBuf.length)
        else truncated=true
      }else{
        if(errBuf.length<MAX_OUTPUT)errBuf+=text.slice(0,MAX_OUTPUT-errBuf.length)
        else truncated=true
      }
    }
    proc.stdout.on('data',d=>push('stdout',d))
    proc.stderr.on('data',d=>push('stderr',d))
    proc.on('error',err=>{
      if(finished)return
      finished=true
      clearTimeout(timer)
      signal?.removeEventListener('abort',onAbort)
      reject(Error('无法启动终端进程：'+err.message))
    })
    proc.on('close',code=>{
      if(finished)return
      finished=true
      clearTimeout(timer)
      signal?.removeEventListener('abort',onAbort)
      resolveDone({code:code??0,durationMs:Date.now()-started,stdout:outBuf,stderr:errBuf,truncated})
    })
  })
}
