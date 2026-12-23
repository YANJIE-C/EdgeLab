import {fileURLToPath} from 'node:url'
import {existsSync,statSync,openSync,readSync,closeSync} from 'node:fs'
import {isAbsolute} from 'node:path'
import {files,own} from './project-papers.mjs'

import {loopback,bridgeStatus,zoteroCommand} from './bridge.mjs'
import {ownDocument,withLocalShelf,localCommand} from './shelf.mjs'
const base=loopback+'/api/users/0/'
let cache
async function ask(path){
  if(process.env.EDGELAB_TEAM_PREVIEW==='1')throw Error('协作预览仅使用本机示例文库。')
  const r=await fetch(base+path,{headers:{'Zotero-API-Version':'3'},redirect:'error',signal:AbortSignal.timeout(7000)})
  if(!r.ok)throw Error('无法从 Zotero 取得此文献。')
  return r
}
async function list(tail){
  const rows=[]
  for(let i=0;i<20000;i+=100){
    const r=await ask(tail+(tail.includes('?')?'&':'?')+'limit=100&start='+i)
    const block=await r.json()
    rows.push(...block.map(r=>r.data))
    if(block.length<100||rows.length>=Number(r.headers.get('total-results')||Infinity))break
  }
  return rows
}
const clean=s=>String(s||'').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').replace(/&amp;/g,'&').trim()
async function source(force=false) {
  if(cache&&!force&&Date.now()-cache.time<45000)return cache
  const first=own
  try {
    const [top,all,cols]=await Promise.all([list('items/top'),list('items?itemType=attachment'),list('collections')])
    const linked=new Map()
    for(const d of all){
      if(d.contentType!=='application/pdf'&&!/\.pdf$/i.test(d.filename||''))continue
      const k=d.parentItem||d.key
      if(!linked.has(k))linked.set(k,[])
      linked.get(k).push({key:d.key,title:clean(d.filename||d.title||'PDF')})
    }
    const items=top.filter(d=>!['note','annotation'].includes(d.itemType)&&(d.itemType!=='attachment'||linked.has(d.key))).map(d=>({
      key:d.key,expected:{modified:d.dateModified,version:d.version,title:d.title||''},type:d.itemType,added:Date.parse(d.dateAdded)||0,
      fields:{title:d.title||'',date:d.date||'',venue:d.publicationTitle||d.proceedingsTitle||d.bookTitle||'',doi:d.DOI||'',abstract:d.abstractNote||'',tags:(d.tags||[]).map(t=>t.tag)},
      title:clean((d.itemType==='attachment'?d.filename:null)||d.title||d.filename||'无标题').replace(/\.pdf$/i,''),
      authors:(d.creators||[]).map(c=>c.name||c.lastName||c.firstName).filter(Boolean).slice(0,6).join('，'),
      date:String(d.date||'').match(/(?:19|20)\d{2}/)?.[0]||'',
      venue:clean(d.publicationTitle||d.proceedingsTitle||d.conferenceName||d.repository),
      pdfs:linked.get(d.key)||[],abstract:clean(d.abstractNote).slice(0,6000),doi:clean(d.DOI),
      collections:d.collections||[],tags:(d.tags||[]).map(t=>clean(t.tag))
    }))
    cache={online:true,time:Date.now(),items:[...first,...items],collections:cols.map(c=>({key:c.key,title:c.name,parent:c.parentCollection||''}))}
    return cache
  }catch{
    return {online:false,time:Date.now(),collections:cache?.collections||[],items:cache?.items||first,cached:!!cache}
  }
}
export async function papers(force=false){
  const [library,plugins]=await Promise.all([source(force),bridgeStatus()])
  return {...withLocalShelf(library),plugins}
}
export function invalidatePapers(){cache=null}
export async function organize(p){
  if(p.scope==='local')return localCommand(p,(cache||{items:own}).items)
  if(p.scope!=='zotero')throw Error('请选择要操作的文库。')
  const value=await zoteroCommand(p)
  if(!['status','trash','translate','pdf2zh'].includes(p.op))cache=null
  return value
}
export async function pdfLocation(key){
  let path
  if(/^D[A-F0-9]{10}$/.test(key))path=ownDocument(key)
  else if(own.some(i=>i.key===key))path=files[key]
  else {
    if(!/^[A-Z0-9]{8}$/.test(key))throw Error('无效的 Zotero 文献编号。')
    const data=cache||await papers()
    if(!data.items.some(p=>p.pdfs.some(item=>item.key===key)))throw Error('请刷新文献列表。')
    try {
      const url=new URL((await (await ask('items/'+key+'/file/view/url')).text()).trim())
      if(url.protocol!=='file:'||url.hostname)throw Error()
      path=fileURLToPath(url)
    }catch{throw Error('Zotero 中没有可读取的本地副本，请在 Zotero 中打开一次以下载附件。')}
  }
  if(!path||!isAbsolute(path)||/^[/\\]{2}/.test(path)||!/\.pdf$/i.test(path)||!existsSync(path)||!statSync(path).isFile())throw Error('未找到本机 PDF。请检查 Zotero 附件。')
  const fd=openSync(path,'r'),header=Buffer.alloc(1024)
  try{readSync(fd,header,0,1024,0)}finally{closeSync(fd)}
  if(!header.includes('%PDF-'))throw Error('这个附件不是可识别的 PDF。')
  return path
}

