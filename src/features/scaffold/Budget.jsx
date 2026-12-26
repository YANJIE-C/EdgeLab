import {useState} from 'react'
import {ArrowDownToLine,RotateCcw} from 'lucide-react'
import {Btn} from '../../shared'
import {scenario,simulate,deadlineMs} from '../../../content/edge-scenario.mjs'

const fmt=n=>n===null?'不可达':n.toFixed(2)
const titles={edge:'只在端上',cloud:'只发到云',choice:'按估计择快'}
const controls=[['mbps','带宽',4,80,4,'Mbps'],['rtt','往返延迟',0,60,1,'ms'],['estimated','估计排队',0,24,1,'ms']]

function Times({row}){
  const max=10*Math.ceil(Math.max(40,row.edge,row.estimate,row.cloud)/10)
  return <div className="budgetBars" style={{'--limit':deadlineMs/max*100+'%'}} data-testid="budget-bars">
    {[['留在端上',row.edge],['发云估计',row.estimate],['发云实际',row.cloud]].map(([name,ms])=>
      <div key={name}>{name}<span aria-hidden="true"><i className={ms>deadlineMs?'over':''} style={{width:ms/max*100+'%'}}/></span><b>{fmt(ms)} ms</b></div>)}
    <small>虚线是 {deadlineMs} ms 时限，右端是 {max} ms。{row.toCloud?row.cloud>deadlineMs?'选云超时。':'选云按时。':row.edge>deadlineMs?'本地超时。':'本地按时。'}</small>
  </div>
}

export default function Budget({append}){
  const [s,set]=useState(scenario),[index,select]=useState(0)
  const {rows,summary}=simulate(s)
  const active=rows[index]
  const slower=rows.findIndex(r=>s.online&&r.choice>Math.min(r.edge,r.cloud))
  function record(){
    append(['模拟 · '+(s.online?s.mbps+' Mbps，往返 '+s.rtt+' ms，估计排队 '+s.estimated+' ms':'断网')+'，时限 '+deadlineMs+' ms',
      ...summary.map(r=>titles[r.key]+'　P50 / P95（ms） '+fmt(r.p50)+' / '+fmt(r.p95)+'，超时或失败 '+r.missed+'/'+rows.length+'，发云 '+r.sent+' 条'),
      '第 '+(index+1)+' 条选'+(active.toCloud?'云':'端')+'，实际耗时 '+fmt(active.choice)+' ms。'].join('\n'))
  }
  return <section className="budgetLab" data-testid="edge-budget">
    <h3>模拟 20 条请求，哪些值得发云？</h3>
    <p>每条限时 {deadlineMs} ms。假设两端质量相同，本地用时已知，云端计算固定 4 ms。只有实际排队时间要等请求结束才知道。全程离线，数字来自教学假设。</p>
    <div className="budgetControls">{controls.map(([key,title,min,max,step,unit])=>
      <label key={key}>{title}<b>{s[key]} {unit}</b>
        <input type="range" min={min} max={max} step={step} disabled={!s.online} value={s[key]} data-testid={'budget-'+key}
          onChange={e=>set({...s,[key]:Number(e.target.value)})}/></label>)}</div>
    <div className="budgetRow"><label><input type="checkbox" checked={!s.online} onChange={()=>set({...s,online:!s.online})} data-testid="budget-offline"/> 模拟断网</label>
      <Btn icon={RotateCcw} onClick={()=>{set(scenario);select(0)}}>恢复初始值</Btn></div>
    <div className="budgetInspect">
      <div className="budgetRow">
        <label>拆开看 <select value={index} onChange={e=>select(Number(e.target.value))} data-testid="budget-select">
          {rows.map((r,i)=><option key={i} value={i}>第 {i+1} 条</option>)}
        </select></label>
        {slower>=0&&<Btn data-testid="budget-counter" onClick={()=>select(slower)}>看一次选错</Btn>}
      </div>
      {s.online?<div aria-live="polite" data-testid="budget-example">
        <p>传输用时　{active.kb} kB × 8 ÷ {s.mbps} Mbps = {fmt(active.transfer)} ms</p>
        <p>估计发云　{fmt(active.transfer)} + {s.rtt} 往返 + {s.estimated} 排队 + 4 计算 = {fmt(active.estimate)} ms。端上用时 {active.edge} ms。</p>
        <Times row={active}/>
        <p><strong>选{active.toCloud?'云':'端'}</strong> · 模拟排队 {active.queue} ms，云端共需 {fmt(active.cloud)} ms。{active.choice>Math.min(active.edge,active.cloud)?'这条请求选慢了 '+fmt(active.choice-Math.min(active.edge,active.cloud))+' ms。':'这条请求选到了较快或并列的路径。'}</p>
      </div>:<p role="status">断网时纯云请求无法完成。协同策略在发送前发现断网，直接在本地执行，本条需 {active.edge} ms。</p>}
    </div>
    <table className="budgetResults"><caption>先逐请求计总时长，再求分位数，单位为 ms</caption>
      <thead><tr><th>策略</th><th>P50</th><th>P95</th><th>超时或失败</th><th>发云</th></tr></thead>
      <tbody>{summary.map(r=><tr key={r.key} data-testid={'budget-'+r.key}>
        <th>{titles[r.key]}</th><td>{fmt(r.p50)}</td><td>{fmt(r.p95)}</td><td>{r.missed}</td><td>{r.sent}</td>
      </tr>)}</tbody>
    </table>
    <div className="budgetRow"><small>kB 用十进制。估计相同时留在本地。</small>
      <Btn icon={ArrowDownToLine} look="soft" data-testid="budget-append" onClick={record}>把这次模拟写入草稿</Btn></div>
  </section>
}
