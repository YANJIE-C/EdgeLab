import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {serve} from './serve.mjs'
import {root,shell} from '../core/paths.mjs'
import {teachingForm} from '../content/measure.mjs'
import {solve} from './solutions.mjs'
const {home,session,stop}=await serve(17474)
const recovered=mkdtempSync(join(root,'tests/output/recovered-'))
const shellRun=args=>{
  const run=spawnSync(shell,['-NoProfile','-NonInteractive',...args],{cwd:root,env:{...process.env,EDGELAB_HOME:home,EDGELAB_TEST_RESTORE:recovered},windowsHide:true,timeout:12000,encoding:'utf8'})
  assert.equal(run.status,0,run.stderr||run.error?.message)
}
try{
  const {api,key}=await session()
  const l=(await api('init')).lessons[0],id=l.id
  const doc=await api('lesson',{id})
  const saved=await api('save',{code:solve(l),rev:doc.rev,id,manual:true})
  await api('keep-example',{id,add:true,args:[18,4,1]})
  await api('check',{rev:saved.rev,id})
  await api('note',{key:'code:'+id,value:'本地样例记录'})
  await api('tag',{key:id,value:'again'})
  await api('input',{value:'27'})
  await api('review',{id})
  const {record:quiz}=await api('placement',{op:'append',index:0,value:null,base:0,version:1})
  await api('settings',{theme:'light',pdfFilter:'night',drawerOpen:true,sessionMode:'review'})
  await api('scaffold',{op:'note',project:'edgelab-edge30',answer:{day:1,rev:0,note:'真实零仍在线',done:true}})
  const first=(await api('scaffold',{op:'open'})).units[0]
  const edited=(await api('scaffold',{...first,op:'save',hint:2,code:'# temporary example\n'+first.code})).record
  const {record:guided}=await api('scaffold',{...edited,op:'quiz',answer:1})
  await api('snapshot')
  const room=await api('mentor-library',{provider:'codex',op:'list'})
  const thread=await api('mentor-library',{provider:'codex',op:'create-chat',projectId:room.projects[0].id,scope:'code-synthetic',title:'备份恢复模拟',rev:room.rev})
  assert.equal(thread.chat.title,'备份恢复模拟')
  const record=await api('store-record',{form:teachingForm()})
  writeFileSync(join(home,'out-of-scope.txt'),'exclude')
  writeFileSync(join(home,'practice','exclude.zip'),'exclude')
  await api('files',{op:'create',folder:true,parent:'',name:'自定义'})
  await api('files',{op:'create',folder:true,parent:'自定义',name:'空目录'})
  const newFile=await api('files',{op:'create',parent:'自定义',name:'sample.cu',code:'// synthetic'})
  const original=await api('files',{op:'read',...newFile})
  const next=await api('files',{...original,op:'save',code:'// second version'})
  await api('files',{op:'trash',confirmed:true,path:next.path,rev:next.rev})
  await api('files',{op:'create',parent:'自定义',name:'readme.py',code:'print(42)'})
  const info=await api('organize',{op:'collectionAdd',scope:'local',rev:0,title:'测试'})
  const pdf=await (await fetch('http://127.0.0.1:17474/api/import-pdf',{method:'POST',headers:{'x-edgelab':key,'content-type':'application/pdf','x-document-name':'test.pdf','x-shelf-folder':info.key,'x-shelf-rev':'1'},body:'%PDF-1.5\n%%EOF'})).json()
  assert(pdf.pdf)
  shellRun(['-File','tools/backup.ps1'])
  shellRun(['-Command',"$ErrorActionPreference='Stop';$zip=Get-ChildItem -LiteralPath (Join-Path $env:EDGELAB_HOME 'backups') -Filter '*.zip' -File | Select-Object -First 1;[IO.Compression.ZipFile]::ExtractToDirectory($zip.FullName,$env:EDGELAB_TEST_RESTORE)"])
  const readTraining=suffix=>JSON.parse(readFileSync(join(recovered,'.local','scaffold-v1.json'+suffix),'utf8'))
  assert.deepEqual(readTraining('').units,[guided])
  const projectNotes=JSON.parse(readFileSync(join(recovered,'.local','training-edge30-v1.json'),'utf8'))
  assert.deepEqual(projectNotes.days,[{day:1,note:'真实零仍在线',done:true,rev:1}])
  assert.deepEqual(readTraining('.bak').units,[edited])
  const files=readdirSync(recovered,{recursive:true,withFileTypes:true}).filter(d=>d.isFile())
  assert(files.every(d=>/\.(?:cpp|json|bak|md|py|pdf)$/.test(d.name)||d.name==='content'))
  assert.equal(readdirSync(join(recovered,'practice','我的代码','自定义','空目录')).length,0)
  assert.equal(readFileSync(join(recovered,'practice','我的代码','自定义','readme.py'),'utf8'),'print(42)')
  assert.equal(readdirSync(join(recovered,'.local','code-versions')).length,1)
  assert.equal(readdirSync(join(recovered,'.local','code-trash')).length,1)
  assert.equal(readFileSync(join(recovered,'.local','documents',pdf.pdf+'.pdf'),'utf8'),'%PDF-1.5\n%%EOF')
  for(const f of files){
    const dest=join(f.parentPath,f.name)
    const rel=dest.slice(recovered.length+1).replaceAll('\\','/').replace(/^\.local\//,'')
    assert.deepEqual(readFileSync(join(home,rel)),readFileSync(dest))
  }
  const restored=path=>JSON.parse(readFileSync(join(recovered,'.local',path),'utf8'))
  assert.equal(restored('mentor-library.json').chats[0].title,'备份恢复模拟')
  const state=restored('progress.json')
  assert.equal(state.input,'27')
  assert.deepEqual(state.placement,{version:1,revision:1,answers:[null],at:quiz.at})
  for(const [k,v] of Object.entries({theme:'light',pdfFilter:'night',drawerOpen:true,sessionMode:'review'}))assert.equal(state.settings[k],v)
  assert.equal(state.tags[id],'again')
  assert.equal(state.notes['code:'+id],'本地样例记录')
  assert.equal(state.progress[id].attempts,1)
  assert.equal(state.progress[id].review,true)
  assert.equal(restored('checks/'+id+'.json').result.cases.find(c=>c.personal).expected,73)
  assert.deepEqual(restored('measurements/'+record.id+'.json').form,teachingForm())
  assert.equal(readFileSync(join(recovered,'practice',l.file),'utf8'),solve(l))
  assert.equal(readFileSync(join(recovered,'practice','review',l.file),'utf8'),l.starter)
  assert.equal(readdirSync(join(recovered,'.local/history',id)).length,1)
  console.log('Independent backup extracted and compared byte-for-byte, including history, notes, stdin, cases, placement, preferences and paired data.',files.length,'files')
}finally{stop()}
