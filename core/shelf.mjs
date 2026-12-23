import {createHash,randomBytes} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,lstatSync} from 'node:fs'
import {join} from 'node:path'
import {home} from './paths.mjs'
import {importZotero} from './bridge.mjs'
import {atomic} from './store.mjs'

const file = join(home,'library.json')
const directory = join(home,'documents')
const readFile = () => {
  if (!existsSync(file)) return {rev:0,folders:[],members:{},items:[]}
  try {
    const v = JSON.parse(readFileSync(file,'utf8'))
    if (!Number.isSafeInteger(v.rev) || !Array.isArray(v.folders)||!Array.isArray(v.items)||!v.members) throw Error()
    return v
  } catch {throw Error('本地文库格式异常，已停止写入。请检查 library.json 和备份文件。')}
}
const guard = (ok,reason='文库操作无效。') => { if (!ok) throw Error(reason) }
const keyFor = kind => kind+randomBytes(5).toString('hex').toUpperCase()
function text(s,limit,allowEmpty=true) {
  guard(typeof s==='string' && s.trim().length<=limit && !s.includes('\0'),'文本超长或包含无效字符。')
  guard(allowEmpty||s.trim(),'请输入标题。')
  return s.trim()
}
function metadata(input) {
  guard(input && typeof input==='object')
  const data={title:text(input.title,1000,false)}
  for (const [k,limit] of Object.entries({authors:1200,date:100,venue:500,abstract:20000,doi:500})) data[k]=text(input[k]??'',limit)
  guard(!input.tags || Array.isArray(input.tags) && input.tags.length<=150,'最多可添加 150 个标签。')
  data.tags=[...new Set((input.tags||[]).map(s=>text(s,180,false)))]
  return data
}
function folder(db,key,deleted=false) {
  const f = db.folders.find(f=>f.key===key && !!f.deleted===deleted)
  guard(f,'未找到这个本地分类，请刷新后再试。')
  return f
}
function localItem(db,key,deleted=false) {
  const item = db.items.find(i=>i.key===key && !!i.deleted===deleted)
  guard(item,'只能对自己创建或导入的 EdgeLab 文献进行此操作。')
  return item
}
function assertFolder(db,title,parent,key) {
  let active=parent
  const path=new Set()
  while(active) {
    guard(active!==key&&!path.has(active),'分类不能移动到自身或子分类。')
    path.add(active)
    active=folder(db,active).parent
  }
  guard(path.size<16,'最多支持 16 层分类。')
  guard(!db.folders.some(f=>f.key!==key&&!f.deleted&&f.parent===parent&&f.title.toLowerCase()===title.toLowerCase()),'同一层已有同名分类。')
}
const entry=(i,kind)=>({key:i.key,title:i.title,deleted:i.deleted,kind,scope:'local'})
export function withLocalShelf(source) {
  const db=readFile()
  const live=db.folders.filter(f=>!f.deleted)
  const ids=new Set(live.map(f=>f.key))
  const trash=[
    ...db.folders.filter(f=>f.deleted).map(f=>entry(f,'collection')),
    ...db.items.filter(i=>i.deleted).map(i=>entry(i,'item')),
    ...db.items.filter(i=>!i.deleted).flatMap(i=>i.pdfs.filter(pdf=>pdf.deleted).map(pdf=>({...entry(pdf,'attachment'),owner:i.key})))
  ].sort((a,b)=>b.deleted-a.deleted)
  const items=[...source.items,...db.items.filter(i=>!i.deleted)].map(i=>({...i,
    pdfs:i.pdfs.filter(pdf=>!pdf.deleted).map(({key,title})=>({key,title})),
    localFolders:(db.members[i.key]||[]).filter(k=>ids.has(k))
  }))
  return {...source,items,rev:db.rev,trash,folders:live,collections:source.collections}
}
function current(p) {
  const db=readFile()
  guard(p.rev===db.rev,'本地文库有新变化，请刷新后再试。')
  return db
}
function save(db,key) {
  db.rev++
  atomic(file,JSON.stringify(db,null,2),true)
  return {key,rev:db.rev}
}
export function localCommand(p,known) {
  const db=current(p)
  const {op,key}=p
  if (op==='collectionAdd'||op==='collectionEdit'||op==='collectionRestore') {
    const f=op==='collectionAdd'?{key:keyFor('F')}:folder(db,key,op==='collectionRestore')
    const title=op==='collectionRestore'?f.title:text(p.title,160,false)
    const parent=op==='collectionRestore'?f.parent:p.parent||''
    assertFolder(db,title,parent,f.key)
    Object.assign(f,{title,parent,deleted:0})
    if(op==='collectionAdd')db.folders.push(f)
    return save(db,f.key)
  }
  if (op==='collectionTrash') {
    guard(p.confirmed===true,'请确认移入回收站。')
    const f=folder(db,key)
    guard(!db.folders.some(v=>v.parent===key&&!v.deleted),'请先移动或删除子分类。')
    f.deleted=Date.now()
    return save(db,key)
  }
  if (op==='assign') {
    const {keys,from,to}=p
    guard((from||to)&&from!==to&&Array.isArray(keys)&&keys.length&&keys.length<=100,'请选 1 至 100 篇，目标分类须不同。')
    if(from)folder(db,from)
    if(to)folder(db,to)
    const allowed=new Set([...known.map(i=>i.key),...db.items.filter(i=>!i.deleted).map(i=>i.key)])
    for(const k of new Set(keys)){
      guard(allowed.has(k),'未找到部分文献，请刷新后重试。')
      const ids=new Set(db.members[k]||[])
      if(from)guard(ids.delete(from),'部分文献已经移出此分类。')
      if(to)ids.add(to)
      db.members[k]=[...ids]
    }
    return save(db,keys[0])
  }
  if(op==='itemAdd'||op==='itemEdit') {
    const fresh=op==='itemAdd'
    const i=fresh?{key:keyFor('L'),local:true,custom:true,pdfs:[],collections:[],added:Date.now()}:localItem(db,key)
    Object.assign(i,metadata(p.data),{changed:Date.now()})
    if(fresh){
      db.items.push(i)
      if(p.parent)db.members[i.key]=[folder(db,p.parent).key]
    }
    return save(db,i.key)
  }
  if(op==='itemTrash'||op==='itemRestore') {
    guard(p.confirmed===true,'请确认移动文献。')
    const i=localItem(db,key,op==='itemRestore')
    i.deleted=op==='itemTrash'?Date.now():0
    return save(db,key)
  }
  if(op==='attachmentTrash'||op==='attachmentRestore') {
    guard(p.confirmed===true,'请确认移动附件。')
    const i=localItem(db,p.owner)
    const f=i.pdfs.find(f=>f.key===key && !!f.deleted===(op==='attachmentRestore'))
    guard(f,'附件状态已变化。')
    f.deleted=op==='attachmentTrash'?Date.now():0
    return save(db,i.key)
  }
  throw Error('此本地文库操作不可用。')
}

