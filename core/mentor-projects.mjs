import {existsSync,lstatSync,mkdirSync,readFileSync,writeFileSync,realpathSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,resolve,relative} from 'node:path'
import {randomUUID} from 'node:crypto'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {home} from './paths.mjs'
import {withCodex} from './codex-pipe.mjs'

export const deskName='EdgeLab 导师'
export const deskRoot=resolve(process.env.EDGELAB_MENTOR_ROOT||(process.env.EDGELAB_HOME?join(home,'mentor-workspace'):join(homedir(),'Documents',deskName)))
export const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s)
const localId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{5,96}$/.test(s)
const locations=join(homedir(),'.gemini/config/projects')
const meta=join(home,'mentor-native.json')
const same=(p,q)=>typeof p==='string'&&typeof q==='string'&&!!p&&!!q&&!relative(resolve(p),resolve(q))
export function deskBinding(){
  if(!existsSync(meta))return {name:deskName}
  const r=JSON.parse(readFileSync(meta,'utf8'))
  if(!uuid(r.key)||!same(r.root,deskRoot)||r.gemini&&!uuid(r.gemini)||r.codex&&!localId(r.codex))throw Error('导师专用目录或项目配置发生变化，请重新核对。')
  return r
}
function prepare(dir){
  mkdirSync(dir,{recursive:true})
  if(lstatSync(dir).isSymbolicLink()||!same(realpathSync.native(dir),dir))throw Error('导师目录必须是独立的本机文件夹。')
}
function verifyAg(id,cwd){
  if(!uuid(id))throw Error('还没有关联本机 Antigravity 项目。')
  const file=join(locations,id+'.json')
  if(!existsSync(file)||lstatSync(file).isSymbolicLink()||lstatSync(file).size>80000)throw Error('Antigravity 项目已移动或删除，请先检查桌面端。')
  const doc=JSON.parse(readFileSync(file,'utf8'))
  const resources=doc.projectResources?.resources
  if(doc.id!==id||resources?.length!==1||!resources[0].folderUri||!same(fileURLToPath(resources[0].folderUri),cwd))
    throw Error('Antigravity 项目已经更换工作区，已暂停连接。')
  return doc
}
function newAgProject(cwd,name,id){
  // Only create a new, UUID-owned local configuration. Do not edit existing desktop files.
  if(!existsSync(locations)||lstatSync(locations).isSymbolicLink())throw Error('请先在 Antigravity 中建立本机项目。')
  const file=join(locations,id+'.json')
  const folderUri=pathToFileURL(cwd).href.replace(/^file:\/\/\/([a-z]):/i,(_,drive)=>'file:///'+drive.toLowerCase()+'%3A')
  const profile={id,name,projectResources:{resources:[{folderUri}]},permissionGrants:{v2Migrated:true},settings:{},isWorkspaceOnly:false}
  writeFileSync(file,JSON.stringify(profile,null,2)+'\n',{flag:'wx',mode:0o600})
  return verifyAg(id,cwd).id
}
function validateCodex(project,key,cwd){
  if(!project||!localId(project.id)||project.metadata?.edgelab!==key||
     project.roots?.length!==1||!same(project.roots[0].path,cwd))throw Error('Codex 项目和导师专用目录不匹配，请检查桌面端。')
  return project.id
}
async function createCodex(exe,cwd,name,key,signal){
  return withCodex(exe,async send=>{
    const {project}=await send('project/create',{name,roots:[{path:cwd}],idempotencyKey:key,metadata:{edgelab:key}})
    return validateCodex(project,key,cwd)
  },{cwd,signal})
}
// Only called by tools/mentor-setup.mjs on the user's machine. Never accept root paths or external IDs over HTTP.
export async function setupDesk({exe,gemini,createGemini=false}){
  if(process.env.EDGELAB_NO_MENTOR_SYNC==='1')throw Error('测试环境已禁用本机项目。')
  prepare(deskRoot)
  prepare(home)
  const r=deskBinding()
  if(!r.key){
    Object.assign(r,{key:randomUUID(),root:deskRoot})
    writeFileSync(meta,JSON.stringify(r,null,2),{flag:'wx'})
  }
  if(gemini){
    if(r.gemini&&r.gemini!==gemini)throw Error('已有专属项目，请保留原关联。')
    r.gemini=verifyAg(gemini,deskRoot).id
  }else if(createGemini&&!r.gemini)r.gemini=newAgProject(deskRoot,deskName,randomUUID())
  if(exe&&!r.codex)r.codex=await createCodex(exe,deskRoot,deskName,r.key)
  const {atomic}=await import('./store.mjs')
  atomic(meta,JSON.stringify(r,null,2),true)
  return {codex:!!r.codex,gemini:!!r.gemini}
}
const bindKey=provider=>provider==='chatgpt'?'codex':provider
export async function createDedicated(project,session,signal){
  const {id,name,provider}=project
  const bKey=bindKey(provider)
  if(!uuid(id)||!deskBinding()[bKey]||process.env.EDGELAB_NO_MENTOR_SYNC==='1')throw Error('请先连接导师专用项目。')
  const cwd=join(deskRoot,id)
  prepare(deskRoot);prepare(cwd)
  const label='EdgeLab · '+name
  if(bKey==='codex')return createCodex(session.exe,cwd,label,id,signal)
  // Follow the local project format only after validating the existing, user-bound project on this machine.
  verifyAg(deskBinding().gemini,deskRoot)
  return newAgProject(cwd,label,id)
}
export function targetOf(project){
  const r=deskBinding(),bKey=bindKey(project.provider)
  if(!uuid(project.id)||!r[bKey])throw Error('请先完成本机导师项目的关联。')
  const cwd=project.nativeId?join(deskRoot,project.id):deskRoot
  if(!existsSync(cwd)||!same(realpathSync.native(cwd),cwd)||lstatSync(cwd).isSymbolicLink())throw Error('导师专用目录已变化，请检查项目。')
  const id=project.nativeId||r[bKey],key=project.nativeId?project.id:r.key
  if(project.provider==='gemini'){
    if(project.nativeId&&id!==project.id)throw Error('项目关联异常。')
    verifyAg(id,cwd)
  }
  return {id,key,cwd}
}
export async function verifyCodex(send,{id,key,cwd},threadId){
  if(!localId(id))throw Error('未关联 Codex 项目。')
  const r=await send('project/read',{projectId:id})
  if(validateCodex(r?.project,key,cwd)!==id)throw Error('Codex 项目已变化。')
  if(threadId){
    if(!uuid(threadId))throw Error('对话标识无效。')
    const {thread}=await send('thread/read',{threadId,includeTurns:false})
    if(thread.projectId!==id||!same(thread.cwd,cwd)||thread.id!==threadId)throw Error('这条对话已移出专用项目，已暂停续聊。')
  }
}
