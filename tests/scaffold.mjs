import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {units} from '../content/scaffold.mjs'
import {checks,matchAnswer} from '../content/scaffold-checks.mjs'
import {serve} from './serve.mjs'
import {publicCpp} from '../content/cpp.mjs'
import {predictions} from '../content/cpp-predictions.mjs'
import {checkEdgePlan} from './edge-plan.mjs'
import {trainingId} from '../content/training-project.mjs'

// Compare each numeric prompt with the actual public harness input, so that
// changing the sample requires reviewing the guidance as well.
const samples=publicCpp().map(l=>[l.id,l.tests[0].args,l.tests[0].expected])
assert.deepEqual(samples,[
  ['cpp_values',[5,2],2.5],['cpp_loop',[7,-1,4,3],11],['cpp_ref',[12,3],15],['cpp_const',[42],42],
  ['cpp_ptr',[1,13],13],['cpp_slice',[2,5,9,1],14],['cpp_cursor',[0],1],['cpp_life',[7,9],7],
  ['cpp_class',[3,5],8],['cpp_raii',[2,1],2],['cpp_vector',[8,4],5],['cpp_range',[2,5,8,3],24],
  ['cpp_lambda',[9,10,11,9],2],['cpp_sort',[9,9,9],123],['cpp_optional',[0,7,60],60],['cpp_unique',[1,7],7],
  ['cpp_move',[17],17],['cpp_shared',[7,5],12],['cpp_weak',[1,8,-1],8],['cpp_template',[7,4,1],4.5],
  ['cpp_callable',[-1,3,9,1],1],['cpp_forward',[4,1],24],['cpp_reuse',[2,4,3],12],['cpp_project',[-1,8,8,8,3],1]
])
for(const [id] of samples){
  for(const part of ['ask','clue','why'])assert.ok(predictions[id][part]?.length>10,id+' '+part)
}
const cpu=process.argv.includes('--cpu')
const {session,home,stop}=await serve(17517)
try{
  const {api}=await session()
  const call=(op,extra={},ok=true)=>api('scaffold',{op,...extra},ok)
  const open=await call('open')
  assert.equal(open.units.length,8)
  assert.equal(open.units.filter(r=>r.passed).length,0)
  const first=open.units[0]
  const project=(op,values,ok)=>call(op,{...values,project:trainingId},ok)
  await checkEdgePlan(project,cpu)
  assert.equal((await call('open')).days.length,0)
  assert.match((await call('open',{project:'unknown'},false)).error,/未知实训项目/)
  assert.match((await call('save',{...first,code:'1'.repeat(4001)},false)).error,/4000/)
  assert.match((await call('check',{id:'unknown'},false)).error,/没有这节/)
  assert.match((await call('project',{},false)).error,/通过八节/)
  assert.match((await call('transfer',{...first,answer:'0 0 0 1'},false)).error,/先运行/)
  assert.equal((await call('quiz',{...first,answer:0})).ok,false)
  assert.match((await call('quiz',{...first,answer:2},false)).error,/选项/)
  assert.ok(matchAnswer(checks.pack,'[０，０，０，１]'))
  assert.ok(!matchAnswer(checks.pack,'0 0 0'))
  assert.ok(!matchAnswer(checks.pack,'[0,0,0,1,]'))
  assert.ok(matchAnswer(checks.predict,'会。'))
  const saved=await call('save',{...first,code:'def pack(x, mask):\n    return x\n',hint:1,passed:true})
  assert.equal(saved.record.passed,false)
  assert.equal((await call('save',first)).conflict,true)
  assert.equal((await call('solution',first)).conflict,true)
  const other=await session()
  const doc=(await other.api('scaffold',{op:'open'})).units[0]
  assert.deepEqual(doc,saved.record)
  assert.equal(doc.attempts,0)
  const revealed=await call('solution',doc)
  assert.match(revealed.code,/torch.cat/)
  assert.equal(revealed.record.code,doc.code)
  assert.equal(revealed.record.revealed,true)
  assert.equal(revealed.record.passed,false)
  assert.equal((await call('save',{...revealed.record,hint:0})).record.hint,1)
  assert.equal(JSON.parse(readFileSync(join(home,'scaffold-v1.json'))).units.length,1)
  for(const u of units){
    const row=(await call('open')).units.find(r=>r.id===u.id)
    const q=checks[u.id]
    const quiz=await call('quiz',{...row,answer:q.correct})
    assert.equal(quiz.record.quiz,true)
    assert.equal(quiz.record.passed,false)
    assert.equal((await call('solution',row)).conflict,true)
    const solution=await call('solution',quiz.record)
    assert.ok(solution.code.startsWith('def '+u.id+'('))
    assert.equal(u.hints.length,3)
    assert.ok(readFileSync(join('examples','edge_starter',u.caller),'utf8').includes(u.call),u.id+' caller changed')
    assert.notEqual(u.starter,solution.code)
    if(cpu){
      assert.equal(open.available,true,'Set EDGELAB_TORCH_PYTHON to a CPU environment')
      if(u.id==='pack'){
        for(const code of ['def pack(x, mask):\n    import pathlib\n    return x','def pack(x, mask):\n    return open("arbitrary")',u.starter]){
          const bad=(await call('save',{...(await call('open')).units[0],code})).record
          const answer=await call('check',bad)
          assert.equal(answer.result.ok,false)
          assert.ok(answer.result.line>0)
          if(code===u.starter){
            assert.equal(answer.result.line,2)
            assert.deepEqual(answer.result.expected,[3,0,1,0])
          }
        }
      }
      const current=(await call('open')).units.find(r=>r.id===u.id)
      const correct=(await call('save',{...current,code:solution.code})).record
      const res=await call('check',correct)
      assert.ok(res.result.ok,JSON.stringify(res.result))
      assert.ok(res.record.passed)
      assert.ok(res.result.checks.length>=2)
      const wrong=await call('transfer',{...res.record,answer:'?？'})
      assert.equal(wrong.ok,false)
      assert.equal(wrong.record.transfer,false)
      const answer=typeof q.answer[0]==='number'?q.answer.join(' '):q.answer[0]
      const transfer=await call('transfer',{...res.record,answer})
      assert.equal(transfer.record.transfer,true)
      assert.equal(transfer.record.passed,true)
      console.log('CPU',u.id,res.result.checks.length)
    }
  }
  if(cpu){
    const rows=(await call('open')).units
    const revs=Object.fromEntries(rows.map(r=>[r.id,r.rev]))
    const summary=await call('project',{revs})
    assert.ok(summary.ok,JSON.stringify(summary))
    assert.equal(summary.report.parameters,58)
    assert.equal(summary.report.checked_rows,72)
    assert.ok(summary.report.max_abs_error<=1e-5)
    assert.equal(summary.report.timings.pytorch.repeats,200)
    const {probe}=summary.report
    assert.equal(probe.class_flips,0)
    assert.equal(probe.checked_rows,72)
    assert.ok(probe.max_abs_error<=1e-5)
    for(const path of ['prepared','fresh','reuse']){
      const t=probe.timings[path]
      assert.equal(t.repeats,432)
      assert.ok(t.p95_ms>=t.p50_ms&&t.p50_ms>0&&!t.samples_ms)
    }
    for(const op of ['archive','sample']){
      const {zip}=await call(op,{revs})
      assert.equal(Buffer.from(zip,'base64').subarray(0,2).toString(),'PK')
    }
    const edited=await call('save',{...rows[0],code:units[0].starter})
    assert.equal(edited.record.passed,false)
    assert.equal(edited.record.transfer,false)
    const extra=await project('open')
    assert.ok(extra.rewrite.passed&&extra.port.passed&&extra.days[0].done)
    assert.match((await call('archive',{revs},false)).error,/通过八节/)
    console.log('CPU project, parity, distributions, exports, invalidation OK')
  }
  console.log('Scaffold | course files, drafts, stale tabs, hints and reference disclosure OK')
}finally{stop()}

await import('./toolkit.mjs')