export function ownDocument(key) {
  if(!/^D[A-F0-9]{10}$/.test(key)) return
  if(!readFile().items.some(i=>!i.deleted && i.pdfs.some(f=>f.key===key&&!f.deleted)))return
  const p=join(directory,key+'.pdf')
  guard(!lstatSync(directory).isSymbolicLink()&&!lstatSync(p).isSymbolicLink(),'本地附件目录不可用。')
  return p
}

export const pdfLimit=128*1024*1024
export async function importPdf(req) {
  guard(req.method==='POST'&&req.headers['content-type']==='application/pdf','请选择 PDF 文件。')
  const size=Number(req.headers['content-length'])
  guard(Number.isInteger(size)&&size>8&&size<=pdfLimit,'单个文件应在 128 MiB 以内。')
  const name=text(decodeURIComponent(req.headers['x-document-name']||''),255,false)
  guard(!/[\\/\u0000-\u001f]/.test(name) && /\.pdf$/i.test(name),'文件名无效。')
  const parent=req.headers['x-shelf-folder'], owner=req.headers['x-shelf-item']
  const p={rev:Number(req.headers['x-shelf-rev'])}
  const native=req.headers['x-library-target']==='zotero'
  if(!native)current(p)
  const chunks=[]
  let count=0
  for await(const chunk of req){
    count+=chunk.length
    guard(count<=size,'文件过大。')
    chunks.push(chunk)
  }
  const bytes=Buffer.concat(chunks)
  guard(count===size&&bytes.subarray(0,1024).includes('%PDF-')&&bytes.subarray(-8192).includes('%%EOF'),'未识别到完整 PDF。')
  if(native){
    const parentRev=req.headers['x-folder-rev']?JSON.parse(decodeURIComponent(req.headers['x-folder-rev'])):undefined
    return importZotero(bytes,{name,parent,parentRev,owner,ownerVersion:Number(req.headers['x-owner-version']),confirmed:req.headers['x-zotero-confirm']==='yes'})
  }
  const db=current(p)
  const hash=createHash('sha256').update(bytes).digest('hex')
  const item=owner?localItem(db,owner):{key:keyFor('L'),local:true,custom:true,pdfs:[],collections:[],added:Date.now(),
    ...metadata({title:name.replace(/\.pdf$/i,'').trim()||'导入的文献'})}
  guard(!item.pdfs.some(f=>f.hash===hash&&!f.deleted),'这份 PDF 已经是此条目的附件。')
  if(!owner){
    if(parent)db.members[item.key]=[folder(db,parent).key]
    db.items.push(item)
  }
  const pdf={key:keyFor('D'),title:name,hash}
  mkdirSync(directory,{recursive:true})
  guard(!lstatSync(directory).isSymbolicLink(),'附件目录不能是链接。')
  const dest=join(directory,pdf.key+'.pdf')
  writeFileSync(dest+'.part',bytes,{flag:'wx'})
  renameSync(dest+'.part',dest)
  item.pdfs.push(pdf)
  item.changed=Date.now()
  return {...save(db,item.key),pdf:pdf.key}
}
