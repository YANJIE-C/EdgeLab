import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home} from './paths.mjs'
import {atomic} from './store.mjs'

const MAX_BYTES=24000
const SAFE_ID=/^[a-zA-Z0-9_-]{1,64}$/

function memDir(){
  const dir=join(home,'project-memory')
  mkdirSync(dir,{recursive:true})
  return dir
}

export function validMemoryKey(key){
  return typeof key==='string'&&SAFE_ID.test(key)
}

function fileFor(key){
  if(!validMemoryKey(key))throw Error('无效的项目记忆标识。')
  return join(memDir(),key+'.md')
}

export function readProjectMemory(key){
  if(!validMemoryKey(key))return ''
  const file=join(home,'project-memory',key+'.md')
  if(!existsSync(file))return ''
  try{
    return readFileSync(file,'utf8').slice(0,MAX_BYTES)
  }catch{
    return ''
  }
}

export function writeProjectMemory(key,content=''){
  const file=fileFor(key)
  const text=String(content||'').slice(0,MAX_BYTES)
  atomic(file,text)
  return {ok:true,projectId:key,path:file,content:text,length:text.length}
}

export function appendProjectMemory(key,note='',heading=''){
  const clean=String(note||'').trim()
  if(!clean)throw Error('请提供要写入项目记忆的内容。')
  const cur=readProjectMemory(key).trim()
  const stamp=new Date().toISOString().slice(0,16).replace('T',' ')
  const block=heading
    ?`\n\n### ${String(heading).trim().slice(0,80)}（${stamp}）\n${clean}`
    :`\n\n- [${stamp}] ${clean}`
  const next=(cur?(cur+block):('# 项目记忆\n'+block.trimStart())).slice(0,MAX_BYTES)
  return writeProjectMemory(key,next)
}

export function handleProjectMemory(p={}){
  const op=p.op||'read'
  const key=p.projectId||p.workspaceKey
  if(!validMemoryKey(key))throw Error('无效的项目标识。')
  if(op==='read'){
    const content=readProjectMemory(key)
    return {ok:true,projectId:key,content,length:content.length,exists:Boolean(content)}
  }
  if(op==='write')return writeProjectMemory(key,p.content||'')
  if(op==='append')return appendProjectMemory(key,p.note||p.content||'',p.heading||'')
  throw Error('不支持的项目记忆操作。')
}
