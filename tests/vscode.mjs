import {mkdtempSync,writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {spawnSync} from 'node:child_process'
import {root} from '../core/paths.mjs'
import {library,version} from '../content/lessons.mjs'
import {solve} from './solutions.mjs'
mkdirSync(join(root,'tests/output'),{recursive:true})
process.env.EDGELAB_HOME=mkdtempSync(join(root,'tests/output/vscode-'))
// Path resolution is startup-bound, so exercise the generator in a fresh child process.
const result=spawnSync(process.execPath,['--input-type=module','-e',"import {ensureWorkspace} from './core/vscode.mjs';ensureWorkspace()"],{encoding:'utf8',windowsHide:true})
assert.equal(result.status,0)
const work=join(process.env.EDGELAB_HOME,'practice')
const workspace=JSON.parse(readFileSync(join(work,'EdgeLab.code-workspace'),'utf8'))
const task=workspace.tasks.tasks[0]
const l=library[0],file=join(work,l.file)
const storage=join(process.env.EDGELAB_HOME,'progress.json')
const initial=JSON.stringify({progress:{[l.id]:{recall:{version,signature:l.signature,items:[{args:[37,8,1],expected:297,actual:1,variant:true,at:Date.now()}]}}}})
const {launchEditor}=await import('../core/vscode.mjs')
assert.match((await launchEditor(process.execPath,['-e','process.exit(0)'])).note,/请求/)
await assert.rejects(launchEditor(undefined,[]),/找不到 VS Code/)
await assert.rejects(launchEditor(process.execPath,['-e','process.exit(2)'],true),/更新尚未完成/)
await assert.rejects(launchEditor(process.execPath,['-e','process.exit(2)'],false),/没有正常启动/)
console.log('Open request, update block, missing app and nonzero exit handled.')
writeFileSync(storage,initial)
for(const code of [solve(l),l.starter.replace('return threadId;', 'return threadId')]){
  writeFileSync(file,code,'utf8')
  const check=spawnSync(task.command,[task.args[0],file],{cwd:work,windowsHide:true,encoding:'utf8',timeout:24500})
  if(code===solve(l)){
    assert.equal(check.status,0)
    assert.match(check.stdout,/检查通过/)
    assert.match(check.stdout,/\[曾错\] globalIndex\(37, 8, 1\)/)
    assert.equal(readFileSync(storage,'utf8'),initial)
    console.log('Ctrl+Shift+B local checker passed including private regression data')
  }else{
    assert.equal(check.status,1)
    const regex=new RegExp(task.problemMatcher.pattern.regexp,'m')
    const capture=check.stdout.match(regex)
    assert.equal(capture[1],file)
    assert.equal(capture[2],'4')
    console.log('Problem matcher navigates to line 4')
  }
}
