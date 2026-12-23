// Explicitly opt into a test profile on a dedicated port. The default personal profile is never a target.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {loopback,port,zoteroCommand as send} from '../core/bridge.mjs'
assert(port >= 23180 && port <= 23199 && process.env.EDGELAB_ZOTERO_TEST === 'isolated')
const get = async path => {
  const r = await fetch(loopback+'/api/users/0/'+path,{redirect:'error'})
  assert.equal(r.status,200)
  return r.json()
}
const run = (op,p={}) => send({op,...p,confirmed:true})
const tag = 'EdgeLab Demo '+ randomUUID().slice(0,8)
const status = await send({op:'status'})
assert(status.bridge && status.zotero)
assert.equal((await fetch(loopback+'/edgelab/v1',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"op":"status"}'})).status,403)
await assert.rejects(send({op:'collectionAdd',title:'No action'}),/确认/)
await assert.rejects(send({op:'raw',confirmed:true}),/不支持/)
const folder = async key => {
  const {data:c} = await get('collections/'+key)
  return {key,expected:{title:c.name,parent:c.parentCollection||''}}
}
const item = async key => {
  const {data:i} = await get('items/'+key)
  return {key,expected:{modified:i.dateModified,version:i.version,title:i.title||''}}
}
const {key:a} = await run('collectionAdd',{title:tag})
const {key:b} = await run('collectionAdd',{title:tag+' B',parent:a})
const {key:c} = await run('collectionAdd',{title:tag+' C'})
assert.equal((await folder(b)).expected.parent,a)
await assert.rejects(run('collectionAdd',{title:tag}),/同名/)
await assert.rejects(run('collectionEdit',{...await folder(a),title:tag,parent:b}),/子分类/)
await assert.rejects(run('collectionTrash',await folder(a)),/子分类/)
const prev = await folder(b)
await run('collectionEdit',{...prev,title:tag+' B2',parent:c})
assert.deepEqual((await folder(b)).expected,{title:tag+' B2',parent:c})
await assert.rejects(run('collectionEdit',{...prev,title:'stale'}),/变化/)
const data = {title:tag+' / Demo',authors:'Demo A; Demo B',date:'2026',abstract:'Artificial test case.',venue:'Demo',tags:['Test','CUDA']}
const {key:x} = await run('itemAdd',{data,parent:a})
const {key:y} = await run('itemAdd',{data:{...data,title:tag+' Y'},parent:a})
const before = await item(x)
await run('itemEdit',{...before,data:{title:tag+' edited',tags:['Test','Kernel']}})
await assert.rejects(run('itemTrash',before),/变化/)
const edited = (await get('items/'+x)).data
assert.equal(edited.title,tag+' edited')
assert.equal(edited.creators.length,2)
assert.equal(edited.abstractNote,data.abstract)
assert.deepEqual(edited.tags.map(t=>t.tag).sort(),['Kernel','Test'])
const assign = async (keys,from,to) => run('assign',{keys,from,to,fromRev:from&&(await folder(from)).expected,toRev:to&&(await folder(to)).expected})
await assign([x,y],null,b)
await assign([x,y],a,c)
assert.deepEqual((await get('items/'+x)).data.collections.sort(),[b,c].sort())
await assign([x],b,null)
assert.deepEqual((await get('items/'+x)).data.collections,[c])
await assert.rejects(assign([y,x],b,c),/不属于/)
assert.deepEqual((await get('items/'+y)).data.collections.sort(),[b,c].sort())
await run('collectionTrash',await folder(b))
await run('itemTrash',await item(x))
const deleted = (await run('trash')).entries
assert(deleted.some(v=>v.key===b) && deleted.some(v=>v.key===x))
assert((await get('items/top')).some(row=>row.key===y))
await run('collectionRestore',deleted.find(v=>v.key===b))
await run('itemRestore',deleted.find(v=>v.key===x))
assert.equal((await folder(b)).expected.parent,c)
assert.equal((await item(x)).expected.title,tag+' edited')
assert((await get('items/'+y)).data.collections.includes(b))
console.log('Verified real isolated Zotero '+status.zotero+' | '+status.bridge+' | auth, nested collections, item CRUD, stale revisions, batch assignment, trash & restore')

if(status.importPDF){
  const {importZotero}=await import('../core/bridge.mjs')
  const {documentBytes}=await import('./fixture-pdf.mjs')
  const name='示例-'+tag+'.pdf'
  const packet={name,confirmed:true,parent:a,parentRev:(await folder(a)).expected}
  await assert.rejects(importZotero(documentBytes(),{...packet,confirmed:false}),/确认/)
  await assert.rejects(importZotero(documentBytes(),{...packet,parentRev:{title:'stale'}}),/变化/)
  await assert.rejects(send({op:'importPDF',confirmed:true}),/不支持/)
  const standalone=await importZotero(documentBytes(),packet)
  assert(standalone.key===standalone.pdf)
  const f=(await get('items/'+standalone.key)).data
  assert.equal(f.itemType,'attachment')
  assert.equal(f.contentType,'application/pdf')
  assert(f.collections.includes(a))
  assert(f.filename.startsWith('示例-'))
  const original=(await item(x)).expected.version
  await assert.rejects(importZotero(documentBytes(),{name,confirmed:true,owner:x,ownerVersion:-1}),/变动/)
  const child=await importZotero(documentBytes(),{name,confirmed:true,owner:x,ownerVersion:original})
  assert.equal(child.key,x)
  assert.notEqual(child.pdf,x)
  const data=(await get('items/'+child.pdf)).data
  assert.equal(data.parentItem,x)
  assert.equal(data.contentType,'application/pdf')
  console.log('Verified native PDF import to folder and existing paper, stale/rejected imports blocked.')
}
