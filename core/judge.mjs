import {cppFeedback} from './cpp-feedback.mjs'
import {compile,diagnostic} from './compiler.mjs'
export {closeCompiler,diagnostic} from './compiler.mjs'

export function compare(values,tests,integer=false){
  return tests.map((test,i)=>{
    const actual=Number.isFinite(values[i])?values[i]:null
    const pass=actual!==null&&Math.abs(actual-test.expected)<=(integer?0:1e-6*Math.max(1,Math.abs(test.expected)))
    return {...test,actual,pass}
  })
}
export async function judge(lesson, code, stdin=''){
  const traceInputs=!lesson.exploring&&lesson.id==='thread_index'?[4,8].flatMap(width=>
    Array.from({length:width*3},(_,i)=>({args:[Math.floor(i/width),width,i%width],expected:i,hidden:true}))
  ):[]
  const {id,name,tests}=lesson
  const result=await compile({id,name,tests:[...tests,...traceInputs],harness:lesson.cpp?lesson.harness:''}, code, stdin)
  if(lesson.cpp&&result.status==='compile'&&/observe\.cpp:.*error:/.test(result.raw||'')&&!result.errorLine){
    result.hint='测试程序无法按约定调用你的接口。核对形参的类型、引用符号和函数名。展开“测试怎样调用”可以看到调用方。'+(result.hint?.startsWith('从第一条')?'':' '+(result.hint||''))
  }
  if(result.status!=='checked')return result
  const cases=compare(result.values,lesson.tests,/^int\s/.test(lesson.signature))
  const trace=compare(result.values.slice(lesson.tests.length),traceInputs,true)
  if(cases.every(t=>t.pass)&&trace.some(t=>!t.pass))cases.push(trace.find(t=>!t.pass))
  const failed=cases.find(t=>!t.pass)
  const markers = diagnostic(result,code).markers
  let hint=failed?(lesson.cpp?cppFeedback(lesson,failed):lesson.reason):''
  if(failed&&lesson.id==='thread_index'){
    const [block,size,id]=failed.args
    if(lesson.exploring&&failed.actual===id)hint='你返回了块内编号 '+id+'。检查第 '+block+' 号块之前已有多少个线程。'
    else if(failed.actual===id&&trace.some(t=>t.args[0]===0&&t.args[1]===size&&t.args[2]===id&&t.actual===id))hint='第 0 块和第 '+block+' 块里的 '+id+' 号线程都返回了 '+id+'。把图中的线程块切换一下，看看每块的起点相差多少。'
    else if(failed.actual===block*size)hint='你已经算出块的起点，再从这里数到块内的第 '+id+' 号线程。'
    else if(size!==8&&failed.actual===block*8+id)hint='这组输入每块有 '+size+' 个线程。哪一个参数可以替代写死的 8？'
  }
  if(failed&&lesson.id==='project_replay'){
    const cost=cases.find(c=>c.args.at(-1)===1&&!c.pass)
    const outputs=cases.filter(c=>c.args.at(-1)===0)
    const wrong=outputs.find(t=>!t.pass)
    if(!wrong&&cost)hint='所有最终状态都对了。但这条输入只应调用 '+cost.expected+' 次 project，你调用了 '+cost.actual+' 次。检查是否在递推时又计算了一遍旧投影。'
    else if(wrong?.args[4]>=0)hint='这条输入在下标 '+wrong.args[4]+' 切换记录。先确认有效位已清空，再处理刚到达的数据。'
    else if(wrong?.args[1].includes(0))hint='检查 seen=0 的时间点。它要占据一个时间位置，递推时跳过，不能让过期窗继续留在缓存里。'
  }
  if(failed && failed.actual===null)hint='结果不是有限数。优先排查除零或指数溢出。'
  return {status:failed?'fail':'pass',cases,trace,passed:cases.filter(t=>t.pass).length,
    hint,markers,raw:result.raw,output:result.output,compileMs:result.compileMs}
}
