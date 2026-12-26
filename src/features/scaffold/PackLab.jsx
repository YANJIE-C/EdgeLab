import {useState} from 'react'
import {ArrowDown,ArrowRight,Radio,RadioTower} from 'lucide-react'

export const originalPair={a:true,b:false,zero:false}

function sample({a,b,zero}){
  const x=[3,zero?0:8],mask=[Number(a),Number(b)]
  return {x,mask,kept:x.map((n,i)=>n*mask[i])}
}

export function Sensors({pair,setPair}){
  const {a,b,zero}=pair
  const {x,mask,kept}=sample(pair)
  return <div className="scDemo packDemo" data-testid="sc-demo">
    <div className="scInputs">
      {['A','B'].map((key,i)=>{
        const on=i?b:a,I=on?RadioTower:Radio
        const title=key+(on?' 在线，点击模拟失联':' 缺失，点击恢复读数')
        return <button key={key} aria-pressed={on} data-testid={'sc-sensor-'+i} type="button" title={title}
          onClick={()=>setPair(i?{...pair,b:!b}:{...pair,a:!a})}>
          <I size={16}/><b>{key} · {on?'':'旧值 '}{x[i]}</b><span>{on?'在线':'缺失'}</span></button>
      })}
    </div>
    <svg className="studyWire" aria-hidden="true" viewBox="0 0 400 46" preserveAspectRatio="none">
      <path className={a?'':'cut'} d="M96 0 C96 23 47 20 47 46 M96 0 C96 23 254 19 254 46"/>
      <path className={b?'':'cut'} d="M304 0 C304 28 146 13 146 46 M304 0 C304 23 353 20 353 46"/>
    </svg>
    <div className="scBits" aria-live="polite" data-testid="pack-values">
      <div><span>{kept[0]}</span><span>{kept[1]}</span><small>A、B 可见读数</small></div>
      <div><span>{mask[0]}</span><span>{mask[1]}</span><small>A、B 在线标记</small></div>
    </div>
    <div className="packCase">
      <button type="button" data-testid="pack-zero" onClick={()=>setPair({a,b:true,zero:!zero})}>
        {zero?'让 B 实测 8':'让 B 实测 0'}<ArrowRight size={14}/></button>
      <span role="status">{!a&&!b?'两路都缺失，服务可等待下一条。':!b?'失联后，旧值 '+x[1]+' 不能给模型。':zero?'读数变成 0，B 仍然在线。':'B 现在有一条新读数。'}</span>
    </div>
  </div>
}

const row=values=>'[['+values.join(', ')+']]'
export function TensorTrace({pair}){
  const [axis,pick]=useState(1)
  const {x,mask,kept}=sample(pair)
  const rows=axis?[[...kept,...mask]]:[kept,mask]
  return <div className="packTrace" data-testid="pack-trace">
    <p>这里的张量像一张数字表。一行是一次观测，A、B 各占一列。</p>
    <div className="packMath">
      <div><small>原读数</small><code>x = {row(x)}</code></div>
      <div><small>在线标记</small><code>mask = {row(mask)}</code></div>
      <div><small>逐格相乘</small><code>x * mask → {row(kept)}</code></div>
    </div>
    <details className="scWords packCreate"><summary>为什么有两层方括号？</summary>
      <p>内层是同一条记录的两路读数，外层装多条记录。只写一层会丢掉“有几条记录”这一维。</p>
      <code className="packExample">{'import torch\nx = torch.tensor([['+x.join('., ')+'.]])\nmask = torch.tensor([['+mask.join('., ')+'.]])'}</code>
      <p>Python 的列表用方括号包起来。torch.tensor 把列表变成张量，数字后的小数点表示浮点数。这里 x 的形状是 [1, 2]，写成 torch.tensor([3., 8.]) 则是 [2]。</p>
    </details>
    <div className="packAxis" role="group" aria-label="切换拼接维度">
      {[[1,'向右拼',ArrowRight],[0,'向下拼',ArrowDown]].map(([n,title,Icon])=>
        <button key={n} type="button" aria-pressed={axis===n} data-testid={'pack-dim-'+n} onClick={()=>pick(n)}>
          <Icon size={14}/>{title} <code>dim={n}</code>
        </button>)}
    </div>
    <div className="packShape" aria-live="polite" data-testid="pack-shape">
      <div>{rows.map((r,i)=><div key={i}>{r.map((v,j)=>
        <code key={j} className={i||j>=2?'flag':''}>{v}</code>)}</div>)}</div>
      <span><b>{rows.length} 行 × {rows[0].length} 列</b>{axis?'一条记录带上自己的标记。':'标记变成了另一条记录。'}</span>
    </div>
    <p><code>torch.cat</code> 负责拼接。维度从 0 数起，第 0 维是行，第 1 维是列。试着切换方向，看看哪种能保留一行。</p>
  </div>
}

export function PackReview(){
  const [pair,setPair]=useState(originalPair)
  return <><Sensors pair={pair} setPair={setPair}/><TensorTrace pair={pair}/></>
}
