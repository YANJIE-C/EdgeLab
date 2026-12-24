import {spawn,execFile} from 'node:child_process'
import {existsSync,lstatSync,mkdirSync,readdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {homedir} from 'node:os'
import {dirname,extname,join,resolve,sep} from 'node:path'
import {childEnv,practice,shell as pwsh} from './paths.mjs'

const SKIP_DIRS=new Set(['.git','node_modules','__pycache__','.venv','venv','.mypy_cache','.pytest_cache','.cache','dist','build','.next'])
const MAX_BYTES=512*1024
const MAX_ENTRIES=420
const MAX_DEPTH=4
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
  if(!clean||!/^[a-zA-Z0-9][a-zA-Z0-9._@:-]{0,119}$/.test(clean))throw Error('请输入合法的 SSH 主机别名或 user@host，例如 lab-4090 或 ubuntu@10.0.0.8。')
  return clean
}

function validatePort(port){
  if(port===undefined||port===null||port==='')return 22
  const n=Number(port)
  if(!Number.isInteger(n)||n<1||n>65535)throw Error('SSH 端口需为 1–65535 的整数。')
  return n
}

function validateRel(rel,allowEmpty=false){
  if(rel===undefined||rel===null||rel===''){
    if(allowEmpty)return ''
    throw Error('请先选择目标文件。')
  }
  const clean=String(rel).replaceAll('\\','/').replace(/^\/+|\/+$/g,'')
  if(!clean&&allowEmpty)return ''
  if(!clean||clean.length>320||clean.includes('\0')||clean.includes('\n')||clean.includes('\r'))throw Error('文件路径无效。')
  const parts=clean.split('/')
  if(parts.some(p=>!p||p==='.'||p==='..'))throw Error('不允许越界路径（..）。')
  return clean
}

function validateRemoteRoot(raw){
  const clean=String(raw||'~').trim()||'~'
  if(clean.length>260||/[\0\r\n]/.test(clean))throw Error('远程目录路径无效。')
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
  const st=lstatSync(target)
  if(!st.isDirectory()||st.isSymbolicLink())throw Error('请选择有效的本机普通文件夹。')
  return target
}

function resolveLocalTarget(rootDir,rel,mustExist=true){
  const clean=validateRel(rel,false)
  const full=resolve(rootDir,clean)
  const prefix=rootDir.endsWith(sep)?rootDir:rootDir+sep
  if(full!==rootDir&&!full.startsWith(prefix))throw Error('文件路径超出所选工作目录。')
  if(mustExist){
    if(!existsSync(full))throw Error('目标文件不存在，请刷新文件树。')
    const st=lstatSync(full)
    if(st.isSymbolicLink()||!st.isFile())throw Error('仅支持读取普通文本文件。')
  }
  return {full,clean}
}

export function listHosts(){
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
  return {
    hosts:hosts.slice(0,40),
    sshAvailable:existsSync(sshExe),
    defaultLocalRoot:defaultLocalRoot()
  }
}

function sshBaseArgs(host,port){
  return [
    '-o','BatchMode=yes',
    '-o','ConnectTimeout=10',
    '-o','ServerAliveInterval=15',
    '-o','StrictHostKeyChecking=accept-new',
    '-p',String(port),
    '--',host
  ]
}

function execSsh(host,port,remoteScript,stdinText='',timeout=25000){
  return new Promise((resolveDone,reject)=>{
    const sshExe=findSsh()
    const proc=execFile(sshExe,[...sshBaseArgs(host,port),remoteScript],{
      windowsHide:true,timeout,maxBuffer:4*1024*1024,env:childEnv()
    },(err,stdout,stderr)=>{
      if(err){
        const tail=(stderr||stdout||err.message||'').trim().split(/\r?\n/).filter(Boolean).slice(-2).join(' · ')
        return reject(Error('SSH 连接或执行失败：'+(tail||'请检查主机别名、密钥免密登录与网络。')))
      }
      resolveDone({stdout:stdout||'',stderr:stderr||''})
    })
    proc.stdin.on('error',()=>{})
    proc.stdin.end(stdinText)
  })
}

const b64=s=>Buffer.from(String(s),'utf8').toString('base64')

