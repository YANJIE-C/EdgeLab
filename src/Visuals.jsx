import {usePracticeState} from './contexts'
import {useEffect,useId,useState} from 'react'
import {Box,Pause,Play,RotateCcw,StepBack,StepForward} from 'lucide-react'
import {Btn,clamp,cx,fmt,range,Switcher,useTimer} from './shared'

function Tile({x,y,w,h=23,depth=7,lean=9,mode='dim',label,click,aria,small=false}){
  const c={
    dim:['viz-tile-top','viz-tile-front','viz-tile-side','viz-tile-stroke','text-secondary'],
    neighbor:['viz-tile-neighbor-top','viz-tile-neighbor-front','viz-tile-side','viz-tile-neighbor-stroke','info'],
    row:['viz-tile-row-top','viz-tile-row-front','viz-tile-side','viz-tile-row-stroke','accent'],
    on:['viz-tile-active-top','viz-tile-active-front','viz-tile-active-side','viz-tile-active-stroke','viz-tile-active-ink'],
    bad:['danger-soft','danger-line','danger-soft','danger','danger'],
    gold:['signal','warning','warning-line','warning','signal-ink'],
    off:['surface-rail','surface-base','surface-base','border-subtle','text-muted']
  }[mode].map(k=>'var(--'+k+')')
  return <g transform={'translate('+x+' '+y+')'} className={cx('tile',click&&'canPick',mode==='on'&&'selected')} onClick={click}
    aria-label={aria} role={click?'button':undefined} tabIndex={click?0:undefined}
    onKeyDown={e=>{if(click&&['Enter',' '].includes(e.key)){e.preventDefault();click()}}}>
    <path d={'M0 '+h+'h'+w+'v'+depth+'H0Z'} fill={c[1]} stroke={c[3]} strokeWidth=".72"/>
    <path d={'M'+w+' '+h+'l'+lean+' -'+h+'v'+depth+'l-'+lean+' '+h+'Z'} fill={c[2]} stroke={c[3]} strokeWidth=".72"/>
    <path className="lid" d={'M0 '+h+'L'+lean+' 0h'+w+'L'+w+' '+h+'Z'} fill={c[0]} stroke={c[3]} strokeWidth="1.1" strokeLinejoin="round"/>
    <text x={(w+lean)/2} y={h/2+4.4} fill={c[4]} fontSize={small?11:13} fontWeight="600" textAnchor="middle" className="svgnum">{label}</text>
  </g>
}
function ThreadGrid({step,set,lesson,result,blocks=3,width=8,length=24}){
  const guard=lesson.viz==='guard',n=width*blocks
  const active=Math.floor(step/width),thread=step%width
  const pitch=320/width,dx=width===4?25:0,w=pitch-6-dx
  const px=(b,t)=>88+(2-b)*16+t*pitch+dx/2, py=b=>25+b*43
  const pos=px(active,thread)+w/2+5,top=py(active)
  const out=18.1,cell=(472-n*out)/2
  const end=cell+(step+.5)*out
  const bad=step>=length
  const records=lesson.id==='thread_index'?(result?.trace||result?.cases||[]):[]
  const first=records.find(t=>!t.pass&&t.args[1]===width&&t.args[0]<blocks&&t.args[2]<width)
  const test=records.find(t=>JSON.stringify(t.args)===JSON.stringify([active,width,thread]))
  const wrong=test&&!test.pass&&Number.isInteger(test.actual)&&test.actual>=0&&test.actual<n
  const value=step>=length?'跳过':step
  const svgId=useId().replace(/:/g,'')
  return <>
  <svg data-testid="thread-grid" className="gridSvg" viewBox="0 0 472 219" aria-label="线程块到全局下标的映射，点击任意方块切换">
    <defs>
      <linearGradient id={svgId} x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--accent)" stopOpacity=".15"/><stop offset="1" stopColor="var(--accent)" stopOpacity="0"/></linearGradient>
    </defs>
    <g className="svgnum" fill="var(--text-secondary)" fontSize="10.5">
      <text x="16" y="13">Block</text>
      <text x={px(0,0)+5} y="13">threadIdx.x</text>
      <path d={'M'+(px(0,0)+86)+' 10 H428 l-4 -3 m4 3 l-4 3'} fill="none" stroke="var(--border-strong)"/>
    </g>
    {range(blocks).map(b=><g key={b}>
      <path d={'M'+(px(b,0)-7)+' '+(py(b)+34)+'l14 -39h'+(330-dx)+'l-14 39Z'} fill={b===active?'url(#'+svgId+')':'none'} stroke={b===active?'var(--accent-soft)':'var(--surface-active)'} strokeWidth=".8" strokeDasharray="3 3"/>
      <g className="canPick" onClick={()=>set(b*width+thread)}>
        <rect x="15" width="45" y={py(b)+5} height="21" rx="5" fill={b===active?'var(--accent-soft)':'var(--surface-hover)'}/>
        <text className="svgnum" fontSize="12.5" fontWeight="600" fill={b===active?'var(--accent)':'var(--text-secondary)'} x="37.5" textAnchor="middle" y={py(b)+19.3}>B{b}</text>
        <path d={'M64 '+(py(b)+15)+'H'+(px(b,0)-10)} stroke={b===active?'var(--accent-soft)':'var(--border-strong)'} strokeDasharray="3 3"/>
      </g>
      {range(width).map(t=>{
        const i=b*width+t,hidden=i>=length
        return <Tile key={i} x={px(b,t)} y={py(b)} w={w} mode={i===step?hidden?'gold':'on':hidden?'off':b===active?'row':t===thread?'neighbor':'dim'}
          label={t} click={()=>set(i)} aria={'线程块 '+b+'，线程 '+t+'，全局下标 '+i}/>
      })}
    </g>)}
    <path key={step} className="flow" d={'M'+pos+' '+(top+31)+'V149 Q'+pos+' 155 '+((pos+end)/2)+' 160 T'+end+' 182'} fill="none" stroke={bad?'var(--warning)':'var(--accent)'} strokeWidth="1.7" strokeDasharray="4 3" opacity=".95"/>
    {wrong&&<path data-testid="thread-mismatch" d={'M'+pos+' '+(top+31)+'V154 Q'+pos+' 166 '+(cell+(test.actual+.5)*out)+' 180'} fill="none" stroke="var(--danger)" strokeDasharray="3 3"/>}
    <circle cx={pos} cy={top+30} r="2.8" fill={bad?'var(--warning)':'var(--success)'}/>
    <text x={pos<154?348:17} y="170" className="svgnum" fontSize="11" fill="var(--text-secondary)">global index</text>
    <path d={'M'+(end-3)+' 178l3 4 3-4'} fill="none" stroke={bad?'var(--signal)':'var(--accent)'} strokeWidth="1.6"/>
    {range(n).map(i=>{
      const selected=i===step,invalid=i>=length,disturb=wrong&&i===test.actual
      return <g key={i} transform={'translate('+(cell+i*out)+' 185)'} className="canPick" onClick={()=>set(i)}>
        <rect width={out-1.4} height="22" rx="3" fill={selected?bad?'var(--signal)':'var(--accent)':disturb?'var(--danger-soft)':invalid?'var(--surface-elevated)':'var(--surface-active)'} stroke={disturb?'var(--danger)':'none'}/>
        <text x={(out-1.4)/2} y="15" textAnchor="middle" className="svgnum" fontSize="10.5" fontWeight={selected?700:400} fill={selected?(bad?'var(--signal-ink)':'var(--accent-ink)'):invalid?'var(--text-muted)':disturb?'var(--danger)':'var(--text-body)'}>{invalid?'×':i}</text>
      </g>
    })}
  </svg>
  <div className="mathLine" aria-live="polite">
    {guard?<><strong>index</strong><b>{step}</b><span>{bad?'≥':'<'}</span><b>{length}</b><span>→</span><em className={bad?'goldText':''}>{bad?'跳过':lesson.id==='grid_size'?Math.ceil(length/width)+' 个块':'有效'}</em></>:
      <><span className="mathTag">目标下标</span><b title="blockIdx.x">{active}</b><span>×</span><b title="blockDim.x">{width}</b><span>+</span><b title="threadIdx.x">{thread}</b><span>=</span><em>{value}</em></>}
  </div>
  {!guard&&<div className="threadExplain" data-testid="thread-feedback">
    <div className="traceOptions"><span className="targetKey">目标 {step}</span>
      {test&&<span className={test.pass?'targetKey':'mistakeKey'}>实测返回 {test.actual??'非数值'}</span>}
      {first&&<button onClick={()=>set(first.args[0]*width+first.args[2])} data-testid="thread-first-miss">定位首个错误</button>}
    </div>
    {test&&!test.pass&&<div className="pathNote risk">{wrong?'按返回值寻址会落在红色格。':'返回值不在图示范围内。'}判题器逐线程记录返回值，不会按错误下标写入。</div>}
  </div>}
  </>
}
function Readout({left,right,children}){return <div className="readout"><span>{left}</span><strong>{children}</strong><span>{right}</span></div>}
function TinyBars({items}){
  const max=Math.max(...items.map(v=>Math.abs(v[1])),.01)
  return <div className="tinyBars">{items.map(([k,v,label],i)=><div key={i}><span>{k}</span><div className="rail"><i style={{width:Math.max(1,Math.abs(v)/max*100)+'%'}}/></div><b>{label??fmt(v,3)}</b></div>)}</div>
}
function Cells({n,selected=[],onClick,labels,columns,ghost=[],accent=[]}){
  return <div className="cells" style={{'--cols':columns||Math.min(n,8)}}>{range(n).map(i=><button key={i} className={cx(selected.includes(i)&&'hit',ghost.includes(i)&&'ghost',accent.includes(i)&&'accent')} disabled={!onClick} onClick={()=>onClick?.(i)}>{labels?labels[i]:i}</button>)}</div>
}
function Frame({title,caption,children}){return <div className="simFrame"><header>{title}</header><div className="simWork">{children}</div><footer>{caption}</footer></div>}
function Concept({l,step:s,set}){
  const [bits,bitsSet]=useState(32),[lane,setLane]=useState(1),[ch,setCh]=useState(3)
  let a,b,n,v
  switch(l.viz){
    case 'pool': {
      const data=[2,30,6],valid=[0,1,2].filter(i=>s&(1<<i)),values=[-1000,1000,-1000]
      const peak=Math.max(...valid.map(i=>values[i]))
      const exp=values.map((x,i)=>valid.includes(i)?Math.exp(x-peak):0)
      const total=exp.reduce((a,b)=>a+b,0)
      const p=exp.map(v=>total?v/total:0)
      const toggle=i=>set(s^(1<<i))
      return <Frame title="点击任一帧，切换它是否有效" caption="中间那帧分数最大。让它失效，再观察权重如何分配。">
        <Cells n={3} columns={3} labels={data.map((v,i)=>'x = '+v+(valid.includes(i)?' ✓':' ×'))} selected={valid} onClick={toggle}/>
        <Cells n={3} columns={3} labels={values.map(v=>'s = '+v)} onClick={toggle}/>
        <Cells n={3} columns={3} labels={p.map(v=>'p = '+fmt(v,3))} selected={valid} onClick={toggle}/>
        <Readout left="池化输出" right={valid.length+' 个有效帧'}>{fmt(p.reduce((sum,v,i)=>sum+v*data[i],0),4)}</Readout>
      </Frame>
    }
    case 'replay': {
      const inputs=[1,2,3,4,5,6,7,8],seen=[1,1,0,1,1,1,1,1]
      const valid=range(8).filter(i=>i<=s&&i>s-3&&seen[i])
      const betas=valid.map(i=>inputs[i]*2+1)
      let h=0
      const walk=[0]
      for(const b of betas){h=(h+b)/2;walk.push(h)}
      const calls=seen.slice(0,s+1).reduce((a,b)=>a+b,0)
      return <Frame title="width = 3 · 第 3 个时间点丢失" caption="失效窗仍占位置。h 每一步从零开始，用当前有效投影依次递推。">
        <Cells n={8} columns={8} labels={inputs.map((x,i)=>seen[i]?x:'×')} onClick={set} selected={valid} ghost={range(8).filter(i=>i<s-2||i>s)} accent={[s]}/>
        <Cells n={3} columns={3} labels={range(3).map(i=>{const j=s-2+i;return j<0?'空':seen[j]?'a = '+(2*inputs[j]+1):'跳过'})} selected={range(3).filter(i=>seen[s-2+i])}/>
        <Readout left="h" right={'总调用 '+calls}>{walk.map(v=>fmt(v,3)).join(' → ')}</Readout>
      </Frame>
    }
    case 'qdot': {
      const x=[.75,-.75,1.5,90,-80],w=[2,-2,1,3,2],sx=.5,sw=1
      const q=(v,d)=>Math.sign(v)*Math.min(127,Math.round(Math.abs(v/d)))
      const acc=x.slice(0,s+1).reduce((v,c,i)=>v+q(c,sx)*q(w[i],sw),0)
      return <Frame title="sx = 0.5 · sw = 1 · bias = 0.5" caption="上下两行是量化后的输入和权重。最后两个输入会触发饱和。">
        <div className="numPair"><span>x = {x[s]}</span><span>w = {w[s]}</span></div>
        <Cells n={5} columns={5} labels={x.map(v=>q(v,sx))} selected={[s]} onClick={set}/>
        <Cells n={5} columns={5} labels={w.map(v=>q(v,sw))} selected={[s]} onClick={set}/>
        <Readout left={'acc = '+acc} right="浮点输出">{fmt(acc*sx*sw+.5,4)}</Readout>
      </Frame>
    }
    case 'layout':
      a=Math.floor(s/5);b=s%5
      return <Frame title={'传感器 '+a+'   /   帧 '+b+'   /   通道 '+ch} caption="下标按元素计数，手动点选帧和通道。">
        <Cells n={15} columns={5} onClick={set} labels={range(15).map(i=>'R'+Math.floor(i/5)+' · F'+(i%5))} selected={[s]}/>
        <Cells n={14} columns={7} onClick={setCh} selected={[ch]}/>
        <Readout left="offset" right="个 float">{a} × 70 + {b} × 14 + {ch} = {s*14+ch}</Readout>
      </Frame>
    case 'memory':
      n=[20000,100000,1000000,4000000][s]
      v=n*bits/8/1048576
      return <Frame title={n.toLocaleString()+' 个参数'} caption="仅算权重。激活、工作区、框架与进程占用需分别测量。">
        <Switcher items={[[32,'FP32'],[16,'FP16'],[8,'INT8']]} value={bits} onChange={bitsSet}/>
        <TinyBars items={[[bits+' 位权重',v,fmt(v,4)+' MiB'],['FP32 参照',n*4/1048576,fmt(n*4/1048576,4)+' MiB']]}/>
        <Readout left="权重" right="B">{(n*bits/8).toLocaleString()}</Readout>
      </Frame>
    case 'segments':
      n=32;v=Math.ceil((n+s)/8)
      return <Frame title="连续读取 32 个 FP32 · 每行 32 B" caption={'起点偏移 '+s+' 个元素，触及 '+v+' 个 32 B 区段。'}>
        <Cells n={40} columns={8} selected={range(n).map(i=>i+s)} ghost={range(40).filter(i=>i<s||i>=s+32)}/>
        <Readout left="覆盖区段" right={'起点 '+s}>{v} × 32 B</Readout>
      </Frame>
    case 'fusion':
      return <Frame title={'48 个 FP32 元素 · '+(s+1)+' 个阶段'} caption="每个中间结果原本写回、再读出各一次。">
        <div className="fusionFlow">{range(s+1).map(i=><div key={i}><b>算子 {i+1}</b>{i<s&&<small>写 ↔ 读</small>}</div>)}</div>
        <div className="fused">融合后 · 片上传递</div>
        <Readout left="理论节省" right="B">48 × 4 × 2 × {s} = {384*s}</Readout>
      </Frame>
    case 'mask':
      a=s>>1;b=s%2;n=a&&b
      return <Frame title="点击标志切换传感器状态" caption={n?'本路进入编码。':'本路跳过编码，前 16 个位置置零。'}>
        <div className="maskFlags"><button className={a?'hit':''} onClick={()=>set(s^2)}>已安装 <b>{a}</b></button><button className={b?'hit':''} onClick={()=>set(s^1)}>已到达 <b>{b}</b></button></div>
        <Cells n={18} columns={9} selected={n?range(16):[]} labels={[...range(16).map(i=>n?'f'+i:'0'),a,n]} accent={[16,17]}/>
        <Readout left="状态编码" right={'可见 '+n}>2 × {a} + {n} = {2*a+n}</Readout>
      </Frame>
    case 'dot':{
      const x=[1,2,3,-2,1,4],w=[3,4,-1,1,-3,2],sum=x.slice(0,s+1).reduce((a,c,i)=>a+c*w[i],1)
      return <Frame title="按列相乘 · 初值 bias = 1" caption="偏置只在开始加入一次。拖动进度条查看累加器。">
        <Cells n={6} columns={6} selected={[s]} onClick={set} labels={x}/><div className="mathSign">×</div>
        <Cells n={6} columns={6} selected={[s]} onClick={set} labels={w}/>
        <Readout left={'第 '+(s+1)+' 项'} right="累计">{sum-x[s]*w[s]} + ({x[s]} × {w[s]}) = {sum}</Readout>
      </Frame>
    }
    case 'softmax':
      a=1000+s-4;b=1000;v=1/(1+Math.exp(b-a))
      return <Frame title="注意力权重 · 大数稳定性" caption="先同时减去最大值，两个指数都不会大于 1。">
        <div className="numPair"><span>a = {a}</span><span>b = {b}</span></div>
        <TinyBars items={[['权重 a',v,fmt(v*100,1)+'%'],['权重 b',1-v,fmt((1-v)*100,1)+'%']]}/>
        <Readout left="平移后" right="logits">({a-Math.max(a,b)}, {b-Math.max(a,b)})</Readout>
      </Frame>
    case 'gate':
      v=s/20
      return <Frame title="上一状态 0.8 · 候选状态 −0.4" caption="z 越大，保留的旧状态越多。把进度条拉到两个端点试试。">
        <div className="gateScale"><div style={{width:100*v+'%'}}/><span style={{left:100*v+'%'}}/></div>
        <div className="gateEnds"><span>候选 {fmt((1-v)*100,0)}%</span><span>上一状态 {fmt(v*100,0)}%</span></div>
        <Readout left={'z = '+fmt(v,2)} right="新状态">{fmt(v*0.8-(1-v)*0.4,3)}</Readout>
      </Frame>
    case 'lanes':
      n=l.id==='reduction'?lane:s%4
      return <Frame title="每 4 个线程协作 · 48 维点积" caption="每个 lane 间隔 4 取一项，最后再做组内归约。">
        <Cells n={4} columns={4} labels={['lane 0','lane 1','lane 2','lane 3']} onClick={i=>l.id==='reduction'?setLane(i):set(s-s%4+i)} selected={[n]}/>
        <Cells n={48} columns={12} selected={range(12).map(j=>j*4+n)} accent={[l.id==='reduction'?s*4+n:s]} onClick={i=>{if(l.id==='reduction'){setLane(i%4);set(Math.floor(i/4))}else set(i)}}/>
        <Readout left={'lane '+n} right="12 项">{l.id==='reduction'?'第 '+(s+1)+' 项 → '+(s*4+n):'thread '+s+' % 4 = '+n}</Readout>
      </Frame>
    case 'bank':
      return <Frame title="投影缓存 · 3 门 × 48 维 × FP32" caption="蓝色位置可以复用，黄色位置刚写入。隐藏状态从零重算。">
        <div className="bankBars">{range(6).map(i=><div key={i} className={cx(i<5-s&&'emptySlot',i===5&&'freshSlot')}><span>t{i===5?'':'−'+(5-i)}</span><i/><i/><i/></div>)}</div>
        <Readout left="有效投影" right="B">{s+1} × 144 × 4 = {(s+1)*576}</Readout>
      </Frame>
    case 'ring':
      return <Frame title="环形缓存推演 · 容量为 6" caption="探索替代方案。现有 project 实际采用搬移，未采用环形缓存。">
        <Cells n={6} columns={6} labels={range(6).map(i=>'槽 '+i)} selected={[(4+s)%6]} onClick={i=>set((i+2)%6)}/>
        <div className="mathSign">↻</div>
        <Cells n={6} columns={6} labels={range(6).map(i=>'窗 '+((i+2)%6+1))} selected={[(4+s)%6]} onClick={i=>set((i+2)%6)}/>
        <Readout left="head = 4" right="物理槽">(4 + {s}) % 6 = {(4+s)%6}</Readout>
      </Frame>
    case 'reuse':
      return <Frame title="逐项核验复用条件" caption="这是保守校验策略。漏掉一项可能复用到错误的历史。">
        <div className="reuseGrid">{['相同记录','相同掩码','特征一致','正确重叠'].map((label,i)=><button key={i} onClick={()=>set(s^(1<<i))} className={s&(1<<i)?'hit':''}>{label}<b>{(s>>i)&1}</b></button>)}</div>
        <Readout left="决策" right={s===15?'1':'0'}>{s===15?'复用历史输入投影':'重新计算'}</Readout>
      </Frame>
    case 'p95':
      n=10+s;v=Math.ceil(n*.95)-1
      return <Frame title={'已排序的 '+n+' 次请求'} caption="此处使用最近秩，具体实验应报告所用的分位数算法。">
        <div className="samples">{range(n).map(i=><i key={i} className={i===v?'hit':''} style={{height:(12+72*Math.pow((i+1)/n,3))+'%'}}/>)}</div>
        <Readout left="P95" right="从 0 起">第 {v+1} 个 → 下标 {v}</Readout>
      </Frame>
    case 'speed':{
      const row=[[4,1],[6,2],[0.25,0.125],[210,145.5],[32,33]][s]
      a=row[0];b=row[1]
      return <Frame title={['教学样例 · ms','整套部署示例 · ms','固定分配器示例 · ms','CPU 六窗示例 · μs','事件单窗示例 · μs'][s]} caption="加速比用前值除以后值。降幅使用前值作分母。">
        <TinyBars items={[['优化前',a],['优化后',b]]}/>
        <Readout left={fmt(a/b,2)+'×'} right="时延降幅">{fmt((a-b)/a*100,2)}%</Readout>
      </Frame>
    }
    case 'quant':
      a=(s-20)*.25;v=clamp(Math.sign(a)*Math.round(Math.abs(a)/.025),-127,127)
      return <Frame title="对称 INT8 · scale = 0.025" caption="先舍入，再截断。超出可表示范围后会发生饱和。">
        <div className="gateScale quant"><div style={{width:50+v/254*100+'%'}}/><span style={{left:50+v/254*100+'%'}}/></div>
        <div className="gateEnds"><span>−127</span><span>0</span><span>127</span></div>
        <Readout left={'x = '+a} right={'还原 '+fmt(v*.025,3)}>q = {v}</Readout>
      </Frame>
    case 'energy':
      n=(s+1)*25
      return <Frame title="示例整板功率 6 W · 连续 10 秒" caption="这是练习参数。设备到达后用实测功率、时长和窗口数替换。">
        <TinyBars items={[['本次',60000/n,fmt(60000/n,1)+' mJ'],['100 窗参照',600,'600 mJ']]}/>
        <Readout left={n+' 窗'} right="mJ/窗">{fmt(60000/n,1)}</Readout>
      </Frame>
    default:
      return <Frame title="例子推演" caption={l.objective}><Readout left="输入" right="期望">{l.tests[s]?.args?.join(', ')} → {fmt(l.tests[s]?.expected)}</Readout></Frame>
  }
}
const scales={pool:[8,5],qdot:[5,3],replay:[8,3],layout:[15,7],memory:[4,0],segments:[8,1],fusion:[5,2],mask:[4,2],dot:[6,1],softmax:[9,3],gate:[21,15],lanes:[48,7],bank:[6,5],ring:[6,3],reuse:[16,15],p95:[31,10],speed:[5,1],quant:[41,28],energy:[20,3]}
export default function Visuals({lesson:l,jump,active=true}){
  const {work}=usePracticeState()
  const grid=['grid','guard'].includes(l.viz),guard=l.viz==='guard'
  const [width,setWidth]=useState(8)
  const [count,init]=grid?[width*3,guard?19:11]:l.id==='reduction'?[12,3]:scales[l.viz]||[l.tests.length,0]
  const [step,setStep]=useState(init),[play,setPlay]=useState(false)
  const set=i=>{setStep(clamp(i,0,count-1));setPlay(false)}
  useEffect(()=>{if(jump&&l.id==='thread_index'){const [b,sz,t]=jump.args;if([4,8].includes(sz)&&b<3){setWidth(sz);setStep(b*sz+t);setPlay(false)}}},[jump])
  useTimer(()=>{if(step===count-1)setPlay(false);else setStep(v=>Math.min(count-1,v+1))},play&&active?grid?520:760:null)
  const result=work.doc?.old?null:work.doc?.result
  return <section data-testid="edge-visual" className={cx('visual',grid&&'threadVisual')}>
    <header className="visHead">
      <span><Box size={15}/>{grid?'线程映射':'交互推演'}</span>
      {grid&&!guard?<div className="visAdjust">每块线程数<Switcher items={[[4,4],[8,8]]} value={width} onChange={v=>{setWidth(v);setStep(Math.floor(step/width)*v+Math.min(step%width,v-1));setPlay(false)}}/></div>:guard?<span className="dimCode">n = 19 · 3 × 8</span>:<Btn icon={RotateCcw} size={14} title="恢复初始值" onClick={()=>set(init)}/>}
    </header>
    <div className="visualLegend" data-testid="visual-caption">独立示例 · 非调试器{grid&&<span>{guard?'边界判断':'一维线程映射'}</span>}</div>
    {grid?<ThreadGrid step={step} set={set} lesson={l} result={result} width={width} length={guard?19:count}/>:<Concept l={l} step={step} set={set}/>}
    <footer className="visControls">
      <Btn icon={StepBack} size={15} title="上一步" onClick={()=>set((step+count-1)%count)}/>
      <Btn className="play" icon={play?Pause:Play} size={14} title={play?'暂停':'播放推演'} onClick={()=>{if(step===count-1)setStep(0);setPlay(!play)}}/>
      <Btn icon={StepForward} size={15} title="下一步" onClick={()=>set((step+1)%count)}/>
      <input aria-label="推演进度" type="range" min={0} max={count-1} value={step} onChange={e=>set(+e.target.value)} style={{'--progress':100*step/(count-1)+'%'}}/>
      <span>{step+1} <i>/</i> {count}</span>
    </footer>
  </section>
}
