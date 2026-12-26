import {AlertCircle,ArrowRight,Check,CircleCheck,Terminal} from 'lucide-react'
import {Btn,cx} from '../../shared'

function Compare({result:r,unit}){
  if(!r.expected)return null
  if(unit.id==='pack'&&r.expected.length===4&&r.actual?.length===4){
    return <div className="studyMismatch" data-testid="study-mismatch">
      {r.inputs&&<p>本条输入 <code>x = {JSON.stringify(r.inputs.x)}</code>　<code>mask = {JSON.stringify(r.inputs.mask)}</code></p>}
      <div><span>位置</span>{['A 值','B 值','A 标记','B 标记'].map(k=><span key={k}>{k}</span>)}</div>
      {[['实际',r.actual],['预期',r.expected]].map(([key,row])=>
        <div key={key}><span>{key}</span>{row.map((n,i)=>
          <code key={i} className={r.expected[i]!==r.actual[i]?'mismatch':''}>{n}</code>)}</div>)}
    </div>
  }
  return <div className="scDiff">{r.actual&&<span>实际 <code>{JSON.stringify(r.actual)}</code></span>}<span>预期 <code>{JSON.stringify(r.expected)}</code></span></div>
}
export default function Feedback({state,next,gotoLine,anchor,nextText='换个例子试试',runningText}){
  const {result:r,desk,row,busy}=state
  const passed=r?.ok||(!r&&row.passed)
  return <section className={cx('scConsole',passed&&'good',r&&!r.ok&&'miss')} aria-live="polite" ref={anchor} data-testid="sc-feedback" tabIndex={-1}>
    <div className="scConsoleHead">
      {passed?<CircleCheck size={16}/>:r?<AlertCircle size={16}/>:<Terminal size={16}/>}
      <b>{busy==='check'?'正在本机检查…':passed?'测试通过':r?r.environment?'检查运行环境':'再试一次':'测试结果'}</b>
      {r?.line&&<button data-testid="sc-goto" type="button" onClick={()=>gotoLine(r.line,r.column)}>定位第 {r.line} 行</button>}
      {passed&&<Btn look="primary" size={14} icon={ArrowRight} onClick={next} data-testid="sc-next">
        {nextText}</Btn>}
    </div>
    {busy==='check'?<p>{runningText||'首次运行要加载本机环境。接着练会复用它，空闲 90 秒后释放。可以随时停止。'}</p>
      :r?<><p>{r.message}{r.raw&&<code> · {r.raw}</code>}</p>
        <Compare result={r} unit={state.unit}/>
        {r.checks?.length>0&&<ul>{r.checks.map(v=><li key={v}><Check size={13}/>{v}</li>)}</ul>}</>
      :<p>{passed?'已保存这版实现的通过记录。改动后请重新检查。':desk.available?'按 Ctrl + Enter 运行。使用本机 CPU，在练习区只执行本节允许的操作。':'可以先写代码、保存或查看提示。运行测试需要 Python 环境。'}</p>}
  </section>
}
