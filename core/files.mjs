import {existsSync,readdirSync,lstatSync,readFileSync,writeFileSync,mkdirSync,renameSync,unlinkSync} from 'node:fs'
import {join,extname,resolve,sep} from 'node:path'
import {randomUUID} from 'node:crypto'
import {home,practice,vscode} from './paths.mjs'
import {atomic,digest} from './store.mjs'
import {workspace,launchEditor} from './vscode.mjs'
import {runFile} from './compiler.mjs'

const root=join(practice,'我的代码')
const trash=join(home,'code-trash')
const history=join(home,'code-versions')
const allowed=new Set('cpp c cc cxx h hh hpp cu cuh py js ts rs go java json md txt yaml yml cmake'.split(' '))
const limit=512*1024
const invalid=(reason='路径无效，请在“我的代码”中操作。')=>{throw Error(reason)}
const kind=path=>extname(path).slice(1).toLowerCase()
const matchName=name=>typeof name==='string'&&name.length>0&&name.length<=100&&name.trim()===name&&
  !/^[.]|[.]$|[<>:"/\\|?*\u0000-\u001f\u007f]/.test(name)&&!/^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|clock\$|conin\$|conout\$)(?:\s*\.|$)/i.test(name)
function ensure(dir){
  if(!existsSync(dir))mkdirSync(dir,{recursive:true})
  const st=lstatSync(dir)
  if(!st.isDirectory()||st.isSymbolicLink())invalid('代码库不接受目录链接。')
}
function assertFile(name){
  if(!allowed.has(kind(name)))invalid('文件需要代码或文本扩展名，例如 .cpp、.cu、.py、.md、.json。')
}
function safeStat(path){
  const st=lstatSync(path,{bigint:true})
  if(st.isSymbolicLink()||(!st.isDirectory()&&(!st.isFile()||st.nlink!==1n)))invalid('链接或特殊文件不可操作。')
  return st
}
function locate(relative,allowRoot=false){
  if(allowRoot&&relative==='')return root
  if(typeof relative!=='string'||relative.length>190||!relative)invalid()
  const parts=relative.split('/')
  if(parts.length>14||parts.some(n=>!matchName(n)))invalid('请使用有效的相对路径，最多 14 层。')
  let path=root
  for(const part of parts){
    path=join(path,part)
    if(!existsSync(path))invalid('文件或文件夹已移动，请刷新代码库。')
    const st=safeStat(path)
    if(st.isFile())assertFile(part)
  }
  return path
}
function stamp(st){
  return digest([st.ino,st.mtimeNs,st.ctimeNs,st.size].join('|'))
}
function verify(path,rev) {
  const meta=safeStat(path)
  if(!rev||rev!==stamp(meta))invalid('此文件或目录已有新的改动，请刷新后再操作。')
  return meta
}
function target(parent,name,directory,except='') {
  if(!matchName(name))invalid('请输入 1 至 100 字的有效名称，不要包含路径、隐藏文件前缀或系统保留字。')
  if(!directory)assertFile(name)
  const folder=locate(parent,true)
  if(!safeStat(folder).isDirectory())invalid('请选择一个文件夹。')
  const path=join(folder,name),relative=[parent,name].filter(Boolean).join('/')
  if(relative.length>190||relative.split('/').length>14)invalid('路径太长，请减少层数或缩短名称。')
  const same=readdirSync(folder).find(n=>n.toLowerCase()===name.toLowerCase())
  if(same && join(folder,same)!==except)invalid('这个文件夹已有同名项目，请换一个名称。')
  return {path,relative}
}
function ensureSupportedTree(path,to=''){
  if(!safeStat(path).isDirectory())return
  let n=0
  function walk(dir,dest) {
    for(const name of readdirSync(dir)){
      if(++n>6000||!matchName(name))invalid('目录中有隐藏、特殊或过多文件。请用 VS Code 整理后再操作。')
      const st=safeStat(join(dir,name))
      const d=dest+'/'+name
      if(to&&(d.length>190||d.split('/').length>14))invalid('移动后的路径太长，请缩短名称或层数。')
      if(st.isDirectory())walk(join(dir,name),d)
      else assertFile(name)
    }
  }
  walk(path,to)
}
function textOk(s) {
  if(typeof s!=='string'||s.includes('\0')||Buffer.byteLength(s)>limit)invalid('请选择 512 KiB 以内的 UTF-8 纯文本。')
}
function readDoc(path,rel){
  const s=safeStat(path)
  if(!s.isFile()||s.size>BigInt(limit))invalid('内置编辑器支持 512 KiB 以内的文本文件。')
  const bytes=readFileSync(path)
  let raw
  try{raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
  catch{invalid('无法按 UTF-8 解码。请先在 VS Code 中转为 UTF-8。')}
  textOk(raw)
  return {path:rel,code:raw.replace(/^\uFEFF/,'').replaceAll('\r\n','\n'),bom:raw.charCodeAt(0)===0xfeff,
    eol:raw.includes('\r\n')?'CRLF':'LF',rev:stamp(s),modified:Number(s.mtimeMs)}
}
function bin() {
  return readdirSync(trash).filter(id=>/^[\da-f-]{36}$/.test(id)).flatMap(id=>{
    try{
      const folder=join(trash,id)
      const data=join(folder,'info.json'),body=join(folder,'content')
      if(!safeStat(folder).isDirectory()||!existsSync(body)||!safeStat(data).isFile())return []
      const {path,at}=JSON.parse(readFileSync(data,'utf8'))
      if(typeof path!=='string'||path.split('/').some(n=>!matchName(n)))return []
      return [{path,at,id,folder:safeStat(body).isDirectory()}]
    }catch{return []}
  }).sort((a,b)=>b.at-a.at)
}
function list(query=''){
  const q=String(query).trim().slice(0,150).toLowerCase()
  const rows=[]
  let skipped=0,budget=24*1024*1024,cut=false
  function visit(dir,rel,depth){
    const names=readdirSync(dir).sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}))
    for(const name of names){
      if(rows.length>=6000){cut=true;return}
      const path=join(dir,name),key=rel?rel+'/'+name:name
      try {
        if(depth>14||key.length>190||!matchName(name)){skipped++;continue}
        const s=safeStat(path),folder=s.isDirectory()
        if(!folder&&!allowed.has(kind(name))){skipped++;continue}
        const row={path:key,name,folder,rev:stamp(s),size:Number(s.size),modified:Number(s.mtimeMs)}
        if(!q||key.toLowerCase().includes(q))rows.push(row)
        else if(!folder&&row.size<=limit&&budget>=row.size){
          budget-=row.size
          const code=readDoc(path,key).code
          const pos=code.toLowerCase().indexOf(q)
          if(pos>=0){
            row.line=code.slice(0,pos).split('\n').length
            row.snippet=code.split('\n')[row.line-1]?.trim().slice(0,135)
            rows.push(row)
          }
        }else if(!folder)cut=true
        if(folder)visit(path,key,depth+1)
      }catch{skipped++}
    }
  }
  visit(root,'',1)
  return {rows,trash:bin(),skipped,cut}
}
function versionsFolder(rel){
  ensure(history)
  const dir=join(history,digest(rel))
  ensure(dir)
  return dir
}
function versions(rel){
  const dir=versionsFolder(rel)
  return readdirSync(dir).filter(f=>/^\d{13}-[\da-f]{24}\.json$/.test(f)).sort().reverse().filter(f=>safeStat(join(dir,f)).isFile())
}
function checkpoint(doc){
  const dir=versionsFolder(doc.path)
  const prev=versions(doc.path)
  if(prev.length&&prev[0].includes(digest(doc.code)))return
  const file=join(dir,Date.now()+'-'+digest(doc.code)+'.json')
  atomic(file,JSON.stringify({code:doc.code}))
  for(const f of prev.slice(24))unlinkSync(join(dir,f))
}
export async function codeFiles(p) {
  ensure(practice)
  ensure(root)
  ensure(trash)
  if(p.op==='list')return list(p.query)
  if(p.op==='create'){
    const directory=p.folder===true
    const {path,relative}=target(p.parent,p.name,directory)
    if(directory)mkdirSync(path)
    else {textOk(p.code??'');writeFileSync(path,p.code??'',{flag:'wx'})}
    return {path:relative}
  }
  if(p.op==='restore'){
    const entry=bin().find(e=>e.id===p.id)
    if(!entry)invalid('回收站中找不到这项内容。')
    const original=entry.path.split('/'),name=original.pop()
    const dest=target(p.parent??original.join('/'),p.name??name,entry.folder)
    const body=join(trash,entry.id,'content')
    ensureSupportedTree(body,dest.relative)
    renameSync(body,dest.path)
    return {path:dest.relative}
  }
  const path=locate(p.path)
  if(p.op==='move'||p.op==='trash'){
    const directory=verify(path,p.rev).isDirectory()
    if(p.op==='trash'){
      if(!p.confirmed)invalid('请先确认移到回收站。')
      ensureSupportedTree(path)
      const id=randomUUID(),dir=join(trash,id)
      mkdirSync(dir)
      atomic(join(dir,'info.json'),JSON.stringify({path:p.path,at:Date.now()}))
      renameSync(path,join(dir,'content'))
      return {id}
    }
    if(!p.name||typeof p.parent!=='string')invalid()
    const dest=target(p.parent,p.name,directory,path)
    if(directory && resolve(dest.path).toLowerCase().startsWith(resolve(path).toLowerCase()+sep))invalid('不能移动到自己或子文件夹内。')
    ensureSupportedTree(path,dest.relative)
    if(dest.path!==path)renameSync(path,dest.path)
    return {path:dest.relative}
  }
  if(p.op==='vs'){
    if(!safeStat(path).isFile())invalid()
    return launchEditor(vscode,[workspace,'--goto',path+':'+Math.min(99999,Math.max(1,parseInt(p.line)||1))+':1'])
  }
  const doc=readDoc(path,p.path)
  if(p.op==='read')return doc
  if(p.op==='versions')return {versions:versions(p.path).map(id=>({at:Number(id.slice(0,13)),id}))}
  if(p.op==='version'){
    if(!versions(p.path).includes(p.id))invalid('找不到这个历史版本。')
    return JSON.parse(readFileSync(join(versionsFolder(p.path),p.id),'utf8'))
  }
  if(p.op==='save'){
    textOk(p.code)
    if(p.code===doc.code)return doc
    if(p.rev!==doc.rev)return {...doc,conflict:true}
    checkpoint(doc)
    verify(path,p.rev)
    const text=(doc.bom?'\uFEFF':'')+(doc.eol==='CRLF'?p.code.replace(/\r?\n/g,'\r\n'):p.code)
    atomic(path,text)
    return readDoc(path,p.path)
  }
  if(p.op==='run'){
    if(!['c','cc','cpp','cxx'].includes(kind(path)))invalid('内置运行支持含 main 的单文件 C++17。')
    verify(path,p.rev)
    return {rev:doc.rev,result:await runFile(doc.code,p.stdin||'')}
  }
  invalid('未知代码库操作。')
}
