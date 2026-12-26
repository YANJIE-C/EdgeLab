import assert from 'node:assert/strict'
import {restoreTrainingTasks,trainingSpec} from '../content/training-project.mjs'
import {blocks,dailyBlocks,days,phases,planText,firstOpen} from '../content/edge-plan.mjs'
import {deadlineMs,scenario,simulate} from '../content/edge-scenario.mjs'
import {transferClue} from '../content/scaffold-checks.mjs'
import {units} from '../content/scaffold.mjs'
import {publicCpp} from '../content/cpp.mjs'
import {portStarter,portFile} from '../content/pack-port.mjs'
import {closeCompiler,runFile} from '../core/compiler.mjs'

const targets=new Set([...units,...publicCpp()].map(x=>x.id).concat(['project','rewrite','port']))
assert.equal(days.length,30)
assert.deepEqual(phases.flatMap(p=>days.slice(p.start-1,p.end)),days)
assert.equal(blocks.reduce((n,[,min])=>n+min,0),120)
assert.deepEqual(dailyBlocks(120),blocks)
for(let t=5;t<=960;t++){
  const times=dailyBlocks(t)
  assert.equal(times.reduce((sum,[,n])=>sum+n,0),t)
  assert.ok(times.every(([,n])=>Number.isInteger(n)&&n>0))
}
assert.deepEqual(dailyBlocks(90).map(x=>x[1]),[15,45,19,11])
const original=trainingSpec().plan
assert.deepEqual(restoreTrainingTasks([]),original)
const altered=[{...original[2],title:'修改过的练习',done:true},{id:'custom',title:'额外练习'},original[0]]
const restored=restoreTrainingTasks(altered)
assert.equal(restored.length,31)
assert.deepEqual(restored.filter(x=>altered.some(y=>x.id===y.id)),altered)
assert.deepEqual(restoreTrainingTasks(restored),restored)
assert.equal(new Set(restored.map(x=>x.id)).size,31)
for(const d of days){
  assert.equal(d.steps.length,4)
  assert.ok(d.steps.every(s=>s.length>15)&&d.proof&&d.links.length)
  for(const key of d.links)assert.ok(targets.has(key),d.title+' '+key)
}
assert.equal(firstOpen([{day:1,done:true},{day:3,done:true}]),2)
assert.equal(planText().match(/^### 第 /gm).length,30)
assert.match(planText([{day:21,note:'第 21 天例子',done:true}]),/\[x\] 自评完成\s+> 第 21 天例子/)
assert.match(transferClue('pack','7 0 0 1'),/第 1 格/)
assert.match(transferClue('pack','0 1 0 1'),/第 2 格/)
assert.match(transferClue('pack','0 0 1 0'),/第 3 格/)
assert.match(transferClue('pack','０，０，０，０'),/第 4 格/)
assert.match(transferClue('pack','0 0'),/四个数字/)

const trial=simulate(scenario)
assert.equal(trial.rows[0].transfer,4)
assert.equal(trial.rows[0].estimate,19)
assert.equal(trial.rows[0].choice,19)
assert.ok(trial.rows.some(r=>r.choice>Math.min(r.edge,r.cloud)),'Policy must not see the actual queue')
assert.equal(simulate({...scenario,rtt:13}).rows[0].toCloud,false,'Ties stay on edge')
for(const [i,row] of trial.summary.entries()){
  assert.equal(row.sent,[0,20,12][i])
  assert.equal(row.missed,[6,2,1][i])
  assert.equal(row.p50,[25,23,22][i])
  assert.equal(row.p95.toFixed(1),['37.1','38.9','30.4'][i])
}
const offline=simulate({...scenario,online:false})
assert.equal(offline.summary[1].missed,offline.rows.length)
assert.equal(offline.summary[1].p95,null)
assert.ok(offline.rows.every(r=>r.choice===r.edge&&!r.toCloud))
for(const mbps of [4,28,80])for(const rtt of [0,13,60])for(const estimated of [0,3,24]){
  const {rows,summary}=simulate({mbps,rtt,estimated,online:true})
  assert.ok(rows.every(r=>r.toCloud===(r.edge>r.kb*8/mbps+rtt+4+estimated)))
  assert.equal(summary[2].missed,rows.filter(r=>r.choice>deadlineMs).length)
}

const diagnosis=[
  ['return x * mask',/两列/],
  ['return torch.cat([x * mask, mask])',/行数翻倍/],
  ['return torch.cat([x * mask, mask], dim=0)',/行数翻倍/],
  ['return torch.cat(x * mask, mask, dim=1)',/同一个列表/],
  ['return torch.cat([mask, x * mask], dim=1)',/放反/],
  ['return torch.cat([x + mask, mask], dim=1)',/A 在线/],
  ['return torch.cat([x * 0, mask], dim=1)',/在线的读数也清空/],
  ['v = x if mask == 1 else 0\n    return torch.cat([v, mask], dim=1)',/每个位置/],
  ['v = x * msak\n    return torch.cat([v, mask], dim=1)',/找不到 msak/],
  ['v = x * mask\n    torch.cat([v, mask], dim=1)',/return/,3],
  ['return torch.stack([x * mask, mask], dim=1)',/多出了一维/],
  ['return torch.cat([torch.where(mask == 1,x,0.0),mask],1)',/PyTorch 支持/],
  ['return torch.cat([x * mask, mask], dim=1)',/导入语句/,1,'import torch\n'],
  ...['visible','kept','given','v'].map(k=>[k+' = x\n    return torch.cat(['+k+', mask], dim=1)',/旧读数/,2]),
  ['return torch.cat((x * mask, mask), dim=1)'],
  ['return torch.cat([x * mask, mask], dim=-1)'],
  ['return torch.cat([torch.mul(x, mask), mask], dim=1)'],
  ['return torch.cat([mask * x, mask], dim=1)'],
]
export const correctPort=portStarter.replace('// 在这里填入四个输出值',
  'for(int i=0; i<2; ++i){out[i]=x[i]*mask[i];out[i+2]=mask[i];}')

export async function checkEdgePlan(call,cpu){
  const first=(await call('open')).units[0]
  const draft={day:1,rev:0,note:'有限输入与缺失值不同。',done:false}
  for(const bad of [{day:0},{day:31},{note:' '.repeat(4),done:true},{done:1},{note:'x'.repeat(1601)}]){
    assert.match((await call('note',{answer:{...draft,...bad}},false)).error,/1600/)
  }
  const saved=await call('note',{answer:draft})
  assert.equal(saved.days[0].rev,1)
  assert.ok((await call('note',{answer:draft})).stale)
  await call('note',{answer:{...draft,rev:1,done:true}})
  await call('note',{answer:{...draft,day:30}})
  assert.match((await call('rewrite',{answer:{rev:0,code:'x'.repeat(4001)}},false)).error,/4000/)
  if(cpu){
    let rev=0
    for(const [body,error,line=2,prefix=''] of diagnosis){
      const code=prefix+'def pack(x, mask):\n    '+body
      const {result,rewrite}=await call('rewrite',{answer:{rev,code}})
      assert.equal(result.ok,!error,body+' '+result.message)
      assert.equal(rewrite.rev,++rev)
      assert.equal(rewrite.passed,!error)
      if(error){
        assert.match(result.message,error)
        assert.equal(result.line,line,body)
      }else{
        assert.match(result.checks.at(-1),/2 × 6/)
      }
    }
    assert.ok((await call('rewrite',{answer:{rev:0,code:'abc'}})).stale)
    const wrong=await call('port',{answer:{rev:0,code:portStarter}})
    assert.equal(wrong.result.ok,false)
    assert.deepEqual(wrong.result.actual,[0,0,0,0])
    assert.deepEqual(wrong.result.expected,[3,0,1,0])
    assert.ok((await call('port',{answer:{rev:0,code:correctPort}})).stale)
    const good=await call('port',{answer:{rev:1,code:correctPort}})
    assert.equal(good.result.ok,true)
    assert.equal(good.result.checks.length,7)
    // Only the static fixture above is executed here, using the sandboxed C++ worker.
    try{assert.equal((await runFile(portFile(correctPort))).status,'ok')}
    finally{await closeCompiler()}
  }
  const reopened=await call('open')
  assert.ok(reopened.days.find(d=>d.day===1).done)
  assert.equal(reopened.days.length,2)
  assert.deepEqual(reopened.units[0],first)
  if(cpu)assert.ok(reopened.port.passed&&reopened.rewrite.passed)
  console.log('30 days | active links, 120 minutes, cloud estimates, note revisions'+(cpu?', 21 pack variants and C++ port':''))
}
