import {useEffect,useMemo,useState} from 'react'
import {
  Activity,AlertTriangle,Award,BarChart3,BookOpen,CheckCircle2,Code2,Download,Eye,
  FlaskConical,FolderTree,Gauge,HelpCircle,Info,Lock,Network,Play,Save,ShieldCheck,Sparkles,Trophy,Unlock,Wrench,Zap
} from 'lucide-react'
import {useCatalog,useNavigation} from './contexts'
import {api,Btn,CopyButton,cx,saveDownload,useStored} from './shared'
import {useProjects} from './projectsStore'
import {normalizeSourceDoc} from './blueprintData'
import {chartToLatex} from './researchTools'
import {
  BOTTLENECK_META,computeRoofline,DEFAULT_SPLIT_STAGES,evaluateCloudEdgeSplit,
  evaluateDiagnosis,FRAMEWORK_SCAFFOLDS,HARDWARE_PROFILES,OPTIMIZATION_LADDER,
  parseProfilerInput,PRECISION_OPTIONS,SAMPLE_PROFILER_TRACES,SPLIT_PRESETS
} from './heteroEngine'

function RooflineSvg({hw,rf,unlocked}){
  const W=560,H=268,L=56,R=20,T=26,B=40
  const plotW=W-L-R,plotH=H-T-B
  // Log10 axes: X (FLOPs/Byte) from 0.1 to 1000; Y (GFLOP/s) scaled around peak
  const minX=-1,maxX=3
  const peakG=rf.peakTflops*1000
  const maxY=Math.ceil(Math.log10(Math.max(100,peakG*1.6)))
  const minY=Math.min(0,Math.floor(Math.log10(Math.max(0.5,Math.min(rf.achievedGflops,rf.peakBw*0.1)*0.6))))
  const xOf=v=>L+((Math.min(maxX,Math.max(minX,Math.log10(Math.max(1e-3,v))))-minX)/(maxX-minX))*plotW
  const yOf=v=>T+plotH-((Math.min(maxY,Math.max(minY,Math.log10(Math.max(1e-3,v))))-minY)/(maxY-minY))*plotH

  const xLeft=Math.pow(10,minX),xRight=Math.pow(10,maxX)
  const yLeft=Math.min(peakG,xLeft*rf.peakBw)
  const ridgeX=Math.min(xRight,Math.max(xLeft,rf.ridgePoint))
  const roofPath=`M ${xOf(xLeft).toFixed(1)} ${yOf(yLeft).toFixed(1)} L ${xOf(ridgeX).toFixed(1)} ${yOf(peakG).toFixed(1)} L ${xOf(xRight).toFixed(1)} ${yOf(peakG).toFixed(1)}`

  const px=xOf(rf.intensity),pyObs=yOf(rf.achievedGflops),pyCeil=yOf(rf.ceilGflops)
  const xTicks=[0.1,1,10,100,1000]
  const yTicks=[]
  for(let p=minY;p<=maxY;p++)yTicks.push(Math.pow(10,p))

  const fmtTick=v=>v>=1000?(v/1000)+'T':v>=1?String(v):v.toFixed(1)
  const effStr=rf.roofEffPct<1?rf.roofEffPct.toFixed(1):rf.roofEffPct.toFixed(0)
  const ridgePx=xOf(ridgeX)
  const memLabelX=L+Math.max(36,(ridgePx-L)*0.42)

  return <svg className="rooflineSvg" data-testid="roofline-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={hw.name+' Roofline 模型图'}>
    {/* Subtle region backgrounds */}
    <rect x={L} y={T} width={Math.max(0,ridgePx-L)} height={plotH} fill="var(--info)" opacity="0.035"/>
    <rect x={ridgePx} y={T} width={Math.max(0,W-R-ridgePx)} height={plotH} fill="var(--accent)" opacity="0.035"/>

    {yTicks.map(v=><g key={'y'+v}>
      <line x1={L} x2={W-R} y1={yOf(v)} y2={yOf(v)} stroke="var(--border-subtle)" strokeDasharray="3 3"/>
      <text x={L-6} y={yOf(v)+3.5} textAnchor="end" fill="var(--text-secondary)" fontSize="10">{fmtTick(v)}</text>
    </g>)}
    {xTicks.map(v=><g key={'x'+v}>
      <line x1={xOf(v)} x2={xOf(v)} y1={T} y2={H-B} stroke="var(--border-subtle)" strokeDasharray="3 3"/>
      <text x={xOf(v)} y={H-B+14} textAnchor="middle" fill="var(--text-secondary)" fontSize="10">{v}</text>
    </g>)}
    <text x={L-8} y={14} textAnchor="end" fill="var(--dim)" fontSize="10">GFLOP/s</text>
    <text x={L+plotW/2} y={H-6} textAnchor="middle" fill="var(--dim)" fontSize="10.5">算术强度 Arithmetic Intensity (FLOPs / Byte)</text>

    {/* Inline top legend for beginners */}
    <g fontSize="9.5" fill="var(--text-secondary)">
      <circle cx={L+6} cy={12} r="3.5" fill="var(--surface-elevated)" stroke="var(--accent)" strokeWidth="1.8"/>
      <text x={L+14} y={15}>理论上限 (当前 I)</text>
      <circle cx={L+108} cy={12} r="4" fill="var(--info)"/>
      <text x={L+116} y={15}>实测算力</text>
    </g>

    {/* Region labels */}
    <text x={memLabelX} y={H-B-8} textAnchor="middle" fill="var(--info)" fontSize="9.5" opacity="0.88">← 带宽受限区 (Memory-Bound)</text>
    {W-R-ridgePx>50&&<text x={Math.min(W-R-32,Math.max(ridgePx+28,(ridgePx+W-R)*0.5))} y={H-B-8} textAnchor="middle" fill="var(--accent)" fontSize="9.5" opacity="0.88">{W-R-ridgePx>85?'算力受限区 →':'算力受限 →'}</text>}

    {/* Ridge point marker */}
    <line x1={ridgePx} x2={ridgePx} y1={yOf(peakG)} y2={H-B} stroke="var(--warning)" strokeDasharray="4 3" opacity="0.72"/>
    <text x={ridgePx>W-R-95?ridgePx-6:ridgePx+5} y={ridgePx>W-R-95?yOf(peakG)+24:yOf(peakG)+14} textAnchor={ridgePx>W-R-95?'end':'start'} fill="var(--warning)" fontSize="10">拐点 I*={rf.ridgePoint.toFixed(1)}</text>

    {/* Hardware Roofline Ceiling */}
    <path d={roofPath} fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinejoin="round"/>
    <text x={W-R-4} y={Math.max(15,yOf(peakG)-5)} textAnchor="end" fill="var(--accent)" fontSize="10" fontWeight="600">Peak {rf.peakTflops.toFixed(1)} TFLOPS · BW {rf.peakBw} GB/s</text>

    {/* Gap from observed to ceiling */}
    <line x1={px} x2={px} y1={pyCeil} y2={pyObs} stroke="var(--info)" strokeWidth="2" strokeDasharray="3 2"/>
    <circle cx={px} cy={pyCeil} r="4" fill="var(--surface-elevated)" stroke="var(--accent)" strokeWidth="2"/>
    <circle cx={px} cy={pyObs} r="5.5" fill="var(--info)" stroke="var(--surface-elevated)" strokeWidth="2"/>
    <text x={px>W-155?px-8:px+8} y={Math.max(T+14,pyObs-6)} textAnchor={px>W-155?'end':'start'} fill="var(--text-primary)" fontSize="10.5" fontWeight="600">
      实测 {rf.achievedGflops>=1000?(rf.achievedGflops/1000).toFixed(2)+'T':rf.achievedGflops.toFixed(1)+'G'}{unlocked?` (${effStr}%)`:''}
    </text>
  </svg>
}