export async function listTree(p){
  assertEnabled()
  const mode=p.mode==='ssh'?'ssh':'local'
  if(mode==='local'){
    const rootDir=resolveLocalRoot(p.localRoot)
    const entries=[]
    let truncated=false
    function walk(dir,rel,depth){
      if(depth>MAX_DEPTH||entries.length>=MAX_ENTRIES){truncated=true;return}
      let names
      try{names=readdirSync(dir).sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}))}
      catch{return}
      const folders=[],files=[]
      for(const name of names){
        if(SKIP_DIRS.has(name)||name==='.'||name==='..')continue
        const full=join(dir,name)
        let st
        try{st=lstatSync(full)}catch{continue}
        if(st.isSymbolicLink())continue
        const item={path:rel?rel+'/'+name:name,name,folder:st.isDirectory(),size:st.isFile()?st.size:0,mtime:Math.round(st.mtimeMs)}
        if(item.folder)folders.push({item,full})
        else if(st.isFile())files.push(item)
      }
      for(const {item,full} of folders){
        if(entries.length>=MAX_ENTRIES){truncated=true;return}
        entries.push(item)
        walk(full,item.path,depth+1)
      }
      for(const item of files){
        if(entries.length>=MAX_ENTRIES){truncated=true;return}
        entries.push(item)
      }
    }
    walk(rootDir,'',1)
    return {mode:'local',root:rootDir,entries,truncated}
  }

  const host=validateHost(p.sshHost)
  const port=validatePort(p.sshPort)
  const remoteRoot=validateRemoteRoot(p.remoteRoot)
  const pyCode=`import os,json,base64
raw=base64.b64decode("${b64(remoteRoot)}").decode("utf-8")
root=os.path.abspath(os.path.expanduser(raw))
if not os.path.isdir(root):
    raise SystemExit("DIR_NOT_FOUND:"+root)
skip=${JSON.stringify([...SKIP_DIRS])}
entries=[]
truncated=False
def walk(cur,rel,depth):
    global truncated
    if depth>${MAX_DEPTH} or len(entries)>=${MAX_ENTRIES}:
        truncated=True
        return
    try:
        names=sorted(os.listdir(cur))
    except Exception:
        return
    dirs,files=[],[]
    for name in names:
        if name in skip or name in (".",".."):
            continue
        full=os.path.join(cur,name)
        try:
            st=os.lstat(full)
        except Exception:
            continue
        if os.path.islink(full):
            continue
        is_dir=os.path.isdir(full)
        rel_p=(rel+"/"+name) if rel else name
        item={"path":rel_p,"name":name,"folder":is_dir,"size":0 if is_dir else int(st.st_size),"mtime":int(st.st_mtime*1000)}
        (dirs if is_dir else files).append((item,full))
    for item,full in dirs:
        if len(entries)>=${MAX_ENTRIES}:
            truncated=True;return
        entries.append(item)
        walk(full,item["path"],depth+1)
    for item,_ in files:
        if len(entries)>=${MAX_ENTRIES}:
            truncated=True;return
        entries.append(item)
walk(root,"",1)
print(json.dumps({"root":root,"entries":entries,"truncated":truncated},ensure_ascii=False))
`
  const script=`python3 -c 'import base64;exec(base64.b64decode("${b64(pyCode)}").decode())'`
  const {stdout}=await execSsh(host,port,script,'',22000)
  let parsed
  try{parsed=JSON.parse(stdout.trim())}
  catch{throw Error('远程目录读取失败，请确认服务器已安装 python3 且目标目录存在。')}
  return {mode:'ssh',host,port,root:parsed.root,entries:parsed.entries||[],truncated:Boolean(parsed.truncated)}
}

