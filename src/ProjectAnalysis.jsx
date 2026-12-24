import {useEffect,useMemo,useState} from 'react'
import {
  BarChart3,CalendarRange,Check,CheckCircle2,Compass,Download,FileText,FlaskConical,
  GitCompareArrows,Pencil,Play,Plus,RefreshCw,Save,Sparkles,Trash2,Wand2,X
} from 'lucide-react'
import {useNavigation} from './contexts'
import {api,Btn,CopyButton,cx,dateLabel,Modal,saveDownload} from './shared'
import Coach from './Coach'
import {ChartView} from './ExperimentBench'
import {parseBlueprintReply} from './blueprintData'
import {normalizeChartSpec,parseChartFromText,useProjects} from './projectsStore'
import {buildWeeklyDigest,diffRuns} from './researchTools'

function extractNumericMap(text){
  const out={}
  const lines=String(text||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  for(const line of lines){
    const m=line.match(/^([A-Za-z\u4e00-\u9fa5][A-Za-z0-9_\u4e00-\u9fa5 /()-]{0,24})\s*[:=]\s*(-?\d+(?:\.\d+)?)\s*([%a-zA-Zμ/]*)$/)
    if(!m)continue
    const key=m[1].trim()
    const val=Number(m[2])
    if(Number.isFinite(val)&&!(key in out))out[key]=val
  }
  return out
}

function buildComparisonChart(records,projName){
  if(!records.length)return null
  const maps=records.map(r=>({
    label:(r.name||r.cmd||'记录').slice(0,18),
    vals:r.metricsMap||extractNumericMap(r.stdout||'')
  }))
  const keys=[...new Set(maps.flatMap(m=>Object.keys(m.vals)))].slice(0,5)
  if(!keys.length)return null
  if(records.length===1){
    return normalizeChartSpec({
      title:`${projName||'项目'} · ${maps[0].label}`,
      kind:'bar',
      labels:keys,
      series:[{name:maps[0].label,values:keys.map(k=>maps[0].vals[k]??0)}]
    })
  }
  return normalizeChartSpec({
    title:`${projName||'项目'} · 多组实验记录对比`,
    kind:'bar',
    labels:maps.map(m=>m.label),
    series:keys.map(k=>({name:k,values:maps.map(m=>Number.isFinite(m.vals[k])?m.vals[k]:0)}))
  })
}

export default function ProjectAnalysis({onGoBench,onOpenRef}){
  const {openModal,tell}=useNavigation()
  const {active:proj,updateActive,recordRun}=useProjects()

  const runs=proj.runs||[]
  const experiments=proj.experiments||[]

  // Selected experiment run IDs for side-by-side comparison & AI analysis
  const [selectedIds,setSelectedIds]=useState(()=>runs.slice(0,3).map(r=>r.id))
  const [diskRecords,setDiskRecords]=useState([])
  const [diskBusy,setDiskBusy]=useState(false)

  // Manual add / edit experiment record
  const [addOpen,setAddOpen]=useState(false)
  const [recName,setRecName]=useState('')
  const [recCmd,setRecCmd]=useState('')
  const [recMetrics,setRecMetrics]=useState('')
  const [editId,setEditId]=useState('')
  const [editName,setEditName]=useState('')
  const [editOut,setEditOut]=useState('')

  // AI designer & refactor state
  const [autoApply,setAutoApply]=useState(true)
  const [preset,setPreset]=useState(null)
  const [lastReply,setLastReply]=useState('')
  const [appliedMsg,setAppliedMsg]=useState('')

  // Run A vs Run B Diff comparator
  const [diffAId,setDiffAId]=useState(()=>runs[1]?.id||runs[0]?.id||'')
  const [diffBId,setDiffBId]=useState(()=>runs[0]?.id||'')
  const runA=useMemo(()=>runs.find(r=>r.id===diffAId)||runs[1]||runs[0]||null,[runs,diffAId])
  const runB=useMemo(()=>runs.find(r=>r.id===diffBId)||runs[0]||null,[runs,diffBId])
  const runDiff=useMemo(()=>(runA&&runB&&runA.id!==runB.id)?diffRuns(runA,runB):null,[runA,runB])

  // Weekly Group-Meeting Digest modal
  const [digestOpen,setDigestOpen]=useState(false)
  const [digestDays,setDigestDays]=useState(7)
  const [digestText,setDigestText]=useState('')
  const [digestBusy,setDigestBusy]=useState(false)

  const openWeeklyDigest=async(days=digestDays)=>{
    setDigestDays(days)
    setDigestOpen(true)
    setDigestBusy(true)
    try{
      const mem=await api('project-memory',{op:'read',projectId:proj.id}).catch(()=>({content:''}))
      setDigestText(buildWeeklyDigest(proj,{memoryMd:mem?.content||'',days}))
    }finally{setDigestBusy(false)}
  }

  useEffect(()=>{
    setSelectedIds((proj.runs||[]).slice(0,3).map(r=>r.id))
    setDiffAId((proj.runs||[])[1]?.id||(proj.runs||[])[0]?.id||'')
    setDiffBId((proj.runs||[])[0]?.id||'')
    setAppliedMsg('')
    setPreset(null)
  },[proj.id])

  const loadDiskRecords=async()=>{
    setDiskBusy(true)
    try{
      const r=await api('records')
      setDiskRecords(r.items||[])
    }catch{/* ignore */}
    finally{setDiskBusy(false)}
  }
  useEffect(()=>{loadDiskRecords()},[])

  const toggleSelect=id=>setSelectedIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id])

  const selectedRuns=useMemo(()=>{
    const picked=runs.filter(r=>selectedIds.includes(r.id))
    return picked.length?picked:runs.slice(0,3)
  },[runs,selectedIds])

  const activeChart=useMemo(()=>{
    const fromSelected=buildComparisonChart(selectedRuns,proj.name)
    if(selectedRuns.length>1&&fromSelected)return fromSelected
    return proj.chart||fromSelected
  },[selectedRuns,proj.chart,proj.name])

  const addManualRecord=e=>{
    e.preventDefault()
    if(!recName.trim()&&!recMetrics.trim())return
    const parsedChart=parseChartFromText(recMetrics)
    const entry={
      at:Date.now(),
      mode:'manual',
      target:proj.hardware||'本机',
      name:recName.trim()||'手工实验记录',
      cmd:recCmd.trim()||recName.trim()||'manual-record',
      code:0,
      durationMs:0,
      stdout:recMetrics.trim(),
      stderr:''
    }
    recordRun(entry,parsedChart)
    setRecName('');setRecCmd('');setRecMetrics('');setAddOpen(false)
    tell('已新增实验记录到当前项目'+(parsedChart?'并同步更新对比图！':'！'))
  }

  const importDiskRecord=async row=>{
    try{
      const full=await api('get-record',{key:row.id})
      const p50a=row.p50!=null?`P50变化%: ${row.p50}`:''
      const p95a=row.p95!=null?`P95变化%: ${row.p95}`:''
      const summary=[
        `设备: ${row.platform} (${row.method})`,
        `样本窗数: ${(row.n||[]).join(' / ')}`,
        p50a,p95a,
        full?.form?.memo?`条件说明: ${full.form.memo}`:''
      ].filter(Boolean).join('\n')
      recordRun({
        at:row.at||Date.now(),
        mode:'record',
        target:row.platform||'设备记录',
        name:`${row.platform} · ${row.method}`,
        cmd:`record:${row.id}`,
        code:0,
        durationMs:0,
        stdout:summary,
        stderr:''
      })
      tell(`已将本机记录「${row.platform} · ${row.method}」引入当前项目「${proj.name}」！`)
    }catch(e){tell(e.message,'warn')}
  }

  const removeRun=id=>{
    updateActive({runs:runs.filter(r=>r.id!==id)})
    setSelectedIds(prev=>prev.filter(x=>x!==id))
    tell('已删除该条实验记录。')
  }

  const saveEditRun=e=>{
    e.preventDefault()
    updateActive({runs:runs.map(r=>r.id===editId?{...r,name:editName.trim()||r.name,stdout:editOut}:r)})
    setEditId('')
    tell('已更新实验记录。')
  }

  const applySelectionToChart=()=>{
    const c=buildComparisonChart(selectedRuns,proj.name)
    if(!c){tell('所选记录中未检测到可对比的「指标: 数值」或 CSV 数据，可点击「AI 重构对比图表」交给模型解析。','warn');return}
    updateActive({chart:c})
    tell('已根据所选的 '+selectedRuns.length+' 条记录生成对比图表！')
  }

  const aiContext=useMemo(()=>{
    const parts=[
      `当前研究项目：${proj.name}`,
      `研究领域与痛点：${proj.field||''} · ${proj.focus||''}`,
      `技术栈与硬件：${proj.stack||''} ｜ ${proj.hardware||''}`,
      `当前已规划实验（${experiments.length} 组）：\n`+(experiments.map((e,i)=>`${i+1}. [${e.status==='done'?'x':' '}] ${e.name} — ${e.objective||''} | 指标: ${e.metrics||''}`).join('\n')||'（暂无）'),
      `已勾选参与分析的实验记录（${selectedRuns.length} / ${runs.length} 条）：\n`+(selectedRuns.map((r,i)=>`--- 记录 ${i+1}: ${r.name||r.cmd} (${dateLabel(r.at)}) ---\n命令: ${r.cmd}\n退出码: ${r.code} · 耗时: ${r.durationMs||0} ms\n输出:\n${(r.stdout||'（空）').slice(0,1800)}`).join('\n\n')||'（尚无已保存的实验记录）')
    ]
    if(activeChart)parts.push('当前可视化图表 JSON：\n'+JSON.stringify(activeChart))
    return parts.join('\n\n')
  },[proj,experiments,selectedRuns,runs.length,activeChart])

  const launchAi=kind=>{
    let text=''
    if(kind==='chart'){
      text=`请分析我附上的当前项目「${proj.name}」所选实验记录，提炼最关键的对比指标，并严格输出：
1. 一个合法的 \`\`\`edgelab-chart JSON 代码块（仅使用记录中真实存在的数字，严禁编造数据），EdgeLab 会直接更新左侧可视化对比图；
2. 用 3–5 句话总结这组对比揭示的规律与异常点。`
    }else if(kind==='design'){
      text=`请结合我附上的当前项目「${proj.name}」研究痛点与已有实验记录，为我重构并设计下一轮**完整对比与消融实验计划**，并严格输出一个合法的 \`\`\`edgelab-project JSON 代码块（仅需包含 \`experiments\` 数组，每项含 \`name\`、\`objective\`、可在终端运行的 \`cmd\` 模板、量化 \`metrics\`，EdgeLab 将自动写入当前项目的实验计划！）。严禁编造实测数值。`
    }else{
      text=`请结合我附上的当前项目「${proj.name}」与所选实验记录，生成一份面向科研论文/工程评审的结构化实验分析报告（含：实验设置与对照口径、核心结果表、误差/瓶颈归因、下一步建议；如有可画图数据可附一个 \`\`\`edgelab-chart JSON 代码块）。`
    }
    setPreset(p=>({seq:(p?.seq||0)+1,text,attach:true}))
    tell('已装填指令并附上所选实验记录，发送后将自动同步更新页面。')
  }

  const handleAiReply=text=>{
    setLastReply(text)
    if(!autoApply)return
    const chart=parseChartFromText(text)
    const bpParsed=parseBlueprintReply(text)
    const msgs=[]
    if(chart){
      updateActive({chart})
      msgs.push('已自动更新左侧可视化图表')
    }
    if(bpParsed?.experiments?.length){
      updateActive({experiments:[...experiments,...bpParsed.experiments]})
      msgs.push(`已新增 ${bpParsed.experiments.length} 组实验设计到当前项目`)
    }
    if(msgs.length){
      const m=msgs.join('，')+'！'
      setAppliedMsg(m)
      tell(m)
    }
  }

  return <div className="projLabGrid" data-testid="project-analysis">
    {/* Left: Active Project Records Picker + Interactive Visualization */}
    <div className="projLabLeft">
      <section className="labPanel projLabCard">
        <div className="row">
          <BarChart3 size={16}/>
          <h3>{proj.name||'当前项目'} · 实验结果可视化</h3>
          <div className="push"/>
          <Btn data-testid="weekly-digest-btn" size={12} className="mini" look="soft" icon={CalendarRange} onClick={()=>openWeeklyDigest(7)}>组会周报</Btn>
          <Btn size={12} className="mini" look="outline" icon={FlaskConical} onClick={onGoBench}>去实验台跑实验</Btn>
          <Btn size={12} className="mini" look="outline" icon={Compass} onClick={()=>openModal('blueprint')}>管理完整计划</Btn>
          {onOpenRef&&<Btn size={12} className="mini" onClick={onOpenRef}>参考示例</Btn>}
        </div>

        {appliedMsg&&<div className="bpAppliedBanner" role="status">
          <CheckCircle2 size={14}/><span>{appliedMsg}</span>
        </div>}

        {activeChart?<ChartView chart={activeChart} onKindChange={kind=>updateActive({chart:{...activeChart,kind}})}/>:
          <div className="projAnalysisEmpty" data-testid="project-analysis-empty">
            <BarChart3 size={28}/>
            <b>「{proj.name||'当前项目'}」暂无可视化图表</b>
            <p>在下方勾选或新增本项目的实验记录（支持 CSV / JSON / `指标: 数值`），即可即时绘制对照图，或点右侧让 Codex / Gemini 设计实验并重构图表。</p>
            <div className="row">
              <Btn size={12} className="mini" look="primary" icon={Plus} onClick={()=>setAddOpen(true)}>新增实验记录</Btn>
              <Btn size={12} className="mini" look="outline" icon={FlaskConical} onClick={onGoBench}>去实验台运行</Btn>
            </div>
          </div>}
      </section>

      <section className="labPanel projLabCard" data-testid="lab-proj-records">
        <div className="row">
          <h3>当前项目实验记录（{runs.length} 条 · 已选 {selectedRuns.length} 条）</h3>
          <div className="push"/>
          <Btn data-testid="lab-add-record" size={12} className="mini" look="soft" icon={Plus} onClick={()=>setAddOpen(v=>!v)}>新增记录</Btn>
          <Btn data-testid="lab-compare-selected" size={12} className="mini" look="outline" icon={BarChart3} disabled={!selectedRuns.length} onClick={applySelectionToChart}>对比所选记录</Btn>
        </div>

        {addOpen&&<form className="bpCrudForm" data-testid="lab-add-record-form" onSubmit={addManualRecord}>
          <div className="bpFormGrid">
            <input data-testid="lab-rec-name" placeholder="实验记录名称 *，如：物理约束权重 λ=0.5" value={recName} onChange={e=>setRecName(e.target.value)}/>
            <input placeholder="运行命令或配置备注（可选）" value={recCmd} onChange={e=>setRecCmd(e.target.value)}/>
            <textarea data-testid="lab-rec-metrics" className="span2 mono" rows={3}
              placeholder={'输入指标（每行 `指标: 数值` 或标准 CSV），例如：\nNSE: 0.892\nRMSE: 1.42\nP50_ms: 8.6'}
              value={recMetrics} onChange={e=>setRecMetrics(e.target.value)}/>
          </div>
          <div className="row">
            <div className="push"/>
            <Btn className="mini" onClick={()=>setAddOpen(false)}>取消</Btn>
            <Btn data-testid="lab-rec-save" type="submit" className="mini" look="primary" disabled={!recName.trim()&&!recMetrics.trim()}>保存并出图</Btn>
          </div>
        </form>}

        {runs.length?<div className="projRunList">
          {runs.map(r=>{
            const picked=selectedIds.includes(r.id)
            return <div key={r.id} className={cx('projRunItem',picked&&'picked')}>
              {editId===r.id?<form className="bpInlineEdit" onSubmit={saveEditRun}>
                <input className="span2" value={editName} onChange={e=>setEditName(e.target.value)} placeholder="记录名称"/>
                <textarea className="span2 mono" rows={3} value={editOut} onChange={e=>setEditOut(e.target.value)}/>
                <div className="row span2"><div className="push"/><Btn className="mini" onClick={()=>setEditId('')}>取消</Btn><Btn type="submit" className="mini" look="primary">保存</Btn></div>
              </form>:<>
                <button type="button" className="bpCheck" aria-pressed={picked} title="勾选参与对比与 AI 分析" onClick={()=>toggleSelect(r.id)}>
                  {picked&&<Check size={12}/>}
                </button>
                <div className="projRunBody">
                  <div className="row">
                    <b>{r.name||r.cmd}</b>
                    <span className="bpMetricPill">{r.target||r.mode}</span>
                    <small>{dateLabel(r.at)}</small>
                  </div>
                  {r.stdout&&<pre className="projRunPre">{r.stdout.slice(0,220)}</pre>}
                </div>
                <div className="bpExpActions">
                  <button type="button" className="bpIconAct" title="编辑记录" onClick={()=>{setEditId(r.id);setEditName(r.name||r.cmd||'');setEditOut(r.stdout||'')}}><Pencil size={12}/></button>
                  <button type="button" className="bpDel" title="删除记录" onClick={()=>removeRun(r.id)}><Trash2 size={13}/></button>
                </div>
              </>}
            </div>
          })}
        </div>:<div className="bpEmptyMini">当前项目还没有实验记录。可在「实验台」运行后点「记入本次实验」，或点上方「新增记录」手动录入指标，或从下方引入本机测量记录。</div>}

        {/* Run A vs Run B Diff Comparator */}
        {runs.length>=2&&<div className="runDiffBox" data-testid="run-diff-panel">
          <div className="row runDiffHead">
            <GitCompareArrows size={14}/>
            <b>实验运行 Diff 对照器（超参 & 指标涨跌）</b>
            <div className="push"/>
            {runDiff&&<Btn size={12} className="mini" look="soft" icon={Sparkles} onClick={()=>{
              const summary=runDiff.metrics.map(m=>`${m.key}: ${m.a??'—'} -> ${m.b??'—'} (${m.pct!=null?(m.pct>0?'+':'')+m.pct.toFixed(1)+'%':'—'})`).join('\n')
              setPreset(p=>({seq:(p?.seq||0)+1,text:`请对比以下两次实验运行的差异并做专业归因：\n基线 Run A (${runA.name||runA.cmd})：\`${runA.cmd}\`\n对照 Run B (${runB.name||runB.cmd})：\`${runB.cmd}\`\n指标变化：\n${summary||'见日志差异'}\n\n请分析：1）具体是哪项改动导致变化；2）是否存在口径/噪声干扰；3）下一步最值得验证的消融实验。`,attach:true}))
              tell('已将本次 Run A vs Run B 差异填入右侧 AI 诊断框！')
            }}>AI 诊断变化</Btn>}
          </div>
          <div className="runDiffPickers">
            <label><span>基线 Run A</span>
              <select data-testid="diff-select-a" value={runA?.id||''} onChange={e=>setDiffAId(e.target.value)}>
                {runs.map(r=><option key={r.id} value={r.id}>{r.name||r.cmd} ({dateLabel(r.at)})</option>)}
              </select>
            </label>
            <label><span>对照 Run B</span>
              <select data-testid="diff-select-b" value={runB?.id||''} onChange={e=>setDiffBId(e.target.value)}>
                {runs.map(r=><option key={r.id} value={r.id}>{r.name||r.cmd} ({dateLabel(r.at)})</option>)}
              </select>
            </label>
          </div>
          {runDiff?<>
            {(runDiff.removedArgs.length>0||runDiff.addedArgs.length>0)&&<div className="runDiffArgs">
              <small>命令/超参差异：</small>
              {runDiff.removedArgs.map((a,i)=><code key={'r'+i} className="diffDel">− {a}</code>)}
              {runDiff.addedArgs.map((a,i)=><code key={'a'+i} className="diffAdd">+ {a}</code>)}
            </div>}
            {runDiff.metrics.length>0?<table className="runDiffTable">
              <thead><tr><th>指标</th><th>Run A</th><th>Run B</th><th>变化 / 加速比</th></tr></thead>
              <tbody>{runDiff.metrics.map(m=><tr key={m.key}>
                <td><b>{m.key}</b>{m.unit&&<small> ({m.unit})</small>}</td>
                <td><code>{m.a??'—'}</code></td>
                <td><code>{m.b??'—'}</code></td>
                <td className={m.improved===true?'mint':m.improved===false?'dangerText':''}>
                  {m.pct!=null?<b>{m.pct>0?'+':''}{m.pct.toFixed(1)}%</b>:'—'}
                  {m.speedup!=null&&m.speedup>1.01&&<span className="diffSpeedup"> {m.speedup.toFixed(2)}×</span>}
                </td>
              </tr>)}</tbody>
            </table>:<small className="dim">这两条记录暂无同名数值指标，可在下方查看原始日志差异。</small>}
            {(runDiff.onlyA.length>0||runDiff.onlyB.length>0)&&<details className="runDiffLogs">
              <summary>查看日志差异（− {runDiff.onlyA.length} 行 / + {runDiff.onlyB.length} 行）</summary>
              <pre>{[...runDiff.onlyA.map(l=>'- '+l),...runDiff.onlyB.map(l=>'+ '+l)].join('\n')}</pre>
            </details>}
          </>:<small className="dim">请选择两条不同的运行记录进行对比。</small>}
        </div>}

        {/* Optional local disk measurement records picker */}
        <div className="projDiskBox">
          <div className="row">
            <small>从「记录实验」本机历史引入（{diskRecords.length} 份）</small>
            <div className="push"/>
            <Btn size={12} className="mini square" icon={RefreshCw} busy={diskBusy} title="刷新本机测量记录" onClick={loadDiskRecords}/>
          </div>
          {diskRecords.length?<div className="projDiskList">
            {diskRecords.slice(0,8).map(row=><button key={row.id} type="button" className="projDiskChip" onClick={()=>importDiskRecord(row)}>
              <Plus size={11}/><span>{row.platform} · {row.method}</span><small>{dateLabel(row.at)}</small>
            </button>)}
          </div>:<small className="dim">暂无本机测量文件，可在「记录实验」页导入 CSV 并保存。</small>}
        </div>
      </section>

      {/* Current Project Experiment Plan Preview with 1-click Run */}
      <section className="labPanel projLabCard">
        <div className="row">
          <h3>当前项目实验计划（{experiments.length} 组）</h3>
          <div className="push"/>
          <Btn size={12} className="mini" look="outline" icon={Wand2} onClick={()=>launchAi('design')}>AI 追加消融设计</Btn>
        </div>
        {experiments.length?<div className="bpExpList">
          {experiments.map(exp=><div key={exp.id} className={cx('bpExpCard',exp.status==='done'&&'done')}>
            <button type="button" className="bpCheck" aria-pressed={exp.status==='done'} onClick={()=>updateActive({
              experiments:experiments.map(x=>x.id===exp.id?{...x,status:x.status==='done'?'todo':'done'}:x)
            })}>{exp.status==='done'&&<Check size={12}/>}</button>
            <div className="bpExpBody">
              <div className="bpExpHead"><b>{exp.name}</b>{exp.metrics&&<span className="bpMetricPill">{exp.metrics}</span>}</div>
              {exp.objective&&<small>{exp.objective}</small>}
              {exp.cmd&&<code className="bpExpCmd">$ {exp.cmd}</code>}
            </div>
            <Btn size={12} className="mini" look="soft" icon={Play} onClick={()=>{
              if(exp.cmd)updateActive({runner:{...proj.runner,runCmd:exp.cmd}})
              onGoBench()
            }}>去运行</Btn>
          </div>)}
        </div>:<div className="bpEmptyMini">当前项目暂无实验计划，点右上「AI 追加消融设计」即可自动生成并写入！</div>}
      </section>
    </div>

    {/* Right: Built-in AI Experiment Designer & Refactor Studio */}
    <aside className="labPanel projLabAi" data-testid="lab-ai-designer">
      <div className="bpLaunchBar">
        <div className="bpLaunchHead">
          <Sparkles size={14}/>
          <b>AI 重构图表与设计实验</b>
          <label className="bpAutoToggle">
            <input type="checkbox" checked={autoApply} onChange={e=>setAutoApply(e.target.checked)}/>
            <span>自动写入左侧</span>
          </label>
        </div>
        <div className="bpTaskBtns">
          <button type="button" data-testid="lab-ai-chart" onClick={()=>launchAi('chart')}><BarChart3 size={13}/><span>重构对比图</span></button>
          <button type="button" data-testid="lab-ai-design" onClick={()=>launchAi('design')}><Wand2 size={13}/><span>设计消融实验</span></button>
          <button type="button" data-testid="lab-ai-report" onClick={()=>launchAi('report')}><FileText size={13}/><span>实验分析报告</span></button>
        </div>
        {(lastReply||proj.reportMd)&&<div className="row projLabSaveRow">
          {lastReply&&<Btn size={12} className="mini" look="outline" icon={Save} onClick={()=>{updateActive({reportMd:lastReply});tell('已保存为本项目实验分析报告。')}}>存为项目报告</Btn>}
          <Btn size={12} className="mini" icon={Download} onClick={()=>saveDownload((proj.name||'project')+'-实验分析.md',lastReply||proj.reportMd,'text/markdown')}>导出 .md</Btn>
          <div className="push"/>
          {appliedMsg&&<Btn size={12} className="mini square" icon={X} onClick={()=>setAppliedMsg('')}/>}
        </div>}
      </div>
      <div className="projLabCoach">
        <Coach
          role="report"
          scope={'lab-analysis-'+proj.id}
          context={aiContext}
          defaultAttach
          preset={preset}
          onReply={handleAiReply}
          lead="勾选左侧任意实验记录后，点击上方按钮即可让本机 Codex / Gemini 重构对比图表、设计下一轮消融实验（自动写入左侧计划）或输出论文级分析结论。"
          suggestions={[
            '根据所选实验记录重构一张清晰的对比柱状图',
            '围绕当前研究痛点设计 3 组严格的消融实验并写入计划',
            '诊断当前实验结果的误差来源与下一步改进方向'
          ]}
        />
      </div>
    </aside>

    {digestOpen&&<Modal width="780px" title={'组会科研进展周报 · '+(proj.name||'当前项目')} icon={CalendarRange} onClose={()=>setDigestOpen(false)} foot={<>
      <Btn size={12} className="mini" look="soft" icon={Sparkles} onClick={()=>{
        setPreset(p=>({seq:(p?.seq||0)+1,text:`请把下面这份「${proj.name}」的组会周报草稿润色成 3 分钟结构化组会口述稿（保留全部真实数据，不编造指标），分为：① 本周核心进展与实测数据；② 遇到的关键技术问题与排障思路；③ 下周最优先的 2 项验证动作：\n\n`+digestText.slice(0,2600),attach:false}))
        setDigestOpen(false)
        tell('已装填周报到右侧 AI，发送即可生成 3 分钟组会口述稿！')
      }}>AI 润色成 3 分钟口述稿</Btn>
      <Btn size={12} className="mini" look="outline" icon={Save} onClick={async()=>{
        await api('project-memory',{op:'append',projectId:proj.id,heading:'组会周报快照',note:digestText.slice(0,900)}).catch(()=>{})
        tell('已将本周报摘要归档到项目记忆 (MEMORY.md)！')
      }}>归档到项目记忆</Btn>
      <div className="push"/>
      <CopyButton label="复制 Markdown" text={digestText}/>
      <Btn look="primary" icon={Download} onClick={()=>saveDownload((proj.name||'edgelab')+'-组会周报-'+new Date().toISOString().slice(0,10)+'.md',digestText,'text/markdown')}>导出 .md</Btn>
    </>}>
      <div className="weeklyDigestModal" data-testid="weekly-digest-modal">
        <div className="row weeklyDigestBar">
          <small>汇总周期：</small>
          {[[7,'近 7 天'],[14,'近 14 天'],[0,'全部记录']].map(([d,lb])=>
            <button key={d} type="button" className={cx('benchChip',digestDays===d&&'active')} onClick={()=>openWeeklyDigest(d)}>{lb}</button>
          )}
          <div className="push"/>
          <small>{digestBusy?'正在读取项目记忆与记录…':'自动汇总阶段进度、实测记录、实验报告、论文锚点与坑点归档'}</small>
        </div>
        <textarea data-testid="weekly-digest-editor" className="weeklyDigestEditor scroll" rows={16} value={digestText} onChange={e=>setDigestText(e.target.value)}/>
      </div>
    </Modal>}
  </div>
}