export default function HeteroMastery({onGoBench,startScaffold}){
  const {data}=useCatalog()
  const {ask,go,tell,goLab,openModal,labNote}=useNavigation()
  const {active:proj,updateActive}=useProjects()
  const isPreview=Boolean(data?.system?.teamPreview)
  const [subTab,setSubTab]=useState(startScaffold?'scaffold':'roofline') // roofline | ladder | split | scaffold

  // === Tab 1: Roofline + Profiler + Diagnostic Gate ===
  const [hwId,setHwId]=useState('orin-nano')
  const [precision,setPrecision]=useState('fp16')
  const [flopsM,setFlopsM]=useState(420)
  const [bytesMB,setBytesMB]=useState(96)
  const [latencyMs,setLatencyMs]=useState(3.95)
  const [launchCount,setLaunchCount]=useState(18)
  const [transferMB,setTransferMB]=useState(0)
  const [profText,setProfText]=useState('')
  const [guessKind,setGuessKind]=useState('')
  const [guessLower,setGuessLower]=useState('')
  const [guessReason,setGuessReason]=useState('')
  const [diagResult,setDiagResult]=useState(null)
  const [revealAnswers,setRevealAnswers]=useState(false)
  const [diagHistory,setDiagHistory]=useStored('mastery-diag-v1',[])

  const hw=useMemo(()=>HARDWARE_PROFILES.find(h=>h.id===hwId)||HARDWARE_PROFILES[0],[hwId])
  const profiler=useMemo(()=>parseProfilerInput(profText),[profText])
  const rf=useMemo(()=>computeRoofline(hw,{
    precision,flopsM,bytesMB,
    latencyMs:profiler?.totalMs?Number(profiler.totalMs.toFixed(3)):latencyMs,
    launchCount,transferMB:hw.unified?0:transferMB
  }),[hw,precision,flopsM,bytesMB,latencyMs,launchCount,transferMB,profiler])
  const gateOpen=Boolean(diagResult||revealAnswers)

  const loadSample=sample=>{
    setHwId(sample.hwId);setPrecision(sample.precision)
    setFlopsM(sample.flopsM);setBytesMB(sample.bytesMB)
    setLaunchCount(sample.launchCount);setTransferMB(sample.transferMB)
    setProfText(sample.text)
    setDiagResult(null);setRevealAnswers(false);setGuessKind('');setGuessLower('');setGuessReason('')
    const p=parseProfilerInput(sample.text)
    if(p?.totalMs)setLatencyMs(Number(p.totalMs.toFixed(3)))
    tell('已载入教学样例：请先在右侧/下方「性能破案诊断门」独立做出瓶颈判断！')
  }

  const submitDiagnosis=e=>{
    e.preventDefault()
    if(!guessKind)return
    const res=evaluateDiagnosis({guessKind,guessLowerMs:guessLower,reason:guessReason},rf,profiler)
    setDiagResult(res)
    setDiagHistory(h=>[{at:Date.now(),hw:hw.name,score:res.score,trueKind:res.trueKind,ok:res.kindCorrect},...(h||[])].slice(0,20))
  }

  const archiveMasteryNote=async(heading,note)=>{
    try{
      await api('project-memory',{op:'append',projectId:proj.id,heading,note})
      tell('已将性能分析结论归档至当前项目记忆 (MEMORY.md)！')
    }catch(e){tell(e.message,'warn')}
  }

  // === Tab 2: 4-Level Real Hardware Optimization Ladder ===
  const [ladderHwId,setLadderHwId]=useState('l20')
  const [ladderId,setLadderId]=useState(OPTIMIZATION_LADDER[0].id)
  const [ladderScores,setLadderScores]=useStored('mastery-ladder-v1',{})
  const [subP50,setSubP50]=useState('')
  const [subBw,setSubBw]=useState('')
  const [deployBusy,setDeployBusy]=useState(false)
  const [deployNotice,setDeployNotice]=useState('')

  const ladderHw=useMemo(()=>HARDWARE_PROFILES.find(h=>h.id===ladderHwId)||HARDWARE_PROFILES[0],[ladderHwId])
  const challenge=useMemo(()=>OPTIMIZATION_LADDER.find(c=>c.id===ladderId)||OPTIMIZATION_LADDER[0],[ladderId])
  const isSpeedupMode=challenge.metricMode==='speedup'
  const challengeRec=ladderScores[challenge.id]||null

  const deployLadderToBench=async()=>{
    const runner=proj.runner||{mode:'local',localRoot:'',remoteRoot:'~'}
    const hasTarget=runner.mode==='ssh'?Boolean(runner.sshHost||runner.opsStationId):Boolean(runner.localRoot)
    if(isPreview||!hasTarget){
      updateActive({runner:{...runner,runCmd:challenge.runCmd}})
      setDeployNotice(isPreview
        ?'协作预览模式已隔离本机文件写入与 SSH 操作。已为你预填压测命令，也可点击「复制脚本」在本机/服务器终端直接运行。'
        :'实验台尚未连接本机目录或远程 SSH 服务器。已为你预填压测命令，点右侧「前往实验台连接」选好目录后即可一键写入并真卡跑分。')
      return
    }
    setDeployBusy(true);setDeployNotice('')
    try{
      const relPath=(proj.workspace?.codeDir&&!/^[A-Za-z]:|^[/~]/.test(proj.workspace.codeDir)?proj.workspace.codeDir.replace(/\/+$/,'')+'/':'')+challenge.filename
      await api('exp-write',{
        mode:runner.mode,localRoot:runner.localRoot,opsStationId:runner.opsStationId||'',
        sshHost:runner.sshHost,sshUser:runner.sshUser||'',sshPort:runner.sshPort??'',
        remoteRoot:runner.remoteRoot||'~',relaxHostKey:Boolean(runner.relaxHostKey),
        path:relPath,code:challenge.starterCode
      })
      updateActive({runner:{...runner,runCmd:challenge.runCmd}})
      tell(`已将压测脚本写入环境 (${relPath}) 并配置终端命令，正在前往实验台运行！`)
      onGoBench?.()
    }catch(e){
      updateActive({runner:{...runner,runCmd:challenge.runCmd}})
      setDeployNotice('写入环境未完成（'+e.message+'）。已将运行命令载入实验台，你也可以点「前往实验台连接」核对连接状态或直接复制脚本。')
    }finally{setDeployBusy(false)}
  }

  const recordLadderAttempt=e=>{
    e.preventDefault()
    const primaryVal=Number(subBw),p50=Number(subP50)
    if(!Number.isFinite(primaryVal)&&!Number.isFinite(p50))return
    let unlocked='未达标',pct=0
    if(isSpeedupMode){
      const sp=Number.isFinite(primaryVal)&&primaryVal>0?primaryVal:0
      for(const lv of challenge.levels)if(sp>=(lv.targetX||1))unlocked=lv.lv
      pct=sp
    }else{
      pct=Number.isFinite(primaryVal)&&primaryVal>0?Math.min(100,(primaryVal/ladderHw.bw)*100):0
      for(const lv of challenge.levels)if(pct>=lv.bwPct)unlocked=lv.lv
    }
    const next={
      ...ladderScores,
      [challenge.id]:{
        hw:ladderHw.name,mode:challenge.metricMode||'bw',
        p50:Number.isFinite(p50)&&subP50!==''?p50:null,
        bw:Number.isFinite(primaryVal)&&subBw!==''?primaryVal:null,
        pct,unlocked,at:Date.now()
      }
    }
    setLadderScores(next)
    setSubP50('');setSubBw('')
    tell(isSpeedupMode
      ?`已登记「${challenge.title.slice(0,18)}」实测成绩：加速比 ${pct.toFixed(2)}× → 达成 ${unlocked}！`
      :`已登记「${challenge.title.slice(0,18)}」实测成绩：带宽利用率 ${pct.toFixed(1)}% → 达成 ${unlocked}！`)
  }

  // === Tab 3: Cloud-Edge Split & Collaborative Inference ===
  const [edgeHwId,setEdgeHwId]=useState('orin-nano')
  const [cloudHwId,setCloudHwId]=useState('l20')
  const [splitPrec,setSplitPrec]=useState('fp16')
  const [netMbps,setNetMbps]=useState(50)
  const [rttMs,setRttMs]=useState(12)
  const [compRatio,setCompRatio]=useState(4)
  const [stages,setStages]=useState(()=>DEFAULT_SPLIT_STAGES)
  const [splitLatexOpen,setSplitLatexOpen]=useState(false)

  const edgeHw=useMemo(()=>HARDWARE_PROFILES.find(h=>h.id===edgeHwId)||HARDWARE_PROFILES[4],[edgeHwId])
  const cloudHw=useMemo(()=>HARDWARE_PROFILES.find(h=>h.id===cloudHwId)||HARDWARE_PROFILES[0],[cloudHwId])
  const splitEval=useMemo(()=>evaluateCloudEdgeSplit({
    edgeHw,cloudHw,stages,bandwidthMbps:netMbps,rttMs,compressRatio:compRatio,precision:splitPrec
  }),[edgeHw,cloudHw,stages,netMbps,rttMs,compRatio,splitPrec])

  const splitChartSpec=useMemo(()=>({
    title:`云边切分时延与能耗对照 (${edgeHw.name.split(' ')[0]} → ${cloudHw.name.split(' ')[0]}, ${netMbps} Mbps)`,
    kind:'bar',
    unit:'ms',
    xLabel:'切分点',
    labels:splitEval.rows.map(r=>r.label),
    series:[
      {name:'总时延 (ms)',values:splitEval.rows.map(r=>Number(r.totalMs.toFixed(2)))},
      {name:'传输时延 (ms)',values:splitEval.rows.map(r=>Number(r.txMs.toFixed(2)))},
      {name:'端侧能耗 (mJ)',values:splitEval.rows.map(r=>Number(r.edgeEnergyMj.toFixed(1)))}
    ]
  }),[splitEval,edgeHw.name,cloudHw.name,netMbps])

  const splitLatex=useMemo(()=>splitLatexOpen?chartToLatex(splitChartSpec,{label:'tab:cloud_edge_split'}):'',[splitLatexOpen,splitChartSpec])

  // === Tab 4: Industrial Framework Scaffolds Mastery Studio ===
  const [scId,setScId]=useState(startScaffold||FRAMEWORK_SCAFFOLDS[0].id)
  const [scPane,setScPane]=useState('files') // files | why | pitfalls | check
  const [scFileIdx,setScFileIdx]=useState(0)
  const [scChecks,setScChecks]=useStored('mastery-scaffold-checks-v1',{})
  const [scNotice,setScNotice]=useState('')
  useEffect(()=>{
    if(!FRAMEWORK_SCAFFOLDS.some(s=>s.id===startScaffold))return
    setSubTab('scaffold')
    setScId(startScaffold)
    setScPane('files')
    setScFileIdx(0)
    setScNotice('')
  },[startScaffold,labNote])
  const activeSc=useMemo(()=>FRAMEWORK_SCAFFOLDS.find(s=>s.id===scId)||FRAMEWORK_SCAFFOLDS[0],[scId])
  const activeScFile=activeSc.files[Math.min(scFileIdx,activeSc.files.length-1)]||activeSc.files[0]
  const toggleScCheck=(scaffoldId,idx)=>{
    const key=scaffoldId+':'+idx
    setScChecks(prev=>({...prev,[key]:!prev[key]}))
  }
  const scDoneCount=sc=>(sc.checklist||[]).filter((_,idx)=>scChecks[sc.id+':'+idx]).length

  const addScaffoldToSource=sc=>{
    const f0=sc.files[0]
    const ext=f0.path.split('.').pop()
    const totalLines=Math.max(1,f0.content.split('\n').length)
    const sections=(sc.whyLines||[]).length
      ?sc.whyLines.map((w,idx)=>({
        id:'sc_'+Date.now()+'_'+idx,
        group:sc.tag,
        title:w.code.slice(0,36),
        a:1,b:Math.min(totalLines,40),
        shape:sc.level||sc.tag,
        detail:w.why,
        q:sc.interviews?.[idx]?.q||'',
        answer:sc.interviews?.[idx]?.a||''
      }))
      :[{id:'sc_'+Date.now(),group:sc.tag,title:sc.title,a:1,b:Math.min(35,totalLines),shape:sc.tag,detail:sc.desc,q:'',answer:''}]
    const doc=normalizeSourceDoc({
      filename:f0.path.split('/').pop(),
      language:ext==='py'?'python':ext==='sh'?'bash':'cpp',
      title:sc.title,
      summary:sc.desc,
      code:f0.content,
      sections
    })
    if(!doc)return
    updateActive({sources:[...(proj.sources||[]),doc]})
    tell(`已将「${doc.filename}」及 ${sections.length} 节脚手架解剖加入本项目并打开源码精读`)
  }

  const writeScaffoldToBench=async sc=>{
    const runner=proj.runner||{mode:'local',localRoot:'',remoteRoot:'~'}
    const hasTarget=runner.mode==='ssh'?Boolean(runner.sshHost||runner.opsStationId):Boolean(runner.localRoot)
    if(isPreview||!hasTarget){
      updateActive({runner:{...runner,runCmd:sc.cmd}})
      setScNotice(isPreview
        ?'协作预览模式已隔离写入，已预填构建/运行命令；你可以直接「带导读加入源码精读」或复制多文件源码到本机运行。'
        :'实验台尚未连接本机目录或远程 SSH 服务器。已为你预填运行命令，点右侧「前往实验台连接」选定目录后即可一键写入全部脚手架文件。')
      return
    }
    setScNotice('')
    try{
      for(const f of sc.files){
        await api('exp-write',{
          mode:runner.mode,localRoot:runner.localRoot,opsStationId:runner.opsStationId||'',
          sshHost:runner.sshHost,sshUser:runner.sshUser||'',sshPort:runner.sshPort??'',
          remoteRoot:runner.remoteRoot||'~',relaxHostKey:Boolean(runner.relaxHostKey),
          path:f.path,code:f.content
        })
      }
      updateActive({runner:{...runner,runCmd:sc.cmd}})
      tell(`已将 ${sc.files.length} 个脚手架文件写入当前实验台环境！`)
      onGoBench?.()
    }catch(e){setScNotice('写入实验台未完成（'+e.message+'），请先检查目录或 SSH 连接状态。')}
  }

  const maxSplitMs=Math.max(1,...splitEval.rows.map(r=>r.totalMs))

  return <div className="masteryRoot" data-testid="hetero-mastery">
    {/* Sub-navigation for the 4 Heterogeneous Edge Inference Mastery Labs */}
    <div className="masterySubTabs" role="tablist" aria-label="异构边端推理高手训练模块">
      {[
        ['roofline','Roofline 与 Profiler 破案',Gauge],
        ['ladder','真卡阶梯式性能打榜',Trophy],
        ['split','云边切分与异构协同',Network],
        ['scaffold','框架源码与扩展脚手架',Code2]
      ].map(([id,label,Icon])=>
        <button key={id} type="button" role="tab" data-testid={'mastery-tab-'+id} aria-selected={subTab===id}
          className={cx(subTab===id&&'active')} onClick={()=>setSubTab(id)}>
          <Icon size={15}/><span>{label}</span>
        </button>
      )}
    </div>

    {/* ================= TAB 1: ROOFLINE + PROFILER + DIAGNOSTIC GATE ================= */}
    {subTab==='roofline'&&<div className="masteryGrid">
      <section className="labPanel masteryCard">
        <div className="row masteryHead">
          <Gauge size={16}/><h3>目标硬件 Roofline 模型与实测落点</h3>
          <div className="push"/>
          <select data-testid="roofline-hw-select" aria-label="选择目标硬件" value={hwId} onChange={e=>setHwId(e.target.value)}>
            {HARDWARE_PROFILES.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
          <select aria-label="计算精度" value={precision} onChange={e=>setPrecision(e.target.value)}>
            {PRECISION_OPTIONS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <div className="hwSpecChips" data-testid="hw-spec-chips">
          <span>Peak <b>{rf.peakTflops.toFixed(1)} TFLOPS</b></span>
          <span>显存带宽 <b>{rf.peakBw} GB/s</b></span>
          <span>拐点 <b>I* = {rf.ridgePoint.toFixed(1)} F/B</b></span>
          <span>功耗墙 <b>{hw.powerW} W</b></span>
          <span>{hw.unified?'统一内存 · 零独立 H2D':'独立显存 · PCIe ~'+hw.pcieBw+' GB/s'}</span>
        </div>
        <p className="masteryNote">{hw.note}</p>

        <div className="roofInputs">
          <label><span>计算量 (MFLOPs)</span><input type="number" min="0.1" step="any" value={flopsM} onChange={e=>setFlopsM(Number(e.target.value))}/></label>
          <label><span>访存总量 (MB)</span><input type="number" min="0.01" step="any" value={bytesMB} onChange={e=>setBytesMB(Number(e.target.value))}/></label>
          <label><span>实测耗时 (ms)</span><input type="number" min="0.001" step="any" value={profiler?.totalMs?Number(profiler.totalMs.toFixed(3)):latencyMs} onChange={e=>setLatencyMs(Number(e.target.value))}/></label>
          <label><span>Kernel 发射次数</span><input type="number" min="1" step="1" value={launchCount} onChange={e=>setLaunchCount(Number(e.target.value))}/></label>
          <label><span>H2D/D2H 拷贝 (MB)</span><input type="number" min="0" step="any" disabled={hw.unified} value={hw.unified?0:transferMB} onChange={e=>setTransferMB(Number(e.target.value))}/></label>
        </div>

        <RooflineSvg hw={hw} rf={rf} unlocked={gateOpen}/>

        <div className="row kpiGateBar">
          <small>{gateOpen?'已解锁理论下界与硬件利用率（可继续调整参数做敏感性探索）':'为避免剧透右侧诊断门，理论下界与利用率默认锁定'}</small>
          <div className="push"/>
          {!diagResult&&<Btn size={12} className="mini" look="outline" icon={revealAnswers?Lock:Eye} data-testid="roofline-reveal-btn" onClick={()=>setRevealAnswers(v=>!v)}>
            {revealAnswers?'重新隐藏答案':'直接查看参考值'}
          </Btn>}
        </div>
        <div className="masteryKpis">
          <div><small>算术强度 I (已知线索)</small><b>{rf.intensity.toFixed(2)} <i>F/B</i></b></div>
          <div className={cx(!gateOpen&&'kpiLocked')}><small>理论下界 t_min</small><b>{gateOpen?<>{rf.theoreticalLowerMs.toFixed(3)} <i>ms</i></>:<span className="kpiMask"><Lock size={12}/>提交诊断解锁</span>}</b></div>
          <div className={cx(!gateOpen&&'kpiLocked')}><small>有效带宽利用率</small><b>{gateOpen?<>{rf.bwUtilPct.toFixed(1)}% <i>({rf.achievedBwGBs.toFixed(1)} GB/s)</i></>:<span className="kpiMask"><Lock size={12}/>提交诊断解锁</span>}</b></div>
          <div className={cx(!gateOpen&&'kpiLocked')}><small>理论可优化空间</small>{gateOpen?<b className={rf.maxSpeedup>2?'goldText':'mint'}>{rf.maxSpeedup.toFixed(2)}×</b>:<b><span className="kpiMask"><Lock size={12}/>待核对</span></b>}</div>
        </div>

        {/* Real Profiler Trace Parser */}
        <div className="profBox" data-testid="profiler-parser">
          <div className="row profHead">
            <Activity size={14}/><b>Profiler 日志解析（PyTorch Profiler / trtexec / nsys / CSV）</b>
            <div className="push"/>
            {SAMPLE_PROFILER_TRACES.map(s=><Btn key={s.id} size={12} className="mini" look="outline" onClick={()=>loadSample(s)}>{s.id==='sample_launch'?'载入 Launch 样例':'载入 Memory 样例'}</Btn>)}
          </div>
          <textarea data-testid="profiler-input" rows={4} value={profText} onChange={e=>{setProfText(e.target.value);setDiagResult(null)}}
            placeholder="粘贴你的 torch.profiler table、chrome_trace.json、trtexec --dumpProfile 或 nsys CSV 输出，自动拆解 GPU/Launch/传输占比与 Top-10 耗时算子…"/>
          {profiler&&<div className="profSummary" data-testid="profiler-result">
            <div className="row">
              <small>识别格式：<b>{profiler.sourceFormat}</b> · 共 {profiler.opCount} 个算子 · 总计 <b>{profiler.totalMs.toFixed(3)} ms</b></small>
            </div>
            <div className="profShareBar" aria-label="时间占比条">
              <i style={{width:profiler.shares.gpuPct+'%',background:'var(--info)'}} title={'GPU 计算 '+profiler.shares.gpuPct.toFixed(1)+'%'}/>
              <i style={{width:profiler.shares.launchPct+'%',background:'var(--warning)'}} title={'CPU/发射 '+profiler.shares.launchPct.toFixed(1)+'%'}/>
              <i style={{width:profiler.shares.transferPct+'%',background:'var(--danger)'}} title={'拷贝/传输 '+profiler.shares.transferPct.toFixed(1)+'%'}/>
            </div>
            <div className="profLegend">
              <span><i style={{background:'var(--info)'}}/>GPU 计算 {profiler.shares.gpuPct.toFixed(1)}%</span>
              <span><i style={{background:'var(--warning)'}}/>CPU / Launch {profiler.shares.launchPct.toFixed(1)}%</span>
              <span><i style={{background:'var(--danger)'}}/>H2D / 拷贝 {profiler.shares.transferPct.toFixed(1)}%</span>
            </div>
            <div className="profTopList">
              {profiler.top.slice(0,6).map((op,idx)=><div key={idx} className="profOpRow">
                <code title={op.name}>{op.name}</code>
                <div className="profOpBar"><i style={{width:Math.max(4,op.sharePct)+'%'}}/></div>
                <small>{op.ms.toFixed(3)} ms ({op.sharePct.toFixed(1)}%)</small>
              </div>)}
            </div>
          </div>}
        </div>
      </section>

      {/* Mandatory-First Diagnostic Gate */}
      <aside className="labPanel masteryCard" data-testid="diagnostic-gate">
        <div className="row masteryHead">
          <ShieldCheck size={16}/><h3>性能破案诊断门（先判断，再看答案）</h3>
          <div className="push"/>
          {diagHistory.length>0&&<small>历史均值 {Math.round(diagHistory.reduce((s,x)=>s+x.score,0)/diagHistory.length)} 分</small>}
        </div>
        <p className="masteryNote">避免「AI 直接给结论导致自己丧失系统直觉」：请根据左侧 Roofline 与 Profiler 证据，先提交你的独立瓶颈诊断和手算下界，再解锁专业拆解与 AI 深度优化建议。</p>

        <form className="diagForm" onSubmit={submitDiagnosis}>
          <div className="diagStep">
            <b>1. 你判断当前第一瓶颈属于哪一类？</b>
            <div className="diagChoices">
              {Object.entries(BOTTLENECK_META).map(([k,v])=>
                <button key={k} type="button" data-testid={'diag-pick-'+k} className={cx(guessKind===k&&'active')} aria-pressed={guessKind===k}
                  onClick={()=>setGuessKind(k)}>{v.short}</button>
              )}
            </div>
          </div>
          <label className="diagStep">
            <b>2. 估算该算子的理论下界耗时 (ms)</b>
            <input data-testid="diag-lower-input" type="number" step="any" min="0" placeholder="按左侧 MFLOPs / MB 与硬件峰值手算，单位 ms" value={guessLower} onChange={e=>setGuessLower(e.target.value)}/>
            <details className="diagFormulaBox">
              <summary>新手不会手算？点此展开两步公式（十进制 1 MB = 10⁶ B）</summary>
              <div className="diagFormulaBody">
                <code>t_compute = MFLOPs ÷ (Peak_TFLOPS × 1000)</code>（当前 Peak = {rf.peakTflops.toFixed(1)} TFLOPS）<br/>
                <code>t_memory  = 访存_MB ÷ Peak_BW_GBs</code>（当前 Peak BW = {rf.peakBw} GB/s）<br/>
                <code>t_min     = max(t_compute, t_memory){hw.unified?'':' + H2D_MB ÷ PCIe_BW'}</code>
              </div>
            </details>
          </label>
          <label className="diagStep">
            <b>3. 写一句你的归因依据与首选优化动作</b>
            <textarea rows={2} placeholder="写出你的推理：1) 算术强度 I 与拐点 I* 的对比；2) 首选优化动作（如算子融合 / CUDA Graph / 异步双流）…" value={guessReason} onChange={e=>setGuessReason(e.target.value)}/>
          </label>
          <Btn data-testid="diagnostic-submit" type="submit" look="primary" icon={gateOpen?Unlock:CheckCircle2} disabled={!guessKind}>提交我的诊断并核对证据</Btn>
        </form>

        {diagResult&&<div className={cx('diagVerdict',diagResult.score>=80?'ok':'warn')} data-testid="diagnostic-result">
          <div className="row">
            <b>诊断得分：{diagResult.score} / 100</b>
            <div className="push"/>
            <span>真实主导瓶颈：{BOTTLENECK_META[diagResult.trueKind]?.short}</span>
          </div>
          <p>{diagResult.verdict}</p>
          <small>理论下界：{diagResult.trueLowerMs.toFixed(3)} ms{diagResult.relErrPct!=null?`（你的估算偏差 ${diagResult.relErrPct}%）`:''}</small>
          <p className="diagAdvice"><b>优化路线：</b>{diagResult.explanation}</p>
          <div className="row diagActions">
            <Btn size={12} className="mini" look="outline" icon={Save} onClick={()=>archiveMasteryNote(`Roofline 破案 · ${hw.name}`,`瓶颈：${BOTTLENECK_META[diagResult.trueKind]?.label}\n算术强度：${rf.intensity.toFixed(2)} F/B，理论下界 ${rf.theoreticalLowerMs.toFixed(3)} ms，实测 ${rf.obsMs.toFixed(3)} ms（带宽利用率 ${rf.bwUtilPct.toFixed(1)}%）\n建议：${diagResult.explanation}`)}>归档结论到记忆</Btn>
            <Btn size={12} className="mini" look="soft" icon={Sparkles} onClick={()=>ask('深入剖析本次 Roofline 瓶颈',[
              `硬件：${hw.name} (${precision})，拐点 I*=${rf.ridgePoint.toFixed(1)} F/B`,
              `计算量 ${flopsM} MFLOPs，访存 ${bytesMB} MB，实测 ${rf.obsMs.toFixed(3)} ms，理论下界 ${rf.theoreticalLowerMs.toFixed(3)} ms`,
              `我的判断：${BOTTLENECK_META[guessKind]?.label}，理由：${guessReason||'无'}`,
              `真实判定：${BOTTLENECK_META[diagResult.trueKind]?.label}`
            ].join('\n'),{scope:'mastery-roofline-'+hw.id,suggestions:['给出具体到代码级的下一步优化方案','如果在 Jetson Orin 上跑，瓶颈会怎么变化？','给我一条最关键的 ncu / nsys 验证命令']})}>带证据请教导师</Btn>
          </div>
        </div>}
      </aside>
    </div>}

    {/* ================= TAB 2: 4-LEVEL REAL HARDWARE OPTIMIZATION LADDER ================= */}
    {subTab==='ladder'&&<div className="masteryGrid">
      <section className="labPanel masteryCard">
        <div className="row masteryHead">
          <Trophy size={16}/><h3>远程 / 本机真卡阶梯式调优打榜</h3>
          <div className="push"/>
          <select aria-label="打榜目标硬件" value={ladderHwId} onChange={e=>setLadderHwId(e.target.value)}>
            {HARDWARE_PROFILES.map(h=><option key={h.id} value={h.id}>{h.name} ({h.bw} GB/s)</option>)}
          </select>
        </div>

        <div className="ladderCards">
          {OPTIMIZATION_LADDER.map(c=>{
            const rec=ladderScores[c.id]
            return <button key={c.id} type="button" className={cx('ladderPick',c.id===challenge.id&&'active')} onClick={()=>{setLadderId(c.id);setDeployNotice('')}}>
              <div className="row">
                <b>{c.title}</b>
                <span className="push"/>
                <span className={cx('ladderBadge',rec?.unlocked&&rec.unlocked!=='未达标'&&'hit')}>{rec?.unlocked||'未打榜'}</span>
              </div>
              <small>{c.bound} · {c.targetMetric}</small>
            </button>
          })}
        </div>

        <div className="ladderDetail">
          <p>{challenge.desc}</p>
          <div className="ladderLevels">
            {challenge.levels.map(lv=>{
              const targetBw=(ladderHw.bw*lv.bwPct/100).toFixed(1)
              const reached=challengeRec&&(isSpeedupMode?challengeRec.pct>=(lv.targetX||1):challengeRec.pct>=lv.bwPct)
              return <div key={lv.lv} className={cx('ladderLvRow',reached&&'done')}>
                <span className="lvTag">{lv.lv}</span>
                <div>
                  <b>{lv.name}</b>
                  <small>{lv.hint}</small>
                </div>
                <span className="push"/>
                <code>{isSpeedupMode?`≥ ${lv.targetX}× 加速比`:`≥ ${lv.bwPct}% (${targetBw} GB/s)`}</code>
              </div>
            })}
          </div>
          <div className="row ladderActRow">
            <Btn data-testid="ladder-deploy-btn" look="primary" icon={Play} busy={deployBusy} onClick={deployLadderToBench}>写入压测脚本并去实验台真卡运行</Btn>
            <CopyButton label="复制脚本" text={challenge.starterCode}/>
            <CopyButton label="复制命令" text={challenge.runCmd}/>
          </div>
          {deployNotice&&<div className="masteryInlineNotice" data-testid="ladder-deploy-notice">
            <Info size={15}/>
            <span>{deployNotice}</span>
            {!isPreview&&<Btn size={12} className="mini" look="outline" onClick={()=>onGoBench?.()}>前往实验台连接</Btn>}
          </div>}
        </div>
      </section>

      <aside className="labPanel masteryCard">
        <div className="row masteryHead">
          <Award size={16}/><h3>登记你的真卡实测成绩</h3>
        </div>
        <p className="masteryNote">{isSpeedupMode
          ?'在实验台（L20 / 4090 / Jetson / 本机）运行压测脚本后，填入终端打印的 P50 与 Speedup 加速比，系统自动评定 Lv1–Lv4 等级。'
          :'在实验台（L20 / 4090 / Jetson / 本机）运行压测脚本后，填入终端打印的 P50 与 Achieved_BW，系统按目标卡峰值带宽自动评定 Lv1–Lv4 等级。'}</p>
        {challenge.formulaHint&&<div className="masteryFormulaPill"><Info size={13}/><span>{challenge.formulaHint}</span></div>}
        <form className="diagForm" onSubmit={recordLadderAttempt}>
          <label className="diagStep"><span>实测 P50 耗时 (ms)</span><input data-testid="ladder-p50-in" type="number" step="any" min="0" placeholder="如 0.142" value={subP50} onChange={e=>setSubP50(e.target.value)}/></label>
          <label className="diagStep">
            <span>{isSpeedupMode?'实测端到端加速比 Speedup (×)':'实测有效带宽 Achieved_BW (GB/s)'}</span>
            <input data-testid="ladder-bw-in" type="number" step="any" min="0" placeholder={isSpeedupMode?'例如脚本输出的 2.85':'例如 L20 上 420.5'} value={subBw} onChange={e=>setSubBw(e.target.value)}/>
          </label>
          <Btn data-testid="ladder-record-btn" type="submit" look="primary" icon={Trophy} disabled={!subBw&&!subP50}>评定等级并登记成绩</Btn>
        </form>

        {challengeRec&&<div className="diagVerdict ok" data-testid="ladder-status">
          <div className="row"><b>当前最高等级：{challengeRec.unlocked}</b><span className="push"/><span>{challengeRec.hw}</span></div>
          <small>{challengeRec.mode==='speedup'
            ?`P50: ${challengeRec.p50??'—'} ms · 端到端加速比: ${challengeRec.bw??'—'}×`
            :`P50: ${challengeRec.p50??'—'} ms · 有效带宽: ${challengeRec.bw??'—'} GB/s (${challengeRec.pct.toFixed(1)}% Peak BW)`}</small>
          <div className="row diagActions">
            <Btn size={12} className="mini" look="outline" icon={Save} onClick={()=>archiveMasteryNote(`打榜记录 · ${challenge.title}`,challengeRec.mode==='speedup'
              ?`硬件：${challengeRec.hw}，等级：${challengeRec.unlocked}，P50=${challengeRec.p50} ms，Speedup=${challengeRec.bw}×`
              :`硬件：${challengeRec.hw}，等级：${challengeRec.unlocked}，P50=${challengeRec.p50} ms，BW=${challengeRec.bw} GB/s (${challengeRec.pct.toFixed(1)}%)`)}>记入项目记忆</Btn>
          </div>
        </div>}

        <details className="ladderCodePreview">
          <summary>查看压测脚本源码 ({challenge.filename})</summary>
          <pre className="scroll">{challenge.starterCode}</pre>
        </details>
      </aside>
    </div>}

    {/* ================= TAB 3: CLOUD-EDGE SPLIT & COLLABORATIVE INFERENCE ================= */}
    {subTab==='split'&&<div className="masteryGrid">
      <section className="labPanel masteryCard">
        <div className="row masteryHead">
          <Network size={16}/><h3>云边切分点 × 带宽 × 压缩率联合评测</h3>
          <div className="push"/>
          <Btn data-testid="split-latex-btn" size={12} className="mini" look={splitLatexOpen?'soft':'outline'} icon={Code2} onClick={()=>setSplitLatexOpen(v=>!v)}>IEEE LaTeX 表</Btn>
          <Btn size={12} className="mini" look="soft" icon={BarChart3} onClick={()=>{updateActive({chart:splitChartSpec});tell('已将当前云边切分对比图同步到项目实验分析！')}}>同步到项目图表</Btn>
        </div>

        <div className="splitPresets" role="group" aria-label="教学场景预设">
          <span>经典场景一键对比：</span>
          {SPLIT_PRESETS.map(p=><button key={p.id} type="button" data-testid={'split-preset-'+p.id} onClick={()=>{
            setEdgeHwId(p.edgeHwId);setCloudHwId(p.cloudHwId);setNetMbps(p.netMbps)
            setRttMs(p.rttMs);setCompRatio(p.compRatio);setSplitPrec(p.precision)
            setStages(p.stages.map(x=>({...x})))
          }}>{p.label}</button>)}
        </div>

        <div className="splitControls">
          <label><span>边缘端硬件</span><select value={edgeHwId} onChange={e=>setEdgeHwId(e.target.value)}>{HARDWARE_PROFILES.filter(h=>h.tier!=='cloud').map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
          <label><span>云端 / 近边服务器</span><select value={cloudHwId} onChange={e=>setCloudHwId(e.target.value)}>{HARDWARE_PROFILES.filter(h=>h.tier!=='edge').map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
          <label><span>计算精度</span><select value={splitPrec} onChange={e=>setSplitPrec(e.target.value)}>{PRECISION_OPTIONS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        </div>

        <div className="splitSliders">
          <label>
            <div className="row"><span>无线带宽 (Wi-Fi / 5G / 弱网)</span><b>{netMbps} Mbps</b></div>
            <input data-testid="split-bw-slider" type="range" min="2" max="400" step="2" value={netMbps} onChange={e=>setNetMbps(Number(e.target.value))}/>
          </label>
          <label>
            <div className="row"><span>网络往返时延 RTT</span><b>{rttMs} ms</b></div>
            <input type="range" min="0" max="60" step="1" value={rttMs} onChange={e=>setRttMs(Number(e.target.value))}/>
          </label>
          <label>
            <div className="row"><span>特征压缩倍率（量化/瓶颈蒸馏）</span><b>{compRatio}×</b></div>
            <input type="range" min="1" max="16" step="1" value={compRatio} onChange={e=>setCompRatio(Number(e.target.value))}/>
          </label>
        </div>

        <div className="splitWinners">
          <div><small>最低端到端时延切分点</small><b className="mint">{splitEval.bestLat.label} · {splitEval.bestLat.totalMs.toFixed(2)} ms</b></div>
          <div><small>最低端侧单次能耗切分点</small><b>{splitEval.bestEnergy.label} · {splitEval.bestEnergy.edgeEnergyMj.toFixed(1)} mJ</b></div>
        </div>
        <div className="splitVerdict" data-testid="split-verdict">
          <p>{splitEval.explanation}</p>
          <small>{splitEval.energyFormula}</small>
        </div>

        {/* Stacked Latency & Energy Breakdown */}
        <div className="splitBars" data-testid="split-chart">
          {splitEval.rows.map(r=><div key={r.idx} className={cx('splitBarRow',r.idx===splitEval.bestLat.idx&&'best')}>
            <div className="splitRowMeta">
              <b>{r.label}</b>
              <small>{r.fullName}</small>
            </div>
            <div className="splitTrack">
              <i style={{width:(r.edgeComputeMs/maxSplitMs*100)+'%',background:'var(--info)'}} title={`端侧计算 ${r.edgeComputeMs.toFixed(2)} ms`}/>
              <i style={{width:(r.txMs/maxSplitMs*100)+'%',background:'var(--warning)'}} title={`传输+RTT ${r.txMs.toFixed(2)} ms (${r.payloadKB.toFixed(1)} KB)`}/>
              <i style={{width:(r.cloudComputeMs/maxSplitMs*100)+'%',background:'var(--accent)'}} title={`云端计算 ${r.cloudComputeMs.toFixed(2)} ms`}/>
            </div>
            <div className="splitRowVals">
              <b>{r.totalMs.toFixed(2)} ms</b>
              <small>{r.edgeEnergyMj.toFixed(1)} mJ</small>
            </div>
          </div>)}
          <div className="profLegend">
            <span><i style={{background:'var(--info)'}}/>端侧计算</span>
            <span><i style={{background:'var(--warning)'}}/>特征上传 + RTT</span>
            <span><i style={{background:'var(--accent)'}}/>云端计算</span>
          </div>
        </div>

        {splitLatexOpen&&<div className="latexExportBox" data-testid="split-latex-box">
          <div className="row latexExportHead">
            <b>IEEE TMC 云边切分消融表 (LaTeX)</b>
            <div className="push"/>
            <CopyButton label="复制 LaTeX" text={splitLatex}/>
            <Btn size={12} className="mini" look="outline" icon={Download} onClick={()=>saveDownload('cloud-edge-split.tex',splitLatex,'text/plain')}>.tex</Btn>
          </div>
          <pre className="scroll">{splitLatex}</pre>
        </div>}
      </section>

      <aside className="labPanel masteryCard">
        <div className="row masteryHead">
          <Zap size={16}/><h3>自定义模型各层开销（适配你的论文模型）</h3>
        </div>
        <p className="masteryNote">把你模型的各阶段 FLOPs（MFLOPs）、访存（MB）与切分处激活大小（KB）填入下表，左侧实时重算最优切分点与能耗权衡。</p>
        <div className="stageEditList">
          {stages.map((st,i)=><div key={st.id} className="stageEditRow">
            <b>S{i} · {st.name}</b>
            <div className="stageEditNums">
              <label><span>MFLOPs</span><input type="number" min="0" value={st.flopsM} onChange={e=>setStages(prev=>prev.map((x,k)=>k===i?{...x,flopsM:Number(e.target.value)}:x))}/></label>
              <label><span>访存 MB</span><input type="number" min="0" step="0.5" value={st.bytesMB} onChange={e=>setStages(prev=>prev.map((x,k)=>k===i?{...x,bytesMB:Number(e.target.value)}:x))}/></label>
              <label><span>激活 KB</span><input type="number" min="0" step="1" value={st.actKB} onChange={e=>setStages(prev=>prev.map((x,k)=>k===i?{...x,actKB:Number(e.target.value)}:x))}/></label>
            </div>
          </div>)}
        </div>
        <div className="row diagActions">
          <Btn size={12} className="mini" look="outline" icon={Save} onClick={()=>archiveMasteryNote('云边协同切分推演',`边缘=${edgeHw.name}，云端=${cloudHw.name}，带宽=${netMbps} Mbps，RTT=${rttMs} ms，压缩=${compRatio}×\n最优时延切分点：${splitEval.bestLat.label} (${splitEval.bestLat.totalMs.toFixed(2)} ms)，最优能耗切分点：${splitEval.bestEnergy.label} (${splitEval.bestEnergy.edgeEnergyMj.toFixed(1)} mJ)`)}>归档结论到记忆</Btn>
          <Btn size={12} className="mini" onClick={()=>setStages(DEFAULT_SPLIT_STAGES)}>恢复默认</Btn>
        </div>
      </aside>
    </div>}

    {/* ================= TAB 4: INDUSTRIAL FRAMEWORK SCAFFOLDS MASTERY STUDIO ================= */}
    {subTab==='scaffold'&&<div className="scaffoldStudio" data-testid="scaffold-studio">
      <aside className="labPanel masteryCard scaffoldRail">
        <div className="row masteryHead">
          <Wrench size={16}/><h3>五套进阶工程模板</h3>
        </div>
        <p className="masteryNote">还不会从空文件开始？先在普通电脑上搭一个能训练、能导出、能测延迟的小模型。</p>
        <Btn icon={BookOpen} data-testid="scaffold-guide" onClick={()=>openModal('kit-guide')}>脚手架 · 入门与进阶</Btn>
        <Btn look="soft" data-testid="scaffold-begin" icon={Code2} onClick={()=>goLab('scaffold','torch')}>从 PyTorch 基础开始</Btn>
        <div className="ladderCards">
          {FRAMEWORK_SCAFFOLDS.map(sc=>{
            const done=scDoneCount(sc),total=(sc.checklist||[]).length
            return <button key={sc.id} type="button" data-testid={'scaffold-pick-'+sc.id} className={cx('ladderPick',sc.id===activeSc.id&&'active')}
              onClick={()=>{setScId(sc.id);setScFileIdx(0);setScNotice('')}}>
              <div className="row">
                <span className="syntaxLangTag">{sc.tag}</span>
                <span className="push"/>
                <span className={cx('ladderBadge',done===total&&total>0&&'hit')}>{done}/{total} 掌握</span>
              </div>
              <b>{sc.title}</b>
              <small>{sc.level} · {sc.files.length} 个工程文件</small>
            </button>
          })}
        </div>
      </aside>

      <section className="labPanel masteryCard scaffoldMain">
        <div className="row masteryHead">
          <span className="syntaxLangTag">{activeSc.tag}</span>
          <h3>{activeSc.title}</h3>
          <span className="push"/>
          <small className="dim">{activeSc.level}</small>
        </div>
        <p className="masteryNote">{activeSc.desc}</p>
        <div className="row scaffoldCmdRow">
          <code className="scaffoldCmd">$ {activeSc.cmd}</code>
          <CopyButton label="复制命令" text={activeSc.cmd}/>
        </div>
        <div className="row diagActions">
          <Btn size={12} className="mini" look="primary" icon={FlaskConical} onClick={()=>writeScaffoldToBench(activeSc)}>一键写入实验台</Btn>
          <Btn size={12} className="mini" look="outline" icon={BookOpen} onClick={()=>{addScaffoldToSource(activeSc);go('source')}}>带解剖加入源码精读</Btn>
          <Btn size={12} className="mini" look="soft" icon={Sparkles} onClick={()=>ask('深度精通脚手架 · '+activeSc.tag,[
            `当前脚手架：${activeSc.title}`,
            `工程文件：${activeSc.files.map(f=>f.path).join(', ')}`,
            `核心构建命令：${activeSc.cmd}`,
            '请给我出 1 道基于本脚手架的动手改造任务（比如增加 FP16 支持、改造为多流/CUDA Graph 或接入我的项目模型），并列出验收标准。'
          ].join('\n'),{scope:'scaffold-'+activeSc.id,suggestions:['把这份脚手架改造成支持 FP16 / BF16 模板','结合我的论文模型，给出目录结构改造建议','模拟面试官连续追问这份脚手架的 3 个工程细节']})}>让导师出改造题</Btn>
        </div>
        {scNotice&&<div className="masteryInlineNotice">
          <Info size={15}/>
          <span>{scNotice}</span>
          {!isPreview&&<Btn size={12} className="mini" look="outline" onClick={()=>onGoBench?.()}>前往实验台连接</Btn>}
        </div>}

        <div className="scaffoldSubTabs" role="tablist" aria-label="脚手架精通维度">
          {[
            ['files','工程结构与源码',FolderTree],
            ['why','逐行解剖（为什么这样写）',Code2],
            ['pitfalls','编译与部署排错表',AlertTriangle],
            ['check',`精通打卡 (${scDoneCount(activeSc)}/${(activeSc.checklist||[]).length}) & 面试`,HelpCircle]
          ].map(([id,label,Icon])=>
            <button key={id} type="button" role="tab" data-testid={'scaffold-pane-'+id} aria-selected={scPane===id}
              className={cx(scPane===id&&'active')} onClick={()=>setScPane(id)}>
              <Icon size={14}/><span>{label}</span>
            </button>
          )}
        </div>

        {scPane==='files'&&<div className="scaffoldFilesPane">
          {activeSc.tree?.length>0&&<pre className="scaffoldTree">{activeSc.tree.join('\n')}</pre>}
          <div className="row scaffoldFileTabs">
            {activeSc.files.map((f,idx)=>
              <button key={f.path} type="button" className={cx(idx===scFileIdx&&'active')} onClick={()=>setScFileIdx(idx)}>{f.path}</button>
            )}
            <span className="push"/>
            <CopyButton label="复制当前文件" text={activeScFile.content}/>
          </div>
          <pre className="scaffoldCodeBox scroll">{activeScFile.content}</pre>
        </div>}

        {scPane==='why'&&<div className="scaffoldWhyList" data-testid="scaffold-why-list">
          {(activeSc.whyLines||[]).map((w,idx)=><div key={idx} className="scaffoldWhyRow">
            <code>{w.code}</code>
            <p>{w.why}</p>
          </div>)}
        </div>}

        {scPane==='pitfalls'&&<div className="scaffoldPitList" data-testid="scaffold-pitfalls-list">
          {(activeSc.pitfalls||[]).map((p,idx)=><div key={idx} className="scaffoldPitRow">
            <b><AlertTriangle size={13}/>常见报错：{p.err}</b>
            <p>{p.fix}</p>
          </div>)}
        </div>}

        {scPane==='check'&&<div className="scaffoldCheckPane" data-testid="scaffold-check-pane">
          <div className="scaffoldChecklist">
            <h4>动手精通自检清单（打勾持久化保存）</h4>
            {(activeSc.checklist||[]).map((item,idx)=>{
              const checked=Boolean(scChecks[activeSc.id+':'+idx])
              return <label key={idx} className={cx('scaffoldCheckItem',checked&&'done')}>
                <input type="checkbox" checked={checked} onChange={()=>toggleScCheck(activeSc.id,idx)}/>
                <span>{item}</span>
              </label>
            })}
          </div>
          <div className="scaffoldInterviewList">
            <h4>大厂面试高频追问（先自己口述再展开核对）</h4>
            {(activeSc.interviews||[]).map((iv,idx)=><details key={idx} className="scaffoldIvCard">
              <summary>Q{idx+1}：{iv.q}</summary>
              <p>{iv.a}</p>
            </details>)}
          </div>
        </div>}
      </section>
    </div>}
  </div>
}