export async function readTargetFile(p){
  assertEnabled()
  const mode=p.mode==='ssh'?'ssh':'local'
  if(mode==='local'){
    const rootDir=resolveLocalRoot(p.localRoot)
    const {full,clean}=resolveLocalTarget(rootDir,p.path,true)
    const st=lstatSync(full)
    if(st.size>MAX_BYTES)throw Error('仅支持在内置编辑器查看 512 KiB 以内的文本文件。')
    const bytes=readFileSync(full)
    let code
    try{code=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
    catch{throw Error('该文件不是 UTF-8 文本文件（可能是二进制或图像）。')}
    if(code.includes('\0'))throw Error('该文件包含二进制内容，无法直接编辑。')
    return {path:clean,code:code.replace(/^\uFEFF/,'').replaceAll('\r\n','\n'),size:st.size,ext:extname(clean).slice(1).toLowerCase()}
  }

  const host=validateHost(p.sshHost)
  const port=validatePort(p.sshPort)
  const remoteRoot=validateRemoteRoot(p.remoteRoot)
  const clean=validateRel(p.path,false)
  const pyCode=`import os,base64,json
root=os.path.abspath(os.path.expanduser(base64.b64decode("${b64(remoteRoot)}").decode()))
rel=base64.b64decode("${b64(clean)}").decode()
full=os.path.abspath(os.path.join(root,rel))
if not (full==root or full.startswith(root+os.sep)):
    raise SystemExit("OUT_OF_ROOT")
if not os.path.isfile(full) or os.path.islink(full):
    raise SystemExit("NOT_FILE")
st=os.stat(full)
if st.st_size>${MAX_BYTES}:
    raise SystemExit("TOO_LARGE")
data=open(full,"rb").read()
print(json.dumps({"size":int(st.st_size),"b64":base64.b64encode(data).decode("ascii")}))
`
  const script=`python3 -c 'import base64;exec(base64.b64decode("${b64(pyCode)}").decode())'`
  const {stdout}=await execSsh(host,port,script,'',22000)
  const parsed=JSON.parse(stdout.trim())
  const bytes=Buffer.from(parsed.b64,'base64')
  let code
  try{code=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
  catch{throw Error('远程文件不是 UTF-8 文本文件。')}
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

  const host=validateHost(p.sshHost)
  const port=validatePort(p.sshPort)
  const remoteRoot=validateRemoteRoot(p.remoteRoot)
  const clean=validateRel(p.path,false)
  const pyCode=`import os,sys,base64,json
root=os.path.abspath(os.path.expanduser(base64.b64decode("${b64(remoteRoot)}").decode()))
rel=base64.b64decode("${b64(clean)}").decode()
full=os.path.abspath(os.path.join(root,rel))
if not (full==root or full.startswith(root+os.sep)):
    raise SystemExit("OUT_OF_ROOT")
os.makedirs(os.path.dirname(full),exist_ok=True)
raw=base64.b64decode(sys.stdin.read().strip())
tmp=full+".edgelab.tmp"
with open(tmp,"wb") as f:
    f.write(raw)
os.replace(tmp,full)
print(json.dumps({"ok":True,"size":len(raw)}))
`
  const script=`python3 -c 'import base64;exec(base64.b64decode("${b64(pyCode)}").decode())'`
  const {stdout}=await execSsh(host,port,script,b64(code),25000)
  const parsed=JSON.parse(stdout.trim())
  return {ok:true,path:clean,size:parsed.size}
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

  let exe,args,cwd
  if(mode==='local'){
    cwd=resolveLocalRoot(p.localRoot)
    const sh=findLocalShell()
    exe=sh.exe
    args=sh.args(command)
  }else{
    const host=validateHost(p.sshHost)
    const port=validatePort(p.sshPort)
    const remoteRoot=validateRemoteRoot(p.remoteRoot)
    const pyExec=`import os,sys,base64,subprocess
root=os.path.abspath(os.path.expanduser(base64.b64decode("${b64(remoteRoot)}").decode()))
cmd=base64.b64decode("${b64(command)}").decode()
if not os.path.isdir(root):
    sys.stderr.write("目录不存在: "+root+"\\n");sys.exit(2)
os.chdir(root)
p=subprocess.run(cmd,shell=True)
sys.exit(p.returncode)
`
    exe=findSsh()
    args=[...sshBaseArgs(host,port),`python3 -c 'import base64;exec(base64.b64decode("${b64(pyExec)}").decode())'`]
    cwd=practice
  }

  return new Promise((resolveDone,reject)=>{
    const proc=spawn(exe,args,{cwd,windowsHide:true,env:childEnv(),stdio:['ignore','pipe','pipe']})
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
