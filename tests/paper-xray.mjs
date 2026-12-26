import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {paperRole,paperXray,inspectPaper} from '../core/paper-xray.mjs'
import {readingLink,readingHref} from '../src/features/xray/links.js'
import {pageText,extractSource,splitReport,readingExport} from '../src/features/xray/source.js'

const home=mkdtempSync(join(tmpdir(),'edgelab-paper-xray-'))
process.env.EDGELAB_HOME=home
process.env.EDGELAB_NO_MENTOR_SYNC='1'
const {createMentorStore}=await import('../core/mentor-store.mjs')
const {writeProjectMemory}=await import('../core/project-memory.mjs')
writeProjectMemory('proj_read','private-project-never-include')
const source={key:'PAPER00X',kind:'pdf',from:2,total:5,pages:['A ﬁlter and x²\n'+'text '.repeat(1600),'','end-source-sentinel']}
const meta=inspectPaper(source)
assert.deepEqual(meta.missing,[3])
assert.equal(meta.to,4)
assert.equal(inspectPaper(structuredClone(source)).scope,meta.scope)
for(const change of [{from:1},{key:'PAPER00Y'},{pages:['Other']}])
  assert.notEqual(inspectPaper({...source,...change}).scope,meta.scope)
for(const change of [{key:'../../private'},{pages:['\0']},{pages:[]},{pages:[' ']},{from:0},{total:2},
  {from:2.5},{pages:[4]},{cut:true},{pages:['x'.repeat(110001)]},{pages:Array(81).fill('x'),total:100}]){
  assert.throws(()=>inspectPaper({...source,...change}))
}
const params={provider:'codex',model:'inert',effort:'low',text:'请复核这个例子。',xray:{mode:'read',source}}
const preview=p=>paperXray({...p,op:'preview'})
const approve=(p,ticket=preview(p).ticket)=>({...p,xray:{...p.xray,ticket,confirmed:true}})
const shown=preview(params)
assert.equal(shown.instructions,paperRole)
assert.equal(preview({...params,model:''}).prompt,shown.prompt)
assert.match(shown.prompt,/name: nature-paper-xray/)
assert.match(shown.prompt,/micro-example/)
assert.match(shown.prompt,/\[p\.2\][\s\S]*\[p\.3\][\s\S]*\[p\.4\]\nend-source-sentinel/)
assert(!shown.prompt.includes('PAPER00X'))
assert(!shown.prompt.includes('private-project-never-include'))
for(const patch of [{material:'my note'},{workspaceKey:'proj_read'},{model:undefined},{provider:'chatgpt'},{text:' '},{text:'t'.repeat(3601)}])
  assert.throws(()=>preview({...params,...patch}))
const index=await extractSource({key:'LOCAL123',opened:{kind:'text',text:'partial index',totalPages:4,indexedPages:2}})
const indexed=preview({...params,xray:{mode:'read',source:index}})
assert.equal(inspectPaper(index).cut,true)
assert(!indexed.prompt.includes('[p.3]'))
assert.match(indexed.prompt,/索引没有可靠页码/)
const file=join(home,'examples.json'),calls=[]
const store=createMentorStore({file,bridge:()=>({codex:true,gemini:true}),
  async talk(p,{onStarted,onText}){
    assert.equal(p.paperReading,true)
    assert.equal(p.memory,'')
    assert(!p.prompt.includes('private-project-never-include'))
    assert(!p.prompt.includes('Other instructor answer'))
    const nativeId=p.chat.nativeId||randomUUID()
    onStarted(nativeId)
    calls.push({...p,nativeId})
    onText('answer')
    return {nativeId,reply:'Other instructor answer'}
  }})
async function newThread(provider,scope=meta.scope){
  const shelf=await store.library({op:'ensure-project',provider,workspaceKey:'proj_read',name:'Example'})
  const projectId=shelf.ensuredId
  const {chat}=await store.library({op:'create-chat',projectId,provider,rev:shelf.rev,scope,title:'Sample'})
  return {provider,projectId,chatId:chat.id,version:chat.version}
}
const thread=await newThread('codex')
const first={...thread,...approve(params,shown.ticket)}
const send=p=>store.send(p,new AbortController().signal)
await assert.rejects(send({...thread,...params}),/确认/)
await assert.rejects(send({...first,xray:undefined}),/精读页/)
for(const change of [{model:'other'},{effort:'high'},{text:'changed'},{xray:{...first.xray,source:{...source,from:1}}}])
  await assert.rejects(send({...first,...change}),/重新预览/)
