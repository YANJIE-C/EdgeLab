import {useNavigation} from './contexts'
import {useState,useRef,useEffect,useMemo} from 'react'
import {Activity,ArrowDownToLine,ArrowRight,Bookmark,FlaskConical,FolderOpen,RefreshCw,Sparkles,Upload} from 'lucide-react'
import {api,Btn,cx,dateLabel,Label,Modal,range,saveDownload,Switcher,useStored} from './shared'
import {blank,checkedForm,evaluate,changeUnit,fromFile,methods,platforms,csvTemplate,toJSON,toReport,teachingForm} from '../content/measure.mjs'
import {normalizeChartSpec,useProjects} from './projectsStore'

const num=n=>n==null?'—':String(+n.toPrecision(7))
const delta=n=>n===0?'持平':n==null?'—':(n<0?'上升 ':'降低 ')+Math.abs(n).toFixed(2)+'%'
const blue='var(--info)',mint='var(--accent)'
function Ranks({a,b,unit}){
  const [r,rank]=useState(95)
  const value=(row,p)=>row.ordered[Math.ceil(p*row.n/100)-1]
  const max=Math.max(a.ordered.at(-1),b.ordered.at(-1))
  const x=p=>8+(p-1)/99*292
  const y=n=>91-n/max*78
  const d=row=>range(100).map(k=>(k?'L':'M')+x(k+1)+' '+y(value(row,k+1))).join(' ')
  return <section className="rankPlot">
    <div className="row"><span>分位数对照 · {unit}</span><span className="push"/><b>P{r}</b></div>
    <svg viewBox="0 0 308 109" aria-label="对比分位数，横轴从 P1 到 P100，纵轴为延迟">
      {[13,39,65,91].map(v=><path d={'M8 '+v+' H300'} key={v} stroke="var(--surface-active)" strokeDasharray="3 4"/>)}
      <path d={'M'+x(r)+' 6V91'} stroke="var(--text-primary)" strokeDasharray="2 3"/>
      {[1,25,50,75,95].map(p=><text x={x(p)} y="104" textAnchor={p===1?'start':'middle'} fill="var(--info)" key={p} fontSize="9.5">P{p}</text>)}
      {[a,b].map((row,i)=><g key={i}><path d={d(row)} strokeWidth="1.8" stroke={i?mint:blue} fill="none"/>
        <circle cx={x(r)} cy={y(value(row,r))} r="3.6" fill={i?mint:blue} stroke="var(--surface-canvas)"/></g>)}
    </svg>
    <input type="range" min="1" max="100" aria-label="选择比较的分位数" value={r} onChange={e=>rank(+e.target.value)}/>
    <div className="row"><span style={{color:blue}}>基线 <b>{num(value(a,r))}</b></span><span className="push"/><span style={{color:mint}}>优化 <b>{num(value(b,r))}</b></span></div>
  </section>
}
function Comparison({result,unit}){
  const {a,b,diffs,energy}=result
  return <>
    <table className="metricsTable"><thead><tr><th>{unit}</th><th>基线</th><th>优化</th><th>变化</th></tr></thead>
      <tbody>{['p50','p95','p99'].map(k=><tr key={k}><th>{k.toUpperCase()}</th><td>{num(a?.[k])}</td><td>{num(b?.[k])}</td>
        <td className={cx(diffs?.[k]<0?'goldText':diffs?.[k]>0?'mint':'dim')}>{delta(diffs?.[k])}</td></tr>)}</tbody>
    </table>
    {energy!==null&&<div className="byteEstimate"><span>优化组整板能耗</span><b>{num(energy)} mJ/窗</b></div>}
  </>
}
function Paired({pairs,unit}){
  if(!pairs)return <div className="pairTip">要定位慢窗，请在 CSV 中带上唯一的 window_id。单独粘贴两列数据时只比较分布。</div>
  return <section className="pairView">
    <div className="row"><h3>逐窗核对</h3><div className="push"/><small>按窗口编号配对 · {unit}</small></div>
    <div className="pairCounts"><span className="mint">变快 {pairs.faster}</span><span>持平 {pairs.same}</span><span className={pairs.slower?'goldText':''}>变慢 {pairs.slower}</span></div>
    {pairs.slower>0&&<>
      <table className="metricsTable"><thead><tr><th>窗口编号</th><th>基线</th><th>优化</th><th>增加量</th></tr></thead>
        <tbody>{pairs.worst.map(t=><tr key={t.id}><th>{t.id}</th><td>{num(t.x)}</td><td>{num(t.y)}</td><td className="goldText">+{num(t.diff)}</td></tr>)}</tbody>
      </table>
      <div className="pairTip">按延迟增加量排列，最多展示 5 窗。先回查这些窗口的掩码、历史长度和当时的设备负载。</div>
    </>}
  </section>
}

