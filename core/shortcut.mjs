import {chmodSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {basename,join,resolve} from 'node:path'
import {capture} from './child.mjs'
import {root,shell} from './paths.mjs'

function safeDir(customDir){
  if(customDir)return resolve(customDir)
  if(process.env.EDGELAB_SHORTCUT_DIR)return resolve(process.env.EDGELAB_SHORTCUT_DIR)
  return join(homedir(),'Desktop')
}

export async function createDesktopShortcut({desktopDir}={}){
  if(process.platform==='win32'){
    const ps=shell||join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
    const script=join(root,'tools','launch.ps1')
    if(!existsSync(script))throw Error('未找到 tools/launch.ps1 启动脚本。')
    const args=['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script,'-InstallShortcut']
    if(desktopDir||process.env.EDGELAB_SHORTCUT_DIR){
      args.push('-ShortcutDir',safeDir(desktopDir))
    }
    const r=await capture(ps,args,'',{cwd:root,timeout:15000})
    if(r.code){
      const msg=(r.err||r.output||'').trim()
      throw Error(msg||'创建桌面快捷方式失败，请检查桌面目录权限。')
    }
    const linkPath=r.output.trim().split(/\r?\n/).filter(Boolean).pop()||''
    return {ok:true,platform:'win32',path:linkPath,name:basename(linkPath||'EdgeLab.lnk')}
  }

  const desktop=safeDir(desktopDir)
  mkdirSync(desktop,{recursive:true})
  const port=Number(process.env.EDGELAB_PORT||17640)

  if(process.platform==='darwin'){
    const file=join(desktop,'EdgeLab.command')
    const content=[
      '#!/usr/bin/env bash',
      `cd ${JSON.stringify(root)} || exit 1`,
      `PORT="${port}"`,
      'if ! curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1; then',
      '  nohup node server.mjs > .local/service.log 2> .local/service-error.log </dev/null &',
      '  for _ in $(seq 1 25); do',
      '    sleep 0.25',
      '    curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1 && break',
      '  done',
      'fi',
      'open "http://127.0.0.1:${PORT}/"',
      ''
    ].join('\n')
    writeFileSync(file,content,'utf8')
    chmodSync(file,0o755)
    return {ok:true,platform:'darwin',path:file,name:basename(file)}
  }

  const launcher=join(root,'.local','edgelab-launch.sh')
  mkdirSync(join(root,'.local'),{recursive:true})
  const launchBody=[
    '#!/usr/bin/env bash',
    `cd ${JSON.stringify(root)} || exit 1`,
    `PORT="${port}"`,
    'if ! curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1; then',
    '  nohup node server.mjs > .local/service.log 2> .local/service-error.log </dev/null &',
    '  for _ in $(seq 1 25); do',
    '    sleep 0.25',
    '    curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1 && break',
    '  done',
    'fi',
    'xdg-open "http://127.0.0.1:${PORT}/" >/dev/null 2>&1 || true',
    ''
  ].join('\n')
  writeFileSync(launcher,launchBody,'utf8')
  chmodSync(launcher,0o755)

  const iconPath=join(root,'assets','EdgeLab.ico')
  const desktopEntry=[
    '[Desktop Entry]',
    'Type=Application',
    'Name=EdgeLab',
    'Comment=EdgeLab 多工科实训、源码精读、实验台与论文工作台',
    `Exec=${launcher}`,
    `Path=${root}`,
    existsSync(iconPath)?`Icon=${iconPath}`:'Icon=utilities-terminal',
    'Terminal=false',
    'Categories=Development;Education;Science;',
    ''
  ].join('\n')
  const file=join(desktop,'EdgeLab.desktop')
  writeFileSync(file,desktopEntry,'utf8')
  chmodSync(file,0o755)
  try{
    const appsDir=join(homedir(),'.local','share','applications')
    mkdirSync(appsDir,{recursive:true})
    const appEntry=join(appsDir,'edgelab.desktop')
    writeFileSync(appEntry,desktopEntry,'utf8')
    chmodSync(appEntry,0o755)
  }catch{/* ignore optional menu entry */}
  return {ok:true,platform:process.platform,path:file,name:basename(file)}
}
