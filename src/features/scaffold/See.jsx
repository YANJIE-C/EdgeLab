import {useState} from 'react'
import {ArrowRight,Radio,RadioTower} from 'lucide-react'
import {cx} from '../../shared'

export default function See({id}){
  const [a,toggleA]=useState(true),[b,toggleB]=useState(false),[k,pick]=useState(2)
  const [slow,drag]=useState(9),[steps,advance]=useState(0)
  const width=[4,8,16][k-1]
  const chunk=Array.from({length:Math.ceil(5/k)},(_,i)=>Math.min(5-i*k,k))
  const weight=0.75**steps
  const samples=[1,1,1,1,slow]
  return <div className="scDemo" data-testid="sc-demo">
    {id==='pack'?<>
      <strong>点击传感器，模拟断开或恢复</strong>
      <div className="scInputs">{[[a,toggleA,3],[b,toggleB,8]].map(([visible,flip,value],i)=>{
        const I=visible?RadioTower:Radio
        return <button key={i} aria-pressed={visible} data-testid={'sc-sensor-'+i} type="button" onClick={()=>flip(!visible)}>
          <I size={16}/><b>{i?'B':'A'} · {value}</b><span>{visible?'在线':'缺失'}</span></button>
      })}</div>
      <svg className="studyWire" aria-hidden="true" viewBox="0 0 400 46" preserveAspectRatio="none">
        <path className={a?'':'cut'} d="M96 0 C96 23 47 20 47 46 M96 0 C96 23 254 19 254 46"/>
        <path className={b?'':'cut'} d="M304 0 C304 28 146 13 146 46 M304 0 C304 23 353 20 353 46"/>
      </svg>
      <div className="scBits" aria-live="polite">
        <div><span>{a?3:0}</span><span>{b?8:0}</span><small>可见值</small></div>
        <div><span>{+a}</span><span>{+b}</span><small>标记</small></div>
      </div>
      {!a&&!b&&<p>两路都不可见。实际服务可拒答或等待新数据，模型分数不代表有可靠证据。</p>}
    </>:id==='batches'?<>
      <strong>5 条记录怎样分批？</strong>
      <label>每批最多 {k} 条<input type="range" min="1" max="4" value={k} onChange={e=>pick(+e.target.value)}/></label>
      <div className="scChunks">{chunk.map((n,i)=><div key={i}>{Array.from({length:n},(_,j)=><i key={j}/>)}</div>)}</div>
      <p>一共 {chunk.length} 批，最后一批有 {chunk.at(-1)} 条。每个小方块都带着自己的标签。</p>
    </>:id==='build_layers'?<>
      <strong>改变隐藏层宽度试试</strong>
      <div className="scNumbers">{[4,8,16].map((n,i)=><button key={n} type="button" aria-pressed={width===n} onClick={()=>pick(i+1)}>{n} 列</button>)}</div>
      <div className="scFlow"><b>4</b><ArrowRight size={16}/><b>{width}</b><ArrowRight size={16}/><b>2</b></div>
      <p>含偏置一共 5 × {width} + ({width} + 1) × 2 = <strong>{7*width+2}</strong> 个参数。练习请用 8 列。</p>
    </>:id==='train_step'?<>
      <strong>一次更新会改变什么？</strong>
      <p>用一个权重 w 演示。设损失为 w² / 2，梯度就是 w，学习率为 0.25。</p>
      <div className="scFlow"><b>w = {weight.toFixed(3)}</b><ArrowRight size={16}/><b>{(weight**2/2).toFixed(3)}</b></div>
      <p>第 {steps} 步 · 左边是权重，右边是损失。项目训练使用交叉熵。</p>
      <div className="scNumbers"><button type="button" disabled={steps>=12} onClick={()=>advance(steps+1)}>更新一步</button><button type="button" onClick={()=>advance(0)}>还原</button></div>
    </>:id==='predict'?<>
      <strong>试着分别打开两个开关</strong>
      <div className="scNumbers"><button type="button" aria-pressed={b} onClick={()=>toggleB(!b)}>eval()</button><button type="button" aria-pressed={a} onClick={()=>toggleA(!a)}>推理模式</button></div>
      <p>Dropout 随机丢弃 <b>{b?'关闭':'开启'}</b></p><p>前向记录梯度 <b>{a?'关闭':'开启'}</b></p>
      <p>假设参数需要梯度，初始模型处于训练模式。</p>
    </>:id==='percentiles'?<>
      <strong>调大最后一次耗时</strong>
      <label>第 5 次 · {slow} ms<input data-testid="sc-outlier" type="range" min="1" max="41" value={slow} onChange={e=>drag(+e.target.value)}/></label>
      <div className="scBars">{samples.map((ms,i)=><i key={i} style={{height:(5+ms*1.16)+'px'}}><small>{ms}</small></i>)}</div>
      <div className="scStat">{[['均值',(4+slow)/5],['P50',1],['P95',1+0.8*(slow-1)]].map(([key,value])=><div key={key}><small>{key}</small><b>{value.toFixed(1)}</b></div>)}</div>
      <p>单位为 ms。P95 的位置是 4 × 0.95 = 3.8，落在第 4 与第 5 个数之间。</p>
    </>:<>
      <strong>试一次不匹配的输入</strong>
      <div className="scNumbers">{[1,2].map(n=><button key={n} type="button" aria-pressed={n===(a?1:2)} onClick={()=>toggleA(n===1)}>批大小 {n}</button>)}</div>
      <div className="scFlow"><b>[{a?1:2}, 4]</b><ArrowRight size={16}/><b className={cx(!a&&'scMiss')}>{a?'[1, 2]':'形状不符'}</b></div>
      <p>{a?'一行输入产生一行两个类别分数。':'当前导出固定为一行。可逐行请求，或重新导出支持动态批大小的模型。'}</p>
    </>}
  </div>
}