await assert.rejects(send({...first,...await newThread('gemini')}),/重新预览/)
await assert.rejects(send({...first,...await newThread('codex',indexed.scope)}),/范围已改变/)
await assert.rejects(send({...first,...await newThread('codex','ordinary')}),/精读页/)
await assert.rejects(send({...thread,model:'m',text:'question',material:'x'.repeat(6501)}),/缩短/)
assert.equal(calls.length,0)
const events=[]
const result=await store.send(first,new AbortController().signal,event=>events.push(event))
assert.deepEqual(events,[{append:'answer'}])
assert.equal(result.messages.length,2)
const link=readingLink(readingHref(result,'codex'))
assert.deepEqual(link,{key:source.key,mentor:'codex',chat:thread.chatId,from:2,to:4,page:2,part:1,sub:0})
assert.equal(readingLink('#papers/xray/../../file'),null)
assert.equal(readingLink('#papers/xray/DEMOBOOK?from=7&to=2'),null)
assert.equal(readingLink('#papers/xray/DEMOBOOK?mentor=both&part=4').part,4)
assert.deepEqual(result.messages[0].xray,meta)
assert.equal(calls[0].prompt,shown.prompt)
assert(!readFileSync(file,'utf8').includes('end-source-sentinel'))
await assert.rejects(send({...first,...await newThread('codex')}),/已使用/)
await assert.rejects(send({...approve(params),...thread,version:result.version}),/专属/)
const ask={...thread,version:result.version,text:'追问',model:'inert',xray:{mode:'ask',scope:meta.scope}}
const follow=approve(ask)
await assert.rejects(send({...follow,...await newThread('codex')}),/重新预览/)
const second=await send(follow)
assert.equal(second.messages.length,4)
assert.equal(calls[1].nativeId,calls[0].nativeId)
assert(!calls[1].prompt.includes('end-source-sentinel'))
assert.match(calls[1].prompt,/追问/)
const other={...params,...await newThread('gemini')}
const gemini=await send(approve(other))
assert.notEqual(calls[2].nativeId,calls[0].nativeId)
assert.match(calls[2].prompt,/独立检查正文/)
assert.equal(gemini.messages[0].xray.scope,meta.scope)
const exported=readingExport({item:{title:'Mock'},pdf:{key:source.key},meta,entries:[{label:'Codex',
  chat:{messages:[{me:false,model:'model',text:'[p.2] [p.3] [p.5]'}]}}]})
assert(exported.includes('zotero://open-pdf/library/items/PAPER00X?page=2'))
assert(!/page=[35]/.test(exported))
const line={str:'ﬁrst x²',height:10,transform:[1,0,0,1,0,20],width:12}
assert.equal(pageText([line,{...line,transform:[1,0,0,1,0,0],str:'second'}]),'first x²\nsecond')
const task={key:'DEMOBOOK',opened:{kind:'pdf'},signal:new AbortController().signal,from:2,to:3,progress:()=>{},
  doc:{numPages:90,getPage:async n=>({getTextContent:async()=>({items:[{...line,str:String(n)}]})})}}
assert.deepEqual((await extractSource(task)).pages,['2','3'])
await assert.rejects(extractSource({...task,to:82}),/80 页/)
await assert.rejects(extractSource({...task,signal:AbortSignal.abort()}),{name:'AbortError'})
const report='scope\n'+[1,2,3,4,5,6].map(i=>'## '+i+'. 标题\n### 1. 子论点\n第 '+i+' 部分').join('\n')
assert.equal(splitReport(report).length,6)
assert(splitReport(report)[0].text.startsWith('scope'))
assert.equal(splitReport(report.slice(0,65)).length,1)
console.log('X-Ray · source validation, six sections, pinned rules, consent, isolated mentors, notes and follow-up passed')
