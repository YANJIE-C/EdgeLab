import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {join} from 'node:path'
import {root} from '../core/paths.mjs'

const src = readFileSync(join(root,'bridge/bootstrap.js'),'utf8')
const item = {id:48,isPDFAttachment:()=>true,fileExists:async()=>true}
let picked = [item], translations = [], pdfs = []
const pane = {getSelectedItems:()=>picked, selectItems:async keys=>{assert.equal(keys.length,1);assert.equal(keys[0],item.id)}}
const Zotero = {
  PDFTranslate:{api:{translate:async (text,args)=>{translations.push({text,args});return {status:'success',result:'模拟译文',service:'private'}}}},
  pdf2zh:{hooks:{onDialogEvents:name=>pdfs.push(name)}},
  getMainWindow:()=>({}), getActiveZoteroPane:()=>pane, Libraries:{userLibraryID:1},
  Items:{getByLibraryAndKey:(id,key)=>id===1&&key==='AA11CC22'&&item}
}
const ctx=vm.createContext({Zotero})
vm.runInContext(src,ctx)
const translate = {op:'translate',text:'A sample sentence.'}
await assert.rejects(ctx.execute(translate),/确认/)
await assert.rejects(ctx.execute({...translate,text:'a'.repeat(4001),confirmed:true}),/过长/)
assert.equal(translations.length,0)
const reply = await ctx.execute({...translate,confirmed:true})
assert.equal(JSON.stringify(reply),'{"text":"模拟译文"}')
assert.equal(translations.length,1)
assert.equal(translations[0].args.langto,'zh-CN')
assert.equal(translations[0].args.pluginID,'edgelab-bridge@edgelab.local')
assert.equal(translations[0].args.service,undefined)
Zotero.PDFTranslate.api.getServices=()=>[{id:'fixture',type:'sentence',privateValue:'hidden'},{id:'other',type:'word'}]
assert.equal(JSON.stringify(ctx.providers()),'["fixture"]')
await assert.rejects(ctx.execute({...translate,provider:'bad',confirmed:true}),/不可用/)
await ctx.execute({...translate,provider:'fixture',confirmed:true})
assert.equal(translations[1].args.service,'fixture')
Zotero.PDFTranslate.api.translate=async()=>({status:'fail',result:'provider error'})
await assert.rejects(ctx.execute({...translate,confirmed:true}),/没有返回译文/)
delete Zotero.PDFTranslate
await assert.rejects(ctx.execute({...translate,confirmed:true}),/启用/)
const pdf = {op:'pdf2zh',key:'AA11CC22',confirmed:true}
await assert.rejects(ctx.execute({...pdf,confirmed:false}),/确认/)
await assert.rejects(ctx.execute({...pdf,key:'BAD'}),/PDF/)
picked=[item,{id:2}]
await assert.rejects(ctx.execute(pdf),/唯一/)
picked=[{id:38}]
await assert.rejects(ctx.execute(pdf),/唯一/)
assert.deepEqual(pdfs,[])
picked=[item]
assert((await ctx.execute(pdf)).submitted)
assert.deepEqual(pdfs,['translatePDF'])
delete Zotero.pdf2zh
await assert.rejects(ctx.execute(pdf),/PDF2zh/)
assert(!/\berase(?:Tx)?\s*\(/.test(src))
assert(!/\beval\s*\(/.test(src))
console.log('Mock only | translate confirmation/error isolation & PDF2zh single-file selection passed')