export async function openPaper(key){
  try{
    await pdfLocation(key)
    return {kind:'pdf',file:'/documents/'+key+'.pdf'}
  }catch(error){
    if(!/^[A-Z0-9]{8}$/.test(key)||!cache?.items.some(p=>p.pdfs.some(item=>item.key===key)))throw error
    try {
      const r=await ask('items/'+key+'/fulltext')
      const {content,indexedPages,totalPages}=await r.json()
      if(!content)throw error
      return {kind:'text',text:content.slice(0,900000),indexedPages,totalPages,cut:content.length>900000}
    }catch{throw Error('缺少本地 PDF 或全文索引。请在 Zotero 中下载相应附件，然后重新打开。')}
  }
}
// Read only the chosen attachment's Zotero annotations. Never merge them into global search.
export async function paperAnnotations(key){
  if(typeof key!=='string'||!/^[A-Z0-9]{8}$/.test(key))throw Error('请选择 Zotero 个人库的 PDF。')
  const db=cache||await source()
  if(!db.items.some(i=>!i.local&&i.pdfs.some(p=>p.key===key)))throw Error('请刷新 Zotero 文库，再打开该 PDF。')
  let raw
  try{raw=await list('items/'+key+'/children?itemType=annotation')}
  catch{throw Error('无法读取批注。请打开 Zotero，确认本地 API 已启用。')}
  const annotations=[]
  for(const d of raw){
    if(d?.itemType!=='annotation'||d.parentItem!==key||d.deleted||!/^[A-Z0-9]{8}$/.test(d.key))continue
    let pos
    try{pos=typeof d.annotationPosition==='string'?JSON.parse(d.annotationPosition):d.annotationPosition}catch{}
    const page=Number.isInteger(pos?.pageIndex)&&pos.pageIndex>=0&&pos.pageIndex<50000?pos.pageIndex+1:null
    const rects=Array.isArray(pos?.rects)?pos.rects.filter(r=>Array.isArray(r)&&r.length===4&&r.every(v=>Number.isFinite(v)&&Math.abs(v)<1e7)).slice(0,200):[]
    const type=['highlight','underline','note','ink','image','text'].includes(d.annotationType)?d.annotationType:'other'
    const info={key:d.key,type,page,rects,label:String(d.annotationPageLabel||'').slice(0,60),
      color:/^#[0-9a-f]{6}$/i.test(d.annotationColor)?d.annotationColor:'#68d8c0',
      text:String(d.annotationText||'').trim().slice(0,24000),
      comment:String(d.annotationComment||'').trim().slice(0,24000),
      tags:(d.tags||[]).slice(0,80).map(t=>String(t.tag||'').trim().slice(0,170)).filter(Boolean),
      order:String(d.annotationSortIndex||'').slice(0,60)}
    annotations.push(info)
  }
  annotations.sort((a,b)=>(a.page||Infinity)-(b.page||Infinity)||a.order.localeCompare(b.order))
  return {annotations}
}
