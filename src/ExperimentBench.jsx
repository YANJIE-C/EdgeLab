import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {
  BarChart3,Check,ChevronDown,ChevronRight,Compass,Download,FileCode2,FilePlus2,FileText,
  FlaskConical,Folder,FolderOpen,FolderPlus,HardDrive,LineChart,Play,RefreshCw,Save,
  Server,Sparkles,Square,Terminal,Trash2
} from 'lucide-react'
import {useJournalState,useNavigation} from './contexts'
import {api,Btn,cx,dateLabel,saveDownload,token} from './shared'
import Editor from './Editor'
import Coach from './Coach'
import {DOMAIN_TEMPLATES} from './blueprintData'
import {buildExperimentReportPrompt,parseChartFromText,useProjects} from './projectsStore'

const CHART_COLORS=['var(--accent)','var(--info)','var(--success)','var(--warning)','#a78bfa','#f472b6']

function langFor(path){
  const ext=String(path||'').split('.').pop().toLowerCase()
  return ({cpp:'cpp',cc:'cpp',cxx:'cpp',c:'cpp',h:'cpp',hpp:'cpp',cu:'cpp',cuh:'cpp',py:'python',
    js:'javascript',mjs:'javascript',cjs:'javascript',jsx:'javascript',ts:'typescript',tsx:'typescript',
    json:'json',md:'markdown',yml:'yaml',yaml:'yaml',rs:'rust',go:'go',java:'java'})[ext]||'plaintext'
}

