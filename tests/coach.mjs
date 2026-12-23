import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {reply} from '../core/coach.mjs'
import {codex} from '../core/paths.mjs'
import {draft} from '../core/author.mjs'
import {closeCompiler} from '../core/judge.mjs'
import {projectReport} from '../src/report.js'

const raw=readFileSync(new URL('../examples/transfer.json',import.meta.url),'utf8')
const sample=JSON.parse(raw)
const sig=new AbortController().signal
const prompt='请解释一张位图占多少字节。'
try{
  if(codex){
    const result=await reply(prompt,sig,undefined,async(path,args,input,opts)=>{
      assert.equal(path,codex)
      for(const v of ['--no-subagents','--no-read-memories','--ephemeral','read-only','disabled','features.shell_tool=false'])assert(args.includes(v))
      assert(input.endsWith(prompt))
      assert(!input.includes('test-private-note'))
      assert.equal(opts.signal,sig)
      assert.match(opts.cwd,/edgelab-mentor-/)
      return {code:0,output:'导师响应样例。'}
    })
    assert.equal(result.reply,'导师响应样例。')
    await assert.rejects(reply(prompt,sig,undefined,async()=>({code:1,err:'rate limit',output:''})),/额度/)
    await assert.rejects(reply(prompt,sig,undefined,async()=>({code:1,err:'login',output:''})),/登录/)
    await assert.rejects(reply('',sig),/问题和材料/)
  }
  const checked=await draft({mode:'codex',topic:prompt},sig,async(topic,signal,guide)=>{
    assert.equal(topic,prompt)
    assert.equal(signal,sig)
    assert.match(guide,/不要执行命令/)
    return {reply:'下面是练习\n'+raw+'\n'}
  })
  assert.equal(checked.id,sample.id)
  assert.deepEqual(checked.principles,sample.principles)
  await assert.rejects(draft({mode:'import',raw:JSON.stringify({...sample,principles:['too short']})},sig),/principles/)
  assert.equal(checked.passed,8)
  assert.equal(checked.starterPassed,0)
  assert.equal(checked.reference,undefined)
  await assert.rejects(draft({mode:'codex',topic:prompt},sig,async()=>({reply:'无法生成。'})),/JSON/)
  const doc={code:'// ~~~~~~\nint a = 0;',rev:'one',result:{status:'pass'}}
  const preview={...sample,file:'test.cpp',title:'<html>'}
  const stats={gpu:{name:'Test GPU',count:3,rev:'one',at:Date.now()}}
  const report=projectReport(preview,doc,stats)
  assert.match(report,/Test GPU/)
  assert.match(report,/~~~~~~~cpp/)
  assert.doesNotMatch(report,/<html>/)
  for(const change of [{rev:'new'},{dirty:true},{old:true},{result:null}]){
    assert.doesNotMatch(projectReport(preview,{...doc,...change},stats),/Test GPU/)
  }
  console.log('Mock tutor, course drafting, example and report checks passed. No messages sent.')
}finally{closeCompiler()}
