// Native VS Code acceptance. Runs in a disposable test directory, never in a learner's profile.
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {spawn} from 'node:child_process'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {library} from '../content/lessons.mjs'
import {solve} from './solutions.mjs'

const root=mkdtempSync(join(tmpdir(),'EdgeLab-VSCode-'))
process.env.EDGELAB_HOME=root
const {vscode,childEnv}=await import('../core/paths.mjs')
const {editorArgs}=await import('../core/vscode.mjs')
const args=editorArgs(library[0],false,4,false)
const test=join(root,'test-extension'),profile=join(root,'test-profile'),entry=join(test,'run.cjs')
const output=join(root,'acceptance.json')
mkdirSync(test);mkdirSync(join(profile,'User'),{recursive:true})
writeFileSync(join(profile,'User','settings.json'),JSON.stringify({'telemetry.telemetryLevel':'off','update.mode':'none','extensions.autoUpdate':false,'workbench.startupEditor':'none','window.restoreWindows':'none','security.workspace.trust.startupPrompt':'never'}))
writeFileSync(join(test,'package.json'),JSON.stringify({name:'edgelab-selfcheck',displayName:'EdgeLab Test',publisher:'local',version:'1.1.0',engines:{vscode:'^1.90.0'},main:'./index.cjs'}))
writeFileSync(join(test,'index.cjs'),'exports.activate=()=>{}')
writeFileSync(entry,[
  'const vscode=require("vscode"),fs=require("node:fs")',
  'const result='+JSON.stringify(output),
  'const fixture='+JSON.stringify({workspace:args[0],file:join(root,'practice',library[0].file),solution:solve(library[0])}),
  'exports.run='+run.toString()
].join('\n'))
const more=['--new-window','--disable-extensions','--disable-updates','--skip-welcome','--skip-release-notes','--disable-gpu',
  '--user-data-dir='+profile,'--extensions-dir='+join(root,'blank-extensions'),'--extensionDevelopmentPath='+test,'--extensionTestsPath='+entry]
// Only the newly created test profile and synthetic workspace use automatic trust.
const runHost=process.argv.includes('--restricted')?more:[...more,'--disable-workspace-trust']
const proc=spawn(vscode,[...runHost,...args],{cwd:root,env:childEnv(),windowsHide:true,stdio:['ignore','ignore','pipe']})
let err=''
proc.stderr.on('data',v=>{if(err.length<1500)err+=v.toString()})
const timer=setTimeout(()=>proc.kill(),72000)
const code=await new Promise((res,rej)=>{proc.once('exit',res);proc.once('error',rej)})
clearTimeout(timer)
if(!existsSync(output))throw Error('No isolated VS Code result (exit '+code+'): '+err.slice(0,500))
const info=JSON.parse(readFileSync(output,'utf8'))
console.log(info)
assert(info.open&&info.workspace&&info.line===4&&info.lang==='cpp')
if(process.argv.includes('--restricted')){
  assert(!info.trusted&&!info.saved&&!info.task)
  console.log('Correct file and line. No write or task in restricted mode.')
  process.exit(0)
}
assert(info.trusted&&info.task&&info.edited&&info.saved&&info.code===0)
assert.equal(readFileSync(join(root,'practice',library[0].file),'utf8').replaceAll('\r',''),solve(library[0]))
const {codeState}=await import('../core/store.mjs')
assert.equal(codeState(library[0]).code,solve(library[0]))
console.log('Actual desktop host, --goto, shared edit and build task verified.')

// Serialized into the isolated CommonJS test runner. Only operates on the generated file.
async function run(){
  /* global fixture,result,fs */
  const wait=t=>new Promise(resolve=>setTimeout(resolve,t))
  const info={trusted:vscode.workspace.isTrusted}
  const save=()=>fs.writeFileSync(result,JSON.stringify(info))
  try{
    let ed
    for(let i=0;i<35;i++){
      ed=vscode.window.activeTextEditor
      if(ed?.document.uri.fsPath.toLowerCase()===fixture.file.toLowerCase())break
      await wait(150)
    }
    info.open=ed?.document.uri.fsPath.toLowerCase()===fixture.file.toLowerCase()
    info.workspace=vscode.workspace.workspaceFile?.fsPath.toLowerCase()===fixture.workspace.toLowerCase()
    info.line=ed?.selection?.active?.line+1
    info.lang=ed?.document.languageId
    save()
    if(!info.open||!info.workspace||!info.trusted)return
    const doc=ed.document
    const range=new vscode.Range(doc.positionAt(0),doc.positionAt(doc.getText().length))
    info.edited=await ed.edit(e=>e.replace(range,fixture.solution))
    await doc.save()
    // With files.autoSave, VS Code may have written it before the explicit request.
    for(let i=0;i<50;i++){
      info.saved=fs.readFileSync(fixture.file,'utf8').replaceAll('\r','')===fixture.solution
      if(info.saved)break
      await wait(110)
    }
    const tasks=await vscode.tasks.fetchTasks()
    const wanted=tasks.find(t=>t.name==='EdgeLab · 检查当前练习')
    info.task=!!wanted
    save()
    if(wanted){
      const result=new Promise(resolve=>{
        const timer=setTimeout(()=>resolve('timeout'),32000)
        const sub=vscode.tasks.onDidEndTaskProcess(e=>{
          if(e.execution.task.name===wanted.name){sub.dispose();clearTimeout(timer);resolve(e.exitCode)}
        })
      })
      await vscode.tasks.executeTask(wanted)
      info.code=await result
    }
  }catch(e){info.error=e.message.slice(0,230)}
  finally{save()}
}