function ChartView({chart,onKindChange}){
  const svgRef=useRef(null)
  const [hoverIdx,setHover]=useState(0)
  if(!chart)return null
  const {labels,series,kind,unit,title,xLabel}=chart
  const allVals=series.flatMap(s=>s.values)
  const minRaw=Math.min(0,...allVals),maxRaw=Math.max(...allVals)
  const span=Math.max(1e-6,maxRaw-minRaw)
  const minY=minRaw<0?minRaw-span*0.12:0
  const maxY=maxRaw+span*0.16
  const W=540,H=230,L=52,R=18,T=20,B=34
  const plotW=W-L-R,plotH=H-T-B
  const yOf=v=>T+plotH-(v-minY)/(maxY-minY)*plotH
  const ticks=Array.from({length:5},(_,i)=>minY+(maxY-minY)*i/4)
  const activeIdx=Math.min(hoverIdx,labels.length-1)
  const fmtVal=v=>Math.abs(v)>=100?v.toFixed(1):Math.abs(v)>=1?v.toFixed(2):v.toPrecision(3)

  const downloadSvg=()=>{
    if(!svgRef.current)return
    saveDownload((title||'edgelab-chart')+'.svg',svgRef.current.outerHTML,'image/svg+xml')
  }
  const downloadCsv=()=>{
    const head=[xLabel||'label',...series.map(s=>s.name)].join(',')
    const rows=labels.map((lb,i)=>[JSON.stringify(lb),...series.map(s=>s.values[i])].join(','))
    saveDownload((title||'edgelab-chart')+'.csv',[head,...rows].join('\n'),'text/csv')
  }

  return <div className="benchChartCard" data-testid="bench-chart">
    <div className="row benchChartHead">
      <b>{title}</b>
      {unit&&<small>{unit}</small>}
      <div className="push"/>
      <button type="button" className={cx('benchChip',kind==='bar'&&'active')} onClick={()=>onKindChange('bar')} title="柱状图"><BarChart3 size={12}/></button>
      <button type="button" className={cx('benchChip',kind==='line'&&'active')} onClick={()=>onKindChange('line')} title="折线图"><LineChart size={12}/></button>
      <Btn size={12} className="mini" icon={Download} onClick={downloadSvg}>SVG</Btn>
      <Btn size={12} className="mini" icon={Download} onClick={downloadCsv}>CSV</Btn>
    </div>

    <div className="benchLegend">
      {series.map((s,si)=><span key={s.name}><i style={{background:CHART_COLORS[si%CHART_COLORS.length]}}/>{s.name}</span>)}
    </div>

    <svg ref={svgRef} className="benchSvg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
      {ticks.map((v,i)=><g key={i}>
        <line x1={L} x2={W-R} y1={yOf(v)} y2={yOf(v)} stroke="var(--border-subtle)" strokeDasharray="3 3"/>
        <text x={L-6} y={yOf(v)+3.5} textAnchor="end" fill="var(--text-secondary)" fontSize="10">{fmtVal(v)}</text>
      </g>)}

      {kind==='bar'?labels.map((lb,li)=>{
        const groupW=plotW/Math.max(1,labels.length)
        const pad=Math.min(14,groupW*0.16)
        const barW=Math.max(5,(groupW-pad*2)/series.length-2)
        const baseY=yOf(0)
        return <g key={li} onMouseEnter={()=>setHover(li)} onClick={()=>setHover(li)} style={{cursor:'pointer'}}>
          {li===activeIdx&&<rect x={L+li*groupW+2} y={T} width={groupW-4} height={plotH} fill="var(--accent-soft)" opacity="0.38" rx="4"/>}
          {series.map((s,si)=>{
            const val=s.values[li]
            const yTop=Math.min(baseY,yOf(val))
            const h=Math.max(2,Math.abs(baseY-yOf(val)))
            const xPos=L+li*groupW+pad+si*(barW+2)
            return <rect key={si} x={xPos} y={yTop} width={barW} height={h} rx="3" fill={CHART_COLORS[si%CHART_COLORS.length]}/>
          })}
          <text x={L+li*groupW+groupW/2} y={H-12} textAnchor="middle" fill={li===activeIdx?'var(--accent)':'var(--text-secondary)'} fontSize="10">
            {lb.length>10?lb.slice(0,9)+'…':lb}
          </text>
        </g>
      }):<>
        {labels.map((lb,li)=>{
          const xPos=L+(labels.length===1?plotW/2:li/(labels.length-1)*plotW)
          return <g key={li} onMouseEnter={()=>setHover(li)} onClick={()=>setHover(li)} style={{cursor:'pointer'}}>
            {li===activeIdx&&<line x1={xPos} x2={xPos} y1={T} y2={T+plotH} stroke="var(--accent)" strokeDasharray="3 3" opacity="0.7"/>}
            <text x={xPos} y={H-12} textAnchor="middle" fill={li===activeIdx?'var(--accent)':'var(--text-secondary)'} fontSize="10">
              {lb.length>10?lb.slice(0,9)+'…':lb}
            </text>
          </g>
        })}
        {series.map((s,si)=>{
          const color=CHART_COLORS[si%CHART_COLORS.length]
          const d=s.values.map((v,li)=>{
            const xPos=L+(labels.length===1?plotW/2:li/(labels.length-1)*plotW)
            return (li?'L':'M')+xPos.toFixed(1)+' '+yOf(v).toFixed(1)
          }).join(' ')
          return <g key={s.name}>
            <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round"/>
            {s.values.map((v,li)=>{
              const xPos=L+(labels.length===1?plotW/2:li/(labels.length-1)*plotW)
              return <circle key={li} cx={xPos} cy={yOf(v)} r={li===activeIdx?4.8:3.2} fill={color} stroke="var(--surface-elevated)" strokeWidth="1.5"
                onMouseEnter={()=>setHover(li)} style={{cursor:'pointer'}}/>
            })}
          </g>
        })}
      </>}
    </svg>

    <div className="benchReadout">
      <b>{labels[activeIdx]}</b>
      {series.map((s,si)=><span key={s.name}>
        <i style={{background:CHART_COLORS[si%CHART_COLORS.length]}}/>{s.name}: <code>{fmtVal(s.values[activeIdx])}{unit?' '+unit:''}</code>
      </span>)}
    </div>
  </div>
}

async function streamExec(body,signal,onChunk){
  const r=await fetch('/api/exp-exec',{
    method:'POST',signal,
    headers:{'Content-Type':'application/json','X-EdgeLab':token},
    body:JSON.stringify(body)
  })
  if(!r.ok)throw Error((await r.json()).error||'终端执行失败。')
  if(!r.body)throw Error('浏览器不支持流式输出。')
  const reader=r.body.getReader(),decoder=new TextDecoder()
  let tail=''
  for(;;){
    const {value,done}=await reader.read()
    tail+=decoder.decode(value,{stream:!done})
    const parts=tail.split('\n')
    tail=parts.pop()
    for(const line of parts){
      if(!line)continue
      const item=JSON.parse(line)
      if(item.error)throw Error(item.error)
      if(item.chunk)onChunk(item.chunk,item.stream)
      if(item.done)return item.done
    }
    if(done)break
  }
  throw Error('终端连接已中断。')
}