const legacyRecords=()=>{try{
  const items=JSON.parse(localStorage.getItem('edge:records-v1')||'[]')
  return Array.isArray(items)?items.filter(v=>v?.form&&v.at).slice(0,20):[]
}catch{return []}}
export default function Recorder({onGoAnalysis=null}){
  const {tell,ask}=useNavigation()
  const {active:proj,recordRun}=useProjects()
  const [form,write]=useStored('meter-v1',blank)
  const [past,setPast]=useState({items:[]}),[pending,busy]=useState(false)
  const [preview,confirm]=useState(null),[error,warn]=useState(''),upload=useRef(null)
  const [legacy,old]=useState(legacyRecords)
  const change=(k,value)=>{
    const next={...form,[k]:value}
    if((k==='a'||k==='b')&&form.windowIds){
      delete next.windowIds
      tell('样本已手动修改，窗口编号已解除绑定。重新导入 CSV 可恢复配对。','warn')
    }
    write(next)
  }
  const result=useMemo(()=>evaluate(form),[form])
  const {a,b,powerOk,warnings,report}=result
  const ok=!!(a&&b&&powerOk&&(!form.windowIds||result.pairs))
  const list=async()=>{try{setPast(await api('records'))}catch(e){warn(e.message)}}
  useEffect(()=>{list()},[])
  const record=async()=>{
    if(!ok||pending)return
    busy(true);warn('')
    try{
      setPast(await api('store-record',{form:checkedForm(form)}))
      tell('已写入本机实验记录，可在其他浏览器打开。')
    }catch(e){warn(e.message)}
    finally{busy(false)}
  }
  async function load(ev){
    const f=ev.target.files[0];ev.target.value=''
    if(!f)return
    warn('')
    try{
      if(f.size>1040000)throw Error('文件太大。请导入不超过 5,000 行的 CSV 或本程序导出的 JSON。')
      const imported=fromFile(await f.text(),form)
      confirm({title:f.name,form:imported})
    }catch(e){warn(e.message)}
  }
  const open=async row=>{
    try{
      warn('')
      const rec=await api('get-record',{key:row.id})
      confirm({title:dateLabel(rec.at)+' · 设备记录',form:rec.form})
    }catch(e){warn(e.message)}
  }
  const migrate=async()=>{
    busy(true)
    try{
      for(const row of legacy)await api('store-record',{form:row.form,legacy:row.at})
      localStorage.removeItem('edge:records-v1')
      old([]);await list();tell('已将之前的实验记录迁至本机文件。')
    }catch(e){warn(e.message)}
    finally{busy(false)}
  }
  const unit=v=>{
    try{write(changeUnit(form,v));warn('');if(a||b)tell('两组样本已换算为 '+v+'。')}
    catch(e){warn(e.message)}
  }
  return <div className="labGrid meterGrid">
    <section data-testid="lab-panel" className="labPanel">
      <div className="row recordHeading"><Label color="blue">延迟对照</Label><div className="push"/>
        <Btn icon={FlaskConical} onClick={()=>confirm({title:'练习 · 中位数减半，为什么仍有慢窗？',form:teachingForm()})}>试用样例</Btn>
        <Btn icon={ArrowDownToLine} onClick={()=>saveDownload('EdgeLab-示例模板.csv',csvTemplate,'text/csv')}>下载模板</Btn>
        <Btn icon={Upload} look="outline" onClick={()=>upload.current.click()}>导入 CSV / JSON</Btn>
        <input hidden ref={upload} type="file" accept=".csv,.tsv,.json" onChange={load}/>
      </div>
      <h2>在同一台设备上做对照</h2>
      <div className="row recordFilters">
        <select aria-label="硬件" value={form.platform} onChange={e=>change('platform',e.target.value)}>{platforms.map(v=><option key={v}>{v}</option>)}</select>
        <select aria-label="计时口径" value={form.method} onChange={e=>change('method',e.target.value)}>{methods.map(v=><option key={v}>{v}</option>)}</select>
        <Switcher items={[[ 'ms','ms'],['μs','μs']]} value={form.unit} onChange={unit}/>
      </div>
      {error&&<div className="notice warn" role="alert">{error}</div>}
      {['a','b'].map((k,i)=><label className="recFld" key={k}>
        <span>{i?'优化组':'基线组'} · 每窗延迟 {form.unit}<small>{form[k].trim()?((i?b:a)?.n??0)+' 个样本':'未输入'}</small></span>
        <textarea aria-label={i?'优化组延迟':'基线组延迟'} maxLength={55000} rows="3" value={form[k]} placeholder="输入正数，用空格、逗号或换行分隔。切换单位会换算已有数值。" onChange={e=>change(k,e.target.value)}/>
        {form[k].trim()&&!(i?b:a)&&<small className="goldText">请检查非正数、单位、列名或超过 5,000 个样本。</small>}
      </label>)}
      <div className="row"><label className="recFld"><span>优化组平均功率 W</span><input aria-label="平均功率" type="number" min="0" value={form.power} placeholder="可选" onChange={e=>change('power',e.target.value)}/></label>
        <label className="recFld"><span>同批次总时长 s</span><input aria-label="测量时长" type="number" min="0" value={form.seconds} placeholder="可选" onChange={e=>change('seconds',e.target.value)}/></label></div>
      <label className="recFld"><span>实验条件与发现</span><textarea aria-label="实验条件与发现" maxLength={1600} rows={3} value={form.memo} placeholder="记录权重、掩码、Batch、精度、预热次数、设备功耗模式和输出误差…" onChange={e=>change('memo',e.target.value)}/></label>
      <div className="row recActions"><Btn icon={Bookmark} look="primary" busy={pending} disabled={!ok} onClick={record}>保存实验</Btn>
        <Btn data-testid="rec-send-to-project" icon={FlaskConical} look="soft" disabled={!ok} onClick={()=>{
          const chart=normalizeChartSpec({
            title:`${proj.name||'当前项目'} · ${form.platform} (${form.method})`,
            kind:'bar',
            unit:form.unit,
            labels:['P50','P95','P99'],
            series:[
              {name:'基线组',values:[a.p50,a.p95,a.p99]},
              {name:'优化组',values:[b.p50,b.p95,b.p99]}
            ]
          })
          recordRun({
            at:Date.now(),mode:'record',target:form.platform,name:`${form.platform} · ${form.method}`,
            cmd:`measure:${form.method}`,code:0,durationMs:0,
            stdout:`P50_base: ${a.p50}\nP50_opt: ${b.p50}\nP95_base: ${a.p95}\nP95_opt: ${b.p95}\nP99_base: ${a.p99}\nP99_opt: ${b.p99}${form.memo?'\n'+form.memo:''}`,
            stderr:''
          },chart)
          tell(`已将本组实测写入项目「${proj.name}」并生成对比图！`)
          onGoAnalysis?.()
        }}>写入当前项目</Btn>
        <Btn icon={ArrowDownToLine} look="outline" disabled={!ok} onClick={()=>saveDownload('EdgeLab-benchmark.json',toJSON(form),'application/json')}>导出 JSON</Btn>
        <Btn icon={ArrowDownToLine} look="outline" disabled={!ok} onClick={()=>saveDownload('EdgeLab-延迟对照.md',toReport(form),'text/markdown')}>导出报告</Btn>
        <Btn icon={Sparkles} disabled={!ok} onClick={()=>ask('检查实验条件',report,{scope:'review-measurement'})}>问导师</Btn></div>
      <div className="recHelp">输入草稿留在当前浏览器。保存实验后，原始样本与条件会写入本机，并随学习数据一起备份。</div>
      <Paired pairs={result.pairs} unit={form.unit}/>
    </section>
    <div data-testid="lab-panel" className="labPanel readLab">
      <h3><Activity size={17}/>延迟与能耗</h3>
      <Comparison result={result} unit={form.unit}/>
      {a&&b?<Ranks a={a} b={b} unit={form.unit}/>:<div className="rankEmpty"><FlaskConical size={23}/>输入两组样本可拖动查看分位数</div>}
      {(form.a||form.b||!powerOk)&&warnings.length>0&&<div className="notice warn">{warnings.map(w=><div key={w}>{w}</div>)}</div>}
      <p>分位数用最近秩，图中两组数据分别排序。整板平均功率与总时长须覆盖优化组所有有效窗口，包括空闲功耗。</p>
      <div className="row recordListTitle"><h3>本机记录 <small>{past.count||0} 份</small></h3><div className="push"/><Btn icon={RefreshCw} title="刷新本机实验" onClick={list}/></div>
      {!!legacy.length&&<div className="row recActions"><Btn look="outline" busy={pending} onClick={migrate}>迁移旧浏览器中的 {legacy.length} 份实验</Btn>
        <Btn icon={ArrowDownToLine} onClick={()=>saveDownload('EdgeLab-旧实验备份.json',JSON.stringify(legacy,null,2),'application/json')}>备份旧记录</Btn></div>}
      {past.broken>0&&<div className="notice warn">{past.broken} 份记录无法解析，原文件已保留。</div>}
      {!past.items.length?<p>保存后可在这里打开历史数据。</p>:past.items.map(rec=><button className="savedRun" key={rec.id} onClick={()=>open(rec)}>
        <span>{rec.platform} · {rec.method}<small>{dateLabel(rec.at)} · {rec.n.join(' / ')} 窗</small></span><span>P95 {delta(rec.p95)}</span><ArrowRight size={14}/></button>)}
      {past.count>50&&<small>此处显示最近 50 份，旧文件仍在 .local/measurements。</small>}
    </div>
    {preview&&<Modal title="核对后载入" icon={FolderOpen} onClose={()=>confirm(null)} foot={<>
      <Btn onClick={()=>confirm(null)}>取消</Btn>
      <Btn look="primary" onClick={()=>{write(preview.form);confirm(null);tell('已载入表单，历史记录保持不变。')}}>载入表单</Btn></>}>
      <p className="introText">{preview.title}</p>
      <p>{preview.form.platform} · {preview.form.method} · {evaluate(preview.form).a.n} / {evaluate(preview.form).b.n} 窗</p>
      <Comparison result={evaluate(preview.form)} unit={preview.form.unit}/>
      {preview.form.windowIds&&<p className="footSmall">已保留 {preview.form.windowIds.length} 个窗口编号。手动改写样本后将解除配对。</p>}
      <p className="footSmall">载入会替换当前输入草稿。{preview.form.platform==='教学样例'?'这是合成数据，用于练习分析尾延迟。':'CSV 使用当前设备和计时口径，同时清空之前的功耗与备注。'}</p>
    </Modal>}
  </div>
}