export default function ExperimentBench(){
  const {openModal,tell}=useNavigation()
  const {settings}=useJournalState()
  const {projects,active:proj,selectProject,createProject,updateActive,deleteProject,recordRun}=useProjects()

  // New project inline form
  const [creating,setCreating]=useState(false)
  const [newTpl,setNewTpl]=useState('robotics-slam')
  const [newName,setNewName]=useState('')

  // Host info & file tree
  const [hostInfo,setHostInfo]=useState({hosts:[],sshAvailable:false,defaultLocalRoot:''})
  const [tree,setTree]=useState({root:'',entries:[],truncated:false,loaded:false})
  const [treeBusy,setTreeBusy]=useState(false)
  const [treeErr,setTreeErr]=useState('')
  const [expanded,setExpanded]=useState(()=>new Set())
  const [newFileOpen,setNewFileOpen]=useState(false)
  const [newFilePath,setNewFilePath]=useState('')

  // Active open file in editor
  const [doc,setDoc]=useState(null) // { path, code, savedCode, ext }
  const [fileBusy,setFileBusy]=useState(false)
  const [saving,setSaving]=useState(false)

  // Terminal / experiment runner
  const [cmd,setCmd]=useState('')
  const [history,setHistory]=useState([])
  const [histIdx,setHistIdx]=useState(-1)
  const [termOut,setTermOut]=useState('')
  const [running,setRunning]=useState(false)
  const [lastRun,setLastRun]=useState(null)
  const [selectedRunId,setSelectedRunId]=useState('')
  const abortRef=useRef(null)
  const termRef=useRef(null)

  // Right analyst pane (charts & AI report)
  const [rightTab,setRightTab]=useState('viz') // 'viz' | 'report'
  const [pasteChart,setPasteChart]=useState('')
  const [preset,setPreset]=useState(null)
  const [lastAiReply,setLastAiReply]=useState('')

  const runner=proj.runner||{mode:'local',localRoot:'',sshHost:'',sshPort:22,remoteRoot:'~',runCmd:''}
  const setRunner=part=>updateActive({runner:{...runner,...part}})

  useEffect(()=>{
    api('exp-hosts').then(info=>{
      setHostInfo(info)
    }).catch(()=>{/* team preview or restricted mode */})
  },[])

  // Sync default command input when switching projects
  useEffect(()=>{
    setCmd(proj.runner?.runCmd||'')
    setDoc(null)
    setTree({root:'',entries:[],truncated:false,loaded:false})
    setTreeErr('')
    setSelectedRunId(proj.runs?.[0]?.id||'')
    setLastRun(null)
    setPreset(null)
  },[proj.id])

  const loadTree=useCallback(async(override=null)=>{
    const cfg=override||runner
    if(cfg.mode==='ssh'&&!cfg.sshHost.trim()){
      setTreeErr('请先填写远程 SSH 主机别名（如 ~/.ssh/config 中的 Host）或 user@host。')
      return
    }
    setTreeBusy(true);setTreeErr('')
    try{
      const r=await api('exp-tree',{
        mode:cfg.mode,
        localRoot:cfg.localRoot,
        sshHost:cfg.sshHost,
        sshPort:cfg.sshPort,
        remoteRoot:cfg.remoteRoot
      })
      setTree({root:r.root,entries:r.entries||[],truncated:Boolean(r.truncated),loaded:true})
    }catch(e){
      setTreeErr(e.message)
    }finally{
      setTreeBusy(false)
    }
  },[runner])

  const openFile=async path=>{
    setFileBusy(true);setTreeErr('')
    try{
      const r=await api('exp-read',{
        mode:runner.mode,
        localRoot:runner.localRoot,
        sshHost:runner.sshHost,
        sshPort:runner.sshPort,
        remoteRoot:runner.remoteRoot,
        path
      })
      setDoc({path:r.path,code:r.code,savedCode:r.code,ext:r.ext})
    }catch(e){
      tell(e.message,'warn')
    }finally{
      setFileBusy(false)
    }
  }

  const saveFile=async()=>{
    if(!doc||saving)return
    setSaving(true)
    try{
      await api('exp-write',{
        mode:runner.mode,
        localRoot:runner.localRoot,
        sshHost:runner.sshHost,
        sshPort:runner.sshPort,
        remoteRoot:runner.remoteRoot,
        path:doc.path,
        code:doc.code
      })
      setDoc(d=>d?{...d,savedCode:d.code}:null)
      tell('已保存到'+(runner.mode==='ssh'?'远程服务器 ':'本机 ')+doc.path)
    }catch(e){
      tell(e.message,'warn')
    }finally{
      setSaving(false)
    }
  }

  const createFile=async e=>{
    e.preventDefault()
    const rel=newFilePath.trim().replaceAll('\\','/').replace(/^\/+/,'')
    if(!rel)return
    try{
      await api('exp-write',{
        mode:runner.mode,
        localRoot:runner.localRoot,
        sshHost:runner.sshHost,
        sshPort:runner.sshPort,
        remoteRoot:runner.remoteRoot,
        path:rel,
        code:''
      })
      setNewFilePath('')
      setNewFileOpen(false)
      await loadTree()
      await openFile(rel)
      tell('已创建文件 '+rel)
    }catch(err){
      tell(err.message,'warn')
    }
  }

  const runCommand=async(overrideCmd='')=>{
    const text=(overrideCmd||cmd).trim()
    if(!text||running)return
    if(runner.mode==='ssh'&&!runner.sshHost.trim()){
      tell('请先配置 SSH 主机别名或 user@host。','warn')
      return
    }
    setHistory(h=>[text,...h.filter(x=>x!==text)].slice(0,30))
    setHistIdx(-1)
    setRunning(true)
    const targetLabel=runner.mode==='ssh'?runner.sshHost+':'+(runner.remoteRoot||'~'):(runner.localRoot||hostInfo.defaultLocalRoot||'本机目录')
    setTermOut(`$ [${runner.mode==='ssh'?'SSH '+runner.sshHost:'LOCAL'}] ${text}\n`)
    const ctrl=new AbortController()
    abortRef.current=ctrl
    try{
      const res=await streamExec({
        mode:runner.mode,
        localRoot:runner.localRoot,
        sshHost:runner.sshHost,
        sshPort:runner.sshPort,
        remoteRoot:runner.remoteRoot,
        command:text
      },ctrl.signal,chunk=>{
        setTermOut(prev=>prev+chunk)
        requestAnimationFrame(()=>{if(termRef.current)termRef.current.scrollTop=termRef.current.scrollHeight})
      })
      const snapshot={
        at:Date.now(),
        mode:runner.mode,
        target:targetLabel,
        cmd:text,
        code:res.code,
        durationMs:res.durationMs,
        stdout:res.stdout.slice(0,12000),
        stderr:res.stderr.slice(0,4000)
      }
      setLastRun(snapshot)
      const autoChart=parseChartFromText(res.stdout)
      if(autoChart)tell('运行完成（退出码 '+res.code+'），已自动识别出可视化指标，可点击「记入本次实验」保存。')
    }catch(e){
      setTermOut(prev=>prev+'\n[错误] '+e.message+'\n')
      tell(e.message,'warn')
    }finally{
      setRunning(false)
      abortRef.current=null
    }
  }

  const snapshotCurrentRun=()=>{
    if(!lastRun)return
    const parsed=parseChartFromText(lastRun.stdout)
    recordRun(lastRun,parsed)
    tell(parsed?'已记入本次实验，并同步更新右侧数据可视化！':'已将本次终端输出记入项目实验历史。')
  }

  const selectedRun=useMemo(()=>{
    if(selectedRunId==='__live__'&&lastRun)return lastRun
    return (proj.runs||[]).find(r=>r.id===selectedRunId)||lastRun||proj.runs?.[0]||null
  },[selectedRunId,lastRun,proj.runs])

  const aiContext=useMemo(()=>{
    const parts=[
      `项目名称：${proj.name}`,
      `研究方向：${proj.field} · ${proj.focus}`,
      `技术栈：${proj.stack} ｜ 硬件：${proj.hardware}`,
      `执行环境：${runner.mode==='ssh'?'远程 SSH '+runner.sshHost+' ('+runner.remoteRoot+')':'本机 ('+(runner.localRoot||hostInfo.defaultLocalRoot||'默认目录')+')'}`
    ]
    if(doc?.path)parts.push(`当前打开文件：${doc.path}\n${doc.code.slice(0,2200)}`)
    if(selectedRun){
      parts.push([
        `实验命令：${selectedRun.cmd}`,
        `退出码：${selectedRun.code} · 耗时：${selectedRun.durationMs} ms`,
        '标准输出：',
        (selectedRun.stdout||'（空）').slice(0,3000),
        selectedRun.stderr?('标准错误：\n'+selectedRun.stderr.slice(0,1000)):''
      ].filter(Boolean).join('\n'))
    }
    if(proj.chart)parts.push('当前已有图表 JSON：\n'+JSON.stringify(proj.chart))
    return parts.join('\n\n')
  },[proj,runner,hostInfo.defaultLocalRoot,doc,selectedRun])

  const launchAi=kind=>{
    setRightTab('report')
    setPreset(p=>({seq:(p?.seq||0)+1,text:buildExperimentReportPrompt(proj,selectedRun,kind),attach:true}))
    tell('已装填「'+(kind==='chart'?'生成可视化图表':'生成实验报告')+'」提示词并附上实验日志，请核对后发送。')
  }

  const handleAiReply=text=>{
    setLastAiReply(text)
    const chart=parseChartFromText(text)
    if(chart){
      updateActive({chart})
      tell('已自动从回复中提取图表数据并更新可视化面板！')
    }
  }

  const applyPastedChart=()=>{
    const spec=parseChartFromText(pasteChart)
    if(!spec){
      tell('未能识别有效的 CSV、JSON 或 `key: value` 数据，请检查格式。','warn')
      return
    }
    updateActive({chart:spec})
    setPasteChart('')
    tell('已渲染可视化图表：'+spec.title)
  }

  const visibleEntries=useMemo(()=>{
    const list=[]
    for(const item of tree.entries){
      const slash=item.path.lastIndexOf('/')
      if(slash<0){list.push({...item,depth:0});continue}
      const ancestors=item.path.slice(0,slash).split('/')
      let acc='',ok=true
      for(const seg of ancestors){
        acc=acc?acc+'/'+seg:seg
        if(!expanded.has(acc)){ok=false;break}
      }
      if(ok)list.push({...item,depth:ancestors.length})
    }
    return list
  },[tree.entries,expanded])

  const toggleDir=path=>setExpanded(prev=>{
    const next=new Set(prev)
    if(next.has(path))next.delete(path)
    else next.add(path)
    return next
  })

  const dirty=Boolean(doc&&doc.code!==doc.savedCode)

  return <div data-testid="experiment-bench" className="benchShell">
    {/* Column 1: Multi-project & Direction Rail */}
    <aside className="benchRail" data-testid="bench-project-rail">
      <div className="benchRailHead">
        <b>研究项目（{projects.length}）</b>
        <Btn data-testid="bench-new-project" icon={FolderPlus} className="mini" look="soft" onClick={()=>setCreating(v=>!v)}>新建</Btn>
      </div>

      {creating&&<form className="bpNewBox" onSubmit={e=>{
        e.preventDefault()
        const p=createProject(newTpl,newName)
        setNewName('');setCreating(false)
        tell('已新建项目「'+p.name+'」。')
      }}>
        <select aria-label="选择新项目方向模板" value={newTpl} onChange={e=>setNewTpl(e.target.value)}>
          {DOMAIN_TEMPLATES.map(t=><option key={t.id} value={t.id}>{t.short} · {t.field||'自定义'}</option>)}
        </select>
        <input data-testid="bench-new-name" type="text" placeholder="新项目名称（可选）" value={newName} onChange={e=>setNewName(e.target.value)}/>
        <div className="row">
          <Btn className="mini" onClick={()=>setCreating(false)}>取消</Btn>
          <div className="push"/>
          <Btn type="submit" className="mini" look="primary">创建</Btn>
        </div>
      </form>}

      <div className="benchProjList scroll">
        {projects.map(p=>{
          const done=p.plan.filter(x=>x.done).length
          return <div key={p.id} className={cx('bpProjItem',p.id===proj.id&&'active')}>
            <button type="button" className="bpProjSelect" onClick={()=>selectProject(p.id)}>
              <b>{p.name||'未命名项目'}</b>
              <small>{p.field||'工科方向'} · {done}/{p.plan.length}</small>
              <span className="bpEnvPill">{p.runner?.mode==='ssh'?'SSH '+(p.runner.sshHost||'未填'):'本机'} · {(p.runs||[]).length} 次实验</span>
            </button>
            {projects.length>1&&<button type="button" className="bpDel" title="删除项目" aria-label={'删除 '+p.name} onClick={()=>deleteProject(p.id)}>
              <Trash2 size={13}/>
            </button>}
          </div>
        })}
      </div>

      <div className="benchRailPlan">
        <div className="row">
          <small>当前阶段任务</small>
          <div className="push"/>
          <Btn size={12} className="mini" icon={Compass} onClick={()=>openModal('blueprint')}>重构计划</Btn>
        </div>
        <div className="benchMiniPlan scroll">
          {proj.plan.slice(0,5).map(item=><button key={item.id} type="button" className={cx('benchMiniTask',item.done&&'done')}
            onClick={()=>updateActive({plan:proj.plan.map(x=>x.id===item.id?{...x,done:!x.done}:x)})}>
            <i>{item.done&&<Check size={10}/>}</i>
            <span>{item.title}</span>
          </button>)}
        </div>
      </div>
    </aside>

    {/* Column 2: Environment Bar + File Tree + Editor + Local/SSH Terminal */}
    <section className="benchCenter">
      <div className="benchEnvBar">
        <div className="benchModeSwitch" role="group" aria-label="执行环境">
          <button type="button" data-testid="bench-mode-local" className={cx(runner.mode==='local'&&'active')} aria-pressed={runner.mode==='local'}
            onClick={()=>setRunner({mode:'local'})}><HardDrive size={13}/>本机</button>
          <button type="button" data-testid="bench-mode-ssh" className={cx(runner.mode==='ssh'&&'active')} aria-pressed={runner.mode==='ssh'}
            onClick={()=>setRunner({mode:'ssh'})}><Server size={13}/>远程 SSH</button>
        </div>

        {runner.mode==='local'?<>
          <input className="benchPathIn" aria-label="本机项目目录" placeholder={hostInfo.defaultLocalRoot||'留空默认使用 EdgeLab 我的代码目录'}
            value={runner.localRoot} onChange={e=>setRunner({localRoot:e.target.value})}/>
        </>:<>
          <input className="benchHostIn" list="edgelab-ssh-hosts" aria-label="SSH 主机" placeholder="SSH 别名或 user@host"
            value={runner.sshHost} onChange={e=>setRunner({sshHost:e.target.value})}/>
          <datalist id="edgelab-ssh-hosts">
            {hostInfo.hosts.map(h=><option key={h} value={h}/>)}
          </datalist>
          <input className="benchPortIn" type="number" min="1" max="65535" aria-label="SSH 端口" value={runner.sshPort||22}
            onChange={e=>setRunner({sshPort:+e.target.value||22})}/>
          <input className="benchPathIn" aria-label="远程工作目录" placeholder="~/projects"
            value={runner.remoteRoot} onChange={e=>setRunner({remoteRoot:e.target.value})}/>
        </>}

        <Btn data-testid="bench-connect" icon={RefreshCw} look="outline" className="mini" busy={treeBusy} onClick={()=>loadTree()}>
          {tree.loaded?'刷新文件树':'连接并读取'}
        </Btn>
      </div>

      {treeErr&&<div className="benchBanner warn">{treeErr}</div>}

      <div className="benchWorkSplit">
        {/* File Tree */}
        <div className="benchTreePane">
          <div className="benchPaneHead">
            <b>{runner.mode==='ssh'?'远程文件树':'本机文件树'}</b>
            <div className="push"/>
            <Btn size={13} className="square mini" icon={FilePlus2} title="新建文件" onClick={()=>setNewFileOpen(v=>!v)}/>
            <Btn size={13} className="square mini" icon={RefreshCw} title="刷新目录" busy={treeBusy} onClick={()=>loadTree()}/>
          </div>
          {newFileOpen&&<form className="benchNewFile" onSubmit={createFile}>
            <input type="text" placeholder="相对路径，如 exp/run.py" value={newFilePath} onChange={e=>setNewFilePath(e.target.value)}/>
            <Btn type="submit" className="mini" look="primary">创建</Btn>
          </form>}
          <div className="benchTreeList scroll" data-testid="bench-file-tree">
            {!tree.loaded?<div className="benchEmptyHint">
              <p>选择「本机」或填写远程 SSH 主机后，点右上角「连接并读取」浏览和直接编辑服务器代码与实验脚本。</p>
              <Btn look="soft" className="mini" icon={RefreshCw} onClick={()=>loadTree()}>立即读取目录</Btn>
            </div>:!visibleEntries.length?<p className="benchEmptyHint">该目录暂无可显示文件。</p>:
              visibleEntries.map(item=><button key={item.path} type="button"
                className={cx('benchNode',doc?.path===item.path&&'active')}
                style={{paddingLeft:(8+item.depth*14)+'px'}}
                onClick={()=>item.folder?toggleDir(item.path):openFile(item.path)}>
                {item.folder?(expanded.has(item.path)?<ChevronDown size={12}/>:<ChevronRight size={12}/>):<span className="benchLeafGap"/>}
                {item.folder?(expanded.has(item.path)?<FolderOpen size={13}/>:<Folder size={13}/>):<FileCode2 size={13}/>}
                <span title={item.path}>{item.name}</span>
              </button>)}
            {tree.truncated&&<small className="benchTruncNote">已显示前 420 项，可缩小目录路径定位子文件夹。</small>}
          </div>
        </div>

        {/* File Editor */}
        <div className="benchEditorPane">
          <div className="benchPaneHead">
            <FileText size={13}/>
            <b className="benchDocTitle" title={doc?.path||'未打开文件'}>{doc?doc.path:'点击左侧文件直接查看与编辑'}{dirty?' *':''}</b>
            <div className="push"/>
            {doc&&/^(?:csv|tsv|json|log|txt)$/i.test(doc.ext)&&<Btn size={12} className="mini" icon={BarChart3} onClick={()=>{
              const spec=parseChartFromText(doc.code)
              if(spec){updateActive({chart:spec});setRightTab('viz');tell('已将 '+doc.path+' 渲染为可视化图表！')}
              else tell('当前文件未检测到可直接绘图的数值列，可交由右侧 AI 解析。','warn')
            }}>可视化</Btn>}
            <Btn size={12} className="mini" look={dirty?'primary':'outline'} icon={Save} busy={saving} disabled={!doc||!dirty} onClick={saveFile}>保存</Btn>
          </div>
          <div className="benchEditorHost">
            {fileBusy?<div className="benchEmptyHint">正在读取文件…</div>:doc?
              <Editor filename={'bench/'+proj.id+'/'+doc.path} value={doc.code} language={langFor(doc.path)}
                ariaLabel="实验台文件编辑器" font={settings.font||14} wrap={settings.wrap!==false}
                onChange={code=>setDoc(d=>d?{...d,code}:null)} save={saveFile}/>:
              <div className="benchEmptyHint">
                <FlaskConical size={22}/>
                <p>支持直接读写本机或远程 SSH 服务器上的 <code>.py / .cpp / .cu / .yaml / .sh / .csv / .json</code> 文件，改完即跑实验。</p>
              </div>}
          </div>
        </div>
      </div>

      {/* Interactive Local / SSH Terminal */}
      <div className="benchTerminal" data-testid="bench-terminal">
        <div className="benchPaneHead">
          <Terminal size={13}/>
          <b>{runner.mode==='ssh'?'SSH 远程终端':'本机终端'}</b>
          <div className="benchQuickCmds">
            {(runner.mode==='ssh'?['nvidia-smi','ls -la','git status']:['dir','git status','python --version']).map(c=>
              <button key={c} type="button" onClick={()=>{setCmd(c);runCommand(c)}} disabled={running}>{c}</button>
            )}
          </div>
          <div className="push"/>
          {lastRun&&<span className={cx('benchExitTag',lastRun.code===0?'ok':'bad')}>exit {lastRun.code} · {(lastRun.durationMs/1000).toFixed(2)}s</span>}
          <Btn size={12} className="mini" look="soft" disabled={!lastRun} onClick={snapshotCurrentRun}>记入本次实验</Btn>
        </div>

        <form className="benchCmdRow" onSubmit={e=>{e.preventDefault();runCommand()}}>
          <span className="benchPrompt">$</span>
          <input data-testid="bench-cmd-input" type="text" placeholder="输入命令运行实验，如 python eval.py --config exp.yaml（↑↓ 翻阅历史）"
            value={cmd} onChange={e=>setCmd(e.target.value)} onKeyDown={e=>{
              if(e.key==='ArrowUp'&&history.length){
                e.preventDefault()
                const next=Math.min(history.length-1,histIdx+1)
                setHistIdx(next);setCmd(history[next])
              }else if(e.key==='ArrowDown'){
                e.preventDefault()
                const next=histIdx-1
                setHistIdx(next);setCmd(next>=0?history[next]:'')
              }
            }} disabled={running}/>
          <Btn size={12} className="mini" title="设为当前项目默认实验命令" disabled={!cmd.trim()} onClick={()=>{setRunner({runCmd:cmd.trim()});tell('已设为本项目默认实验命令。')}}>设为默认</Btn>
          {running?<Btn size={12} className="mini" look="danger" icon={Square} onClick={()=>abortRef.current?.abort()}>停止</Btn>:
            <Btn type="submit" size={12} className="mini" look="primary" icon={Play} disabled={!cmd.trim()}>运行</Btn>}
        </form>

        <pre ref={termRef} className="benchConsole scroll">{termOut||'就绪。选择本机或 SSH 远程服务器后输入命令运行实验；完成后可一键记入实验并交给右侧 Codex / Gemini 生成报告和图表。'}</pre>

        {(proj.runs||[]).length>0&&<div className="benchRunsStrip">
          <small>已保存运行（{proj.runs.length}）：</small>
          {proj.runs.slice(0,5).map(r=><button key={r.id} type="button" className={cx('benchRunChip',selectedRun?.id===r.id&&'active')}
            onClick={()=>{setSelectedRunId(r.id);setTermOut(`# [${dateLabel(r.at)}] ${r.target}\n$ ${r.cmd}\n\n${r.stdout}${r.stderr?'\n--- stderr ---\n'+r.stderr:''}`)}}>
            <i className={r.code===0?'ok':'bad'}/>{r.cmd.slice(0,22)}
          </button>)}
        </div>}
      </div>
    </section>

    {/* Column 3: Data Visualization & AI Experiment Report */}
    <aside className="benchAnalyst">
      <div className="benchAnalystTabs" role="tablist" aria-label="分析与报告">
        <button type="button" role="tab" data-testid="bench-tab-viz" aria-selected={rightTab==='viz'} onClick={()=>setRightTab('viz')}>
          <BarChart3 size={13}/>数据可视化
        </button>
        <button type="button" role="tab" data-testid="bench-tab-report" aria-selected={rightTab==='report'} onClick={()=>setRightTab('report')}>
          <Sparkles size={13}/>AI 实验报告
        </button>
      </div>

      {rightTab==='viz'?<div className="benchVizPane scroll">
        {proj.chart?<ChartView chart={proj.chart} onKindChange={kind=>updateActive({chart:{...proj.chart,kind}})}/>:
          <div className="benchVizEmpty">
            <BarChart3 size={24}/>
            <b>尚无可视化图表</b>
            <p>运行实验后点击「让 AI 生成可视化图表」，或在下方直接粘贴 CSV / JSON / 指标日志即可即时出图。</p>
          </div>}

        <div className="benchVizActions">
          <Btn icon={Sparkles} look="primary" className="mini" onClick={()=>launchAi('chart')}>让 Codex / Gemini 生成图表</Btn>
          <Btn icon={FileText} look="outline" className="mini" onClick={()=>launchAi('report')}>生成完整实验报告</Btn>
        </div>

        <div className="benchPasteChart">
          <label>
            <b>粘贴实验数据（CSV / JSON / `指标: 数值`）</b>
            <textarea rows={4} placeholder={'method,P50_ms,P95_ms\nBaseline,12.4,18.9\nOurs,6.2,9.1'}
              value={pasteChart} onChange={e=>setPasteChart(e.target.value)}/>
          </label>
          <div className="row">
            <small>自动识别折线/柱状图并可导出 SVG / CSV</small>
            <div className="push"/>
            <Btn className="mini" look="outline" disabled={!pasteChart.trim()} onClick={applyPastedChart}>解析并画图</Btn>
          </div>
        </div>

        {proj.reportMd&&<div className="benchSavedReport">
          <div className="row">
            <b>已保存的项目实验报告</b>
            <div className="push"/>
            <Btn size={12} className="mini" icon={Download} onClick={()=>saveDownload(proj.name+'-实验报告.md',proj.reportMd,'text/markdown')}>导出 .md</Btn>
          </div>
          <pre className="scroll">{proj.reportMd}</pre>
        </div>}
      </div>:<div className="benchReportPane">
        <div className="benchAiBar">
          <div className="row">
            <Btn data-testid="bench-gen-report" icon={FileText} look="soft" className="mini" onClick={()=>launchAi('report')}>生成实验报告</Btn>
            <Btn data-testid="bench-gen-chart" icon={BarChart3} look="soft" className="mini" onClick={()=>launchAi('chart')}>生成图表数据</Btn>
            <div className="push"/>
            {lastAiReply&&<Btn size={12} className="mini" look="outline" icon={Save} onClick={()=>{updateActive({reportMd:lastAiReply});tell('已保存最新回复为本项目实验报告。')}}>存为报告</Btn>}
            {(proj.reportMd||lastAiReply)&&<Btn size={12} className="mini" icon={Download} onClick={()=>saveDownload(proj.name+'-实验报告.md',lastAiReply||proj.reportMd,'text/markdown')}>导出</Btn>}
          </div>
          <small>默认使用设置中的「实验报告与可视化」模型，可在下方自由切换 Codex / Gemini 及具体模型。</small>
        </div>
        <div className="benchCoachHost">
          <Coach
            role="report"
            scope={'exp-report-'+proj.id}
            context={aiContext}
            defaultAttach
            preset={preset}
            onReply={handleAiReply}
            lead="运行完本机或远程服务器实验后，点上方「生成实验报告」或「生成图表数据」，自动附上当前命令、输出日志与打开的代码。"
            suggestions={['生成结构化实验报告并指出瓶颈','把本次日志中的指标提取为可视化图表','帮我检查刚才报错的原因并给出修复命令']}
          />
        </div>
      </div>}
    </aside>
  </div>
}
