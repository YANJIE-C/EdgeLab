import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {
  Activity,ArrowUp,ArrowUpRight,BarChart3,Check,ChevronDown,ChevronRight,Code2,Compass,Cpu,Download,ExternalLink,Eye,EyeOff,
  FileCode2,FilePlus2,FileText,FlaskConical,Folder,FolderOpen,FolderPlus,Globe,HardDrive,
  Home,KeyRound,LineChart,Link2,LoaderCircle,PanelBottom,PanelLeft,PanelRight,PanelTop,Play,Plus,RefreshCw,
  Save,Search,Server,ShieldAlert,Sparkles,Square,Terminal,Trash2,Unplug,X
} from 'lucide-react'
import {useCatalog,useJournalState,useNavigation} from './contexts'
import {api,Btn,cx,dateLabel,Drag,Modal,saveDownload,token,useStored} from './shared'
import Editor from './Editor'
import Coach from './Coach'
import {DOMAIN_TEMPLATES,normalizeExperiment} from './blueprintData'
import {buildExperimentDesignPrompt,buildExperimentReportPrompt,buildProjectMemoryMarkdown,parseChartFromText,parseExperimentKit,useProjects,useServers} from './projectsStore'
import {buildPublicationSvg,chartToLatex,inferLowerBetter} from './researchTools'

const CHART_COLORS=['var(--accent)','var(--info)','var(--success)','var(--warning)','#a78bfa','#f472b6']

function langFor(path){
  const ext=String(path||'').split('.').pop().toLowerCase()
  return ({cpp:'cpp',cc:'cpp',cxx:'cpp',c:'cpp',h:'cpp',hpp:'cpp',cu:'cpp',cuh:'cpp',py:'python',
    js:'javascript',mjs:'javascript',cjs:'javascript',jsx:'javascript',ts:'typescript',tsx:'typescript',
    json:'json',md:'markdown',yml:'yaml',yaml:'yaml',rs:'rust',go:'go',java:'java'})[ext]||'plaintext'
}

function fileTone(name){
  const ext=String(name||'').split('.').pop().toLowerCase()
  if(/^(?:py|ipynb)$/.test(ext))return 'py'
  if(/^(?:cpp|cc|cxx|c|h|hpp|cu|cuh)$/.test(ext))return 'cpp'
  if(/^(?:json|yaml|yml|toml|ini|cfg)$/.test(ext))return 'cfg'
  if(/^(?:sh|bash|zsh|ps1|cmd)$/.test(ext))return 'sh'
  if(/^(?:csv|tsv|log)$/.test(ext))return 'data'
  if(/^(?:md|txt)$/.test(ext))return 'doc'
  return ''
}

function fmtSize(n){
  if(!n)return ''
  if(n<1024)return n+' B'
  if(n<1024*1024)return (n/1024).toFixed(1)+' KB'
  return (n/1024/1024).toFixed(1)+' MB'
}

function parentPath(raw,isPosix){
  const s=String(raw||'').trim()
  if(!s||s==='~'||s==='/')return '/'
  if(isPosix){
    const clean=s.replace(/\/+$/,'')
    const i=clean.lastIndexOf('/')
    return i<=0?'/':clean.slice(0,i)
  }
  const clean=s.replace(/[\\/]+$/,'')
  const i=Math.max(clean.lastIndexOf('\\'),clean.lastIndexOf('/'))
  if(i<=2)return clean.slice(0,3)
  return clean.slice(0,i)
}

export function ChartView({chart,onKindChange}){
  const svgRef=useRef(null)
  const [hoverIdx,setHover]=useState(0)
  const [latexOpen,setLatexOpen]=useState(false)
  const [dirMap,setDirMap]=useState({})
  const [copiedTex,setCopiedTex]=useState(false)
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
  const latexCode=latexOpen?chartToLatex(chart,{overrides:dirMap}):''

  const downloadSvg=()=>{
    if(!svgRef.current)return
    saveDownload((title||'edgelab-chart')+'.svg',svgRef.current.outerHTML,'image/svg+xml')
  }
  const downloadPubSvg=()=>{
    if(!svgRef.current)return
    saveDownload((title||'edgelab-ieee-fig')+'-paper.svg',buildPublicationSvg(svgRef.current),'image/svg+xml')
  }
  const downloadCsv=()=>{
    const head=[xLabel||'label',...series.map(s=>s.name)].join(',')
    const rows=labels.map((lb,i)=>[JSON.stringify(lb),...series.map(s=>s.values[i])].join(','))
    saveDownload((title||'edgelab-chart')+'.csv',[head,...rows].join('\n'),'text/csv')
  }
  const copyTex=async()=>{
    try{await navigator.clipboard.writeText(latexCode);setCopiedTex(true);setTimeout(()=>setCopiedTex(false),1600)}catch{/* ignore */}
  }

  return <div className="benchChartCard" data-testid="bench-chart">
    <div className="row benchChartHead">
      <b>{title}</b>
      {unit&&<small>{unit}</small>}
      <div className="push"/>
      <button type="button" className={cx('benchChip',kind==='bar'&&'active')} onClick={()=>onKindChange('bar')} title="柱状图"><BarChart3 size={12}/></button>
      <button type="button" className={cx('benchChip',kind==='line'&&'active')} onClick={()=>onKindChange('line')} title="折线图"><LineChart size={12}/></button>
      <Btn size={12} className="mini" data-testid="chart-latex-btn" look={latexOpen?'soft':undefined} icon={Code2} title="生成 IEEE/ICME booktabs LaTeX 表格（自动加粗最优值）" onClick={()=>setLatexOpen(v=>!v)}>LaTeX</Btn>
      <Btn size={12} className="mini" data-testid="chart-pub-svg" icon={Download} title="导出白底高对比度论文矢量图 SVG" onClick={downloadPubSvg}>论文图</Btn>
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

    {latexOpen&&<div className="latexExportBox" data-testid="chart-latex-box">
      <div className="row latexExportHead">
        <b>IEEE / ICME LaTeX 表（自动加粗最优值）</b>
        <div className="push"/>
        <Btn size={12} className="mini" look="primary" onClick={copyTex}>{copiedTex?'已复制':'复制 LaTeX'}</Btn>
        <Btn size={12} className="mini" look="outline" icon={Download} onClick={()=>saveDownload((title||'table')+'.tex',latexCode,'text/plain')}>.tex</Btn>
      </div>
      <div className="latexDirPills">
        {series.map(s=>{
          const lower=s.name in dirMap?dirMap[s.name]:inferLowerBetter(s.name+' '+(unit||''))
          return <button key={s.name} type="button" onClick={()=>setDirMap(m=>({...m,[s.name]:!lower}))} title="点击切换该指标最优方向">
            {s.name}：{lower?'↓ 越低越好':'↑ 越高越好'}
          </button>
        })}
      </div>
      <pre className="scroll">{latexCode}</pre>
    </div>}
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

function ServerManagerModal({servers,sshAliases,desktopOps,onConnectOps,onOpsAction,onPickOps,initial,onConnect,onSave,onRemove,onInstallKey,onClose}){
  const [form,setForm]=useState(()=>({
    id:initial?.id||'',
    name:initial?.name||'',
    host:initial?.host||'',
    port:initial?.port??'',
    user:initial?.user||'',
    authType:initial?.authType||'password',
    password:initial?.password||'',
    saveKey:true,
    remoteRoot:initial?.remoteRoot||'~',
    relaxHostKey:initial?.relaxHostKey??true
  }))
  const [busy,setBusy]=useState(false)
  const [statusMsg,setStatusMsg]=useState({kind:'',text:''})
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))

  const pickSaved=s=>{
    setStatusMsg({kind:'',text:''})
    setForm({
      id:s.id,name:s.name,host:s.host,port:s.port??'',user:s.user||'',
      authType:s.authType||'key',password:'',saveKey:true,remoteRoot:s.remoteRoot||'~',relaxHostKey:Boolean(s.relaxHostKey)
    })
  }
  const pickAlias=alias=>{
    setStatusMsg({kind:'',text:''})
    setForm({
      id:'',name:alias,host:alias,port:'',user:'',authType:'key',password:'',saveKey:true,remoteRoot:'~',relaxHostKey:true
    })
  }

  const buildRecord=(authOverride='')=>({
    id:form.id,
    name:form.name.trim()||form.host.trim(),
    host:form.host.trim(),
    port:form.port===''?'':+form.port,
    user:form.user.trim(),
    authType:authOverride||form.authType,
    remoteRoot:form.remoteRoot.trim()||'~',
    relaxHostKey:Boolean(form.relaxHostKey)
  })

  const setupPasswordlessAndConnect=async()=>{
    if(!form.host.trim()||!form.password||busy)return
    setBusy(true);setStatusMsg({kind:'',text:''})
    try{
      const r=await onInstallKey({
        sshHost:form.host.trim(),
        sshUser:form.user.trim(),
        sshPort:form.port===''?'':+form.port,
        sshPassword:form.password,
        relaxHostKey:Boolean(form.relaxHostKey)
      })
      const saved=onSave(buildRecord(r.verified?'key':'password'))
      if(r.verified){
        setForm(f=>({...f,id:saved.id,authType:'key',password:''}))
        onConnect(saved,'')
      }else{
        setStatusMsg({kind:'warn',text:r.message})
        onConnect(saved,form.password)
      }
    }catch(e){
      setStatusMsg({kind:'warn',text:e.message})
    }finally{
      setBusy(false)
    }
  }

  const submit=async andConnect=>{
    if(!form.host.trim()||busy)return
    if(andConnect&&form.authType==='password'&&form.password&&form.saveKey){
      await setupPasswordlessAndConnect()
      return
    }
    const saved=onSave(buildRecord())
    if(andConnect)onConnect(saved,form.authType==='password'?form.password:'')
  }

  return <Modal width="680px" title="添加与管理远程 SSH 服务器" icon={Server} onClose={onClose} lock={busy} foot={<>
    <Btn look="outline" disabled={!form.host.trim()||busy} onClick={()=>submit(false)}>仅保存配置</Btn>
    <div className="push"/>
    <Btn disabled={busy} onClick={onClose}>取消</Btn>
    <Btn data-testid="srv-save-connect" look="primary" icon={form.authType==='password'&&form.saveKey&&form.password?KeyRound:Server}
      busy={busy} disabled={!form.host.trim()||busy} onClick={()=>submit(true)}>
      {form.authType==='password'&&form.saveKey&&form.password?'写入公钥并免密连接':'保存并立即连接'}
    </Btn>
  </>}>
    <div className="srvModal" data-testid="server-manager-modal">
      <div className="srvOpsBox" data-testid="ops-integration-box">
        <div className="row srvOpsHead">
          <Cpu size={14}/>
          <b>{desktopOps?.available?`桌面运维已集成 · ${desktopOps.name}`:'桌面运维工作站集成（可选）'}</b>
          <div className="push"/>
          {desktopOps?.available&&<Btn size={12} className="mini" look="soft" icon={ExternalLink} onClick={()=>onOpsAction('app')}>打开桌面运维</Btn>}
          <Btn size={12} className="mini" look="outline" icon={FolderOpen} onClick={onPickOps}>
            {desktopOps?.available?'重新绑定':'绑定桌面运维 .lnk'}
          </Btn>
        </div>
        {desktopOps?.available?<>
          <small className="srvOpsDesc">点击下方任意工作站即可一键连接：自动进入对应项目目录、使用已保存的本机加密凭据、校园网路由及指定 GPU。</small>
          <div className="srvChipGrid">
            {desktopOps.stations.map(st=><div key={st.id} className="srvChip ops">
              <button type="button" onClick={()=>onConnectOps(st)}>
                <Cpu size={12}/>
                <span>{st.name}</span>
                <small>{st.projectDir}{st.gpu?` · GPU ${st.gpu}`:''}</small>
              </button>
            </div>)}
          </div>
        </>:<small className="srvOpsDesc">支持绑定本机桌面运维快捷方式（.lnk）或目录，自动同步工作站列表、项目路径、资源监控与一键 VS Code / SSH。</small>}
      </div>

      {(servers.length>0||sshAliases.length>0)&&<div className="srvQuickSection">
        <b>已保存服务器与 ~/.ssh/config 别名</b>
        <div className="srvChipGrid">
          {servers.map(s=><div key={s.id} className={cx('srvChip',form.id===s.id&&'active')}>
            <button type="button" onClick={()=>pickSaved(s)}>
              {s.authType==='key'?<KeyRound size={12}/>:<Server size={12}/>}
              <span>{s.name}</span>
              <small>{s.user?s.user+'@':''}{s.host}{s.port?':'+s.port:''}</small>
            </button>
            <button type="button" className="srvChipDel" title="删除此服务器" onClick={()=>onRemove(s.id)}><Trash2 size={12}/></button>
          </div>)}
          {sshAliases.filter(a=>!servers.some(s=>s.host===a)).map(alias=><div key={alias} className="srvChip alias">
            <button type="button" onClick={()=>pickAlias(alias)}>
              <KeyRound size={12}/><span>{alias}</span><small>ssh config</small>
            </button>
          </div>)}
        </div>
      </div>}

      <div className="bpFormGrid">
        <label className="bpField">
          <span>服务器名称</span>
          <input data-testid="srv-name" type="text" placeholder="如：实验室 4070Ti / L20 / Jetson" value={form.name} onChange={e=>set('name',e.target.value)}/>
        </label>
        <label className="bpField">
          <span>主机地址 / IP 或 SSH 别名 *</span>
          <input data-testid="srv-host" type="text" placeholder="例如：192.168.1.50 或 cyj-4090" value={form.host} onChange={e=>set('host',e.target.value)}/>
        </label>
        <label className="bpField">
          <span>用户名（~/.ssh/config 已配可留空）</span>
          <input data-testid="srv-user" type="text" placeholder="如：root / ubuntu / study" value={form.user} onChange={e=>set('user',e.target.value)}/>
        </label>
        <label className="bpField">
          <span>SSH 端口（留空沿用 config 或默认 22）</span>
          <input data-testid="srv-port" type="number" min="1" max="65535" placeholder="留空默认" value={form.port} onChange={e=>set('port',e.target.value)}/>
        </label>
        <div className="bpField">
          <span>登录认证方式</span>
          <div className="benchModeSwitch">
            <button type="button" className={cx(form.authType==='password'&&'active')} onClick={()=>set('authType','password')}>密码登录</button>
            <button type="button" className={cx(form.authType==='key'&&'active')} onClick={()=>set('authType','key')}>SSH 密钥免密</button>
          </div>
        </div>
        {form.authType==='password'?<label className="bpField">
          <span>一次性登录密码（不保存明文密码）</span>
          <input data-testid="srv-pass" type="password" autoComplete="off" placeholder="输入一次密码即可自动配置免密" value={form.password} onChange={e=>set('password',e.target.value)}/>
        </label>:<div className="bpField">
          <span>免密密钥说明</span>
          <small className="srvHint">自动使用本机 ~/.ssh 公私钥与 ~/.ssh/config；若尚未免密，切回「密码登录」输一次密码即可自动写入公钥。</small>
        </div>}
        {form.authType==='password'&&<label className="srvCheckRow span2">
          <input data-testid="srv-auto-key" type="checkbox" checked={form.saveKey} onChange={e=>set('saveKey',e.target.checked)}/>
          <span><b>连接时自动写入本机 SSH 公钥，以后永久免密登录（推荐）</b>（自动检测或生成 ~/.ssh/id_ed25519.pub 并写入服务器 authorized_keys，随后清除密码）</span>
        </label>}
        <label className="bpField span2">
          <span>默认远程目录</span>
          <input data-testid="srv-root" type="text" placeholder="~ 或 /data/你的目录" value={form.remoteRoot} onChange={e=>set('remoteRoot',e.target.value)}/>
        </label>
        <label className="srvCheckRow span2">
          <input type="checkbox" checked={form.relaxHostKey} onChange={e=>set('relaxHostKey',e.target.checked)}/>
          <span>允许主机指纹变更（实验室内网容器重建、动态 IP 报 Host key changed 时建议勾选）</span>
        </label>
      </div>
      {statusMsg.text&&<div className={cx('notice',statusMsg.kind)} role="status">{statusMsg.text}</div>}
    </div>
  </Modal>
}

export default function ExperimentBench({topCollapsed=false,onToggleTop=null}){
  const {data}=useCatalog()
  const {openModal,addFrom,tell}=useNavigation()
  const {settings}=useJournalState()
  const {projects,active:proj,selectProject,createProject,updateActive,deleteProject,recordRun}=useProjects()
  const {servers,upsertServer,removeServer}=useServers()

  // Spacious VS Code-style collapsible panels (Top / Left Projects / Left Explorer / Bottom Terminal / Right Analyst)
  const [showProjects,setShowProjects]=useState(()=>typeof window==='undefined'||window.innerWidth>=1360)
  const [showExplorer,setShowExplorer]=useState(true)
  const [showTerminal,setShowTerminal]=useState(true)
  const [showAnalyst,setShowAnalyst]=useState(false)
  const [pickingDir,setPickingDir]=useState(false)
  const [treeW,setTreeW]=useStored('bench-tree-w',280)
  const [termPct,setTermPct]=useStored('bench-term-pct',34)
  const centerRef=useRef(null)
  const workRef=useRef(null)

  // New project inline form & rail bottom tab (plan | experiments)
  const [creating,setCreating]=useState(false)
  const [newTpl,setNewTpl]=useState('custom')
  const [newName,setNewName]=useState('')
  const [railTab,setRailTab]=useState('exp') // 'exp' | 'plan'

  // Server manager modal & in-memory-only session password (NEVER stored on disk!)
  const [srvModal,setSrvModal]=useState(false)
  const [sessionPass,setSessionPass]=useState('')
  const [hostInfo,setHostInfo]=useState({hosts:[],sshAvailable:false,defaultLocalRoot:'',desktopOps:{available:false,stations:[]}})
  const [opsStatus,setOpsStatus]=useState(null)
  const [opsMenuOpen,setOpsMenuOpen]=useState(false)
  const opsMenuRef=useRef(null)

  // Explicit connection state & VS Code lazy directory tree
  const [connState,setConnState]=useState('disconnected') // disconnected | connecting | connected | error
  const [connRoot,setConnRoot]=useState('')
  const [connLabel,setConnLabel]=useState('')
  const [dirMap,setDirMap]=useState({}) // { '': Entry[], 'data': Entry[], ... }
  const [loadingDirs,setLoadingDirs]=useState(()=>new Set())
  const [expanded,setExpanded]=useState(()=>new Set())
  const [showHidden,setShowHidden]=useState(false)
  const [fileFilter,setFileFilter]=useState('')
  const [treeErr,setTreeErr]=useState('')
  const [createKind,setCreateKind]=useState('') // '' | 'file' | 'folder'
  const [newEntryPath,setNewEntryPath]=useState('')

  // Multi-tab Monaco editor state
  const [openTabs,setOpenTabs]=useState([]) // [{ path, code, savedCode, ext }]
  const [activePath,setActivePath]=useState('')
  const [fileBusy,setFileBusy]=useState(false)
  const [saving,setSaving]=useState(false)

  // Interactive Terminal
  const [cmd,setCmd]=useState('')
  const [history,setHistory]=useState([])
  const [histIdx,setHistIdx]=useState(-1)
  const [termOut,setTermOut]=useState('')
  const [running,setRunning]=useState(false)
  const [lastRun,setLastRun]=useState(null)
  const [selectedRunId,setSelectedRunId]=useState('')
  const abortRef=useRef(null)
  const termRef=useRef(null)

  // Right analyst drawer (Charts / AI Experiment Design / AI Report)
  const [rightTab,setRightTab]=useState('viz')
  const [pasteChart,setPasteChart]=useState('')
  const [preset,setPreset]=useState(null)
  const [lastAiReply,setLastAiReply]=useState('')
  const [aiKit,setAiKit]=useState(null)
  const [kitPaths,setKitPaths]=useState({})
  const [writingKit,setWritingKit]=useState(false)
  const [autoReportNotice,setAutoReportNotice]=useState(null)

  const runner=proj.runner||{mode:'local',localRoot:'',opsStationId:'',serverId:'',sshHost:'',sshUser:'',sshPort:'',remoteRoot:'~',relaxHostKey:false,runCmd:''}
  const ws=proj.workspace||{codeDir:'',envSpec:'',dataDir:'',reportDir:'reports'}
  const setRunner=part=>updateActive({runner:{...runner,...part}})
  const setWs=part=>updateActive({workspace:{...ws,...part}})
  const withEnvCmd=raw=>{
    const c=String(raw||'').trim()
    if(!c)return ''
    const env=(ws.envSpec||'').trim()
    if(!env||c.includes(env))return c
    return env+' && '+c
  }
  const joinRel=(base,rel)=>{
    const cleanRel=String(rel||'').trim().replace(/^[/\\]+/,'')
    const cleanBase=String(base||'').trim().replace(/^[/\\]+|[/\\]+$/g,'')
    if(!cleanBase||cleanBase==='.'||cleanBase==='~'||/^[A-Za-z]:|^[/~]/.test(cleanBase))return cleanRel
    if(cleanRel.startsWith(cleanBase+'/'))return cleanRel
    return cleanBase+'/'+cleanRel
  }
  const desktopOps=hostInfo.desktopOps||{available:false,stations:[]}
  const activeOps=useMemo(()=>
    desktopOps.available&&runner.opsStationId?desktopOps.stations.find(s=>s.id===runner.opsStationId)||null:null
  ,[desktopOps,runner.opsStationId])

  useEffect(()=>{
    if(data?.system?.teamPreview)return
    api('exp-hosts').then(info=>setHostInfo(info)).catch(()=>{})
  },[data?.system?.teamPreview])

  // Close Desktop Ops quick dropdown on outside click
  useEffect(()=>{
    if(!opsMenuOpen)return
    const onDown=e=>{if(!opsMenuRef.current?.contains(e.target))setOpsMenuOpen(false)}
    window.addEventListener('pointerdown',onDown,true)
    return()=>window.removeEventListener('pointerdown',onDown,true)
  },[opsMenuOpen])

  // Poll local Desktop Ops monitor readout lightly when an integrated workstation is selected
  useEffect(()=>{
    if(!activeOps||runner.mode!=='ssh'){setOpsStatus(null);return}
    let alive=true
    const poll=()=>{
      api('exp-ops-status',{stationId:activeOps.id}).then(r=>{if(alive)setOpsStatus(r?.ok?r:null)}).catch(()=>{if(alive)setOpsStatus(null)})
    }
    poll()
    const timer=setInterval(poll,10000)
    return()=>{alive=false;clearInterval(timer)}
  },[activeOps,runner.mode])

  const clearConnectionState=useCallback(()=>{
    abortRef.current?.abort()
    setConnState('disconnected')
    setConnRoot('')
    setConnLabel('')
    setDirMap({})
    setExpanded(new Set())
    setLoadingDirs(new Set())
    setOpenTabs([])
    setActivePath('')
    setTreeErr('')
    setRunning(false)
  },[])

  // Keep terminal command synced when a planned experiment launches into Bench
  useEffect(()=>{
    if(proj.runner?.runCmd)setCmd(proj.runner.runCmd)
  },[proj.runner?.runCmd])
  // Disconnect cleanly on project switch so files from server A never leak into project B
  useEffect(()=>{
    clearConnectionState()
    setSessionPass('')
    setCmd(proj.runner?.runCmd||'')
    setSelectedRunId(proj.runs?.[0]?.id||'')
    setLastRun(null)
    setPreset(null)
  },[proj.id,clearConnectionState])

  const reqParams=(cfg,passOverride)=>({
    mode:cfg.mode,
    localRoot:cfg.localRoot,
    opsStationId:cfg.opsStationId||'',
    sshHost:cfg.sshHost,
    sshUser:cfg.sshUser||'',
    sshPort:cfg.sshPort===''||cfg.sshPort===undefined||cfg.sshPort===null?'':cfg.sshPort,
    sshPassword:passOverride!==undefined?passOverride:sessionPass,
    remoteRoot:cfg.remoteRoot||'~',
    relaxHostKey:Boolean(cfg.relaxHostKey)
  })

  const connectAndLoad=useCallback(async(override=null,passOverride=undefined)=>{
    const cfg=override||runner
    if(cfg.mode==='ssh'&&!cfg.opsStationId&&!cfg.sshHost?.trim()){
      setTreeErr('请先选择服务器，或点击「+ 服务器」填写地址与密码/密钥。')
      setSrvModal(true)
      return
    }
    const opsSt=cfg.opsStationId?desktopOps.stations?.find(s=>s.id===cfg.opsStationId):null
    setConnState('connecting')
    setTreeErr('')
    setDirMap({})
    setExpanded(new Set())
    setOpenTabs([])
    setActivePath('')
    try{
      const r=await api('exp-tree',{...reqParams(cfg,passOverride),dir:''})
      setConnState('connected')
      setConnRoot(r.root)
      setConnLabel(cfg.mode==='ssh'?(opsSt?opsSt.name:(cfg.sshUser?cfg.sshUser+'@':'')+cfg.sshHost):'本机')
      setDirMap({'':r.entries||[]})
      setTermOut(prev=>prev||`已连接：${cfg.mode==='ssh'?(opsSt?opsSt.name+' (GPU '+(opsSt.gpu||'默认')+')':'SSH '+(cfg.sshUser?cfg.sshUser+'@':'')+cfg.sshHost):'本机'} (${r.root})\n`)
    }catch(e){
      setConnState('error')
      setTreeErr(e.message)
    }
  },[runner,sessionPass,desktopOps.stations])

  const disconnect=()=>{
    clearConnectionState()
    setSessionPass('')
    setTermOut(prev=>prev+'\n[已断开连接，会话密码已清除]\n')
    tell('已断开连接并清空当前会话凭据。')
  }

  const toggleFolder=async path=>{
    const next=new Set(expanded)
    if(next.has(path)){
      next.delete(path)
      setExpanded(next)
      return
    }
    next.add(path)
    setExpanded(next)
    if(dirMap[path])return
    setLoadingDirs(prev=>new Set([...prev,path]))
    try{
      const r=await api('exp-tree',{...reqParams(runner),dir:path})
      setDirMap(prev=>({...prev,[path]:r.entries||[]}))
    }catch(e){
      tell(e.message,'warn')
      setExpanded(prev=>{const s=new Set(prev);s.delete(path);return s})
    }finally{
      setLoadingDirs(prev=>{const s=new Set(prev);s.delete(path);return s})
    }
  }

  const navigateRoot=nextRoot=>{
    const patch=runner.mode==='ssh'?{remoteRoot:nextRoot}:{localRoot:nextRoot}
    const merged={...runner,...patch}
    setRunner(patch)
    connectAndLoad(merged)
  }

  const openFile=async path=>{
    const existing=openTabs.find(t=>t.path===path)
    if(existing){setActivePath(path);return}
    setFileBusy(true);setTreeErr('')
    try{
      const r=await api('exp-read',{...reqParams(runner),path})
      const tab={path:r.path,code:r.code,savedCode:r.code,ext:r.ext}
      setOpenTabs(tabs=>[...tabs.slice(-7),tab])
      setActivePath(r.path)
    }catch(e){
      tell(e.message,'warn')
    }finally{
      setFileBusy(false)
    }
  }

  const closeTab=(path,e)=>{
    e?.stopPropagation()
    setOpenTabs(tabs=>{
      const rest=tabs.filter(t=>t.path!==path)
      if(activePath===path)setActivePath(rest.at(-1)?.path||'')
      return rest
    })
  }

  const doc=openTabs.find(t=>t.path===activePath)||null
  const updateDocCode=code=>setOpenTabs(tabs=>tabs.map(t=>t.path===activePath?{...t,code}:t))

  const saveFile=async()=>{
    if(!doc||saving)return
    setSaving(true)
    try{
      await api('exp-write',{...reqParams(runner),path:doc.path,code:doc.code})
      setOpenTabs(tabs=>tabs.map(t=>t.path===doc.path?{...t,savedCode:doc.code}:t))
      tell('已保存到'+(runner.mode==='ssh'?'远程服务器 ':'本机 ')+doc.path)
    }catch(e){
      tell(e.message,'warn')
    }finally{
      setSaving(false)
    }
  }

  const pickFolder=async()=>{
    if(pickingDir)return
    setPickingDir(true)
    try{
      const r=await api('exp-pick-dir',{initial:runner.localRoot||hostInfo.defaultLocalRoot||''})
      if(!r.cancelled&&r.path){
        const next={...runner,mode:'local',localRoot:r.path}
        setRunner({mode:'local',localRoot:r.path})
        await connectAndLoad(next)
        tell('已打开本机文件夹：'+r.path)
      }
    }catch(e){
      tell(e.message,'warn')
    }finally{
      setPickingDir(false)
    }
  }

  const createEntry=async e=>{
    e.preventDefault()
    const rel=newEntryPath.trim().replaceAll('\\','/').replace(/^\/+|\/+$/g,'')
    if(!rel)return
    try{
      if(createKind==='folder'){
        await api('exp-mkdir',{...reqParams(runner),path:rel})
        setNewEntryPath('')
        setCreateKind('')
        await connectAndLoad()
        tell('已新建文件夹：'+rel)
      }else{
        await api('exp-write',{...reqParams(runner),path:rel,code:''})
        setNewEntryPath('')
        setCreateKind('')
        await connectAndLoad()
        await openFile(rel)
        tell('已新建文件：'+rel)
      }
    }catch(err){
      tell(err.message,'warn')
    }
  }

  const enterSubfolder=(item,e)=>{
    e?.stopPropagation()
    if(!connRoot)return
    const sepChar=runner.mode==='ssh'?'/':(connRoot.includes('\\')?'\\':'/')
    const base=connRoot.endsWith(sepChar)?connRoot.slice(0,-1):connRoot
    const next=base+sepChar+item.path.replaceAll('/',sepChar)
    navigateRoot(next)
  }

  const runCommand=async(overrideCmd='')=>{
    const text=(overrideCmd||cmd).trim()
    if(!text||running)return
    if(runner.mode==='ssh'&&!runner.sshHost.trim()){
      tell('请先选择或添加远程 SSH 服务器。','warn')
      setSrvModal(true)
      return
    }
    setHistory(h=>[text,...h.filter(x=>x!==text)].slice(0,30))
    setHistIdx(-1)
    setRunning(true)
    const targetLabel=runner.mode==='ssh'?(runner.sshUser?runner.sshUser+'@':'')+runner.sshHost+':'+(runner.remoteRoot||'~'):(runner.localRoot||hostInfo.defaultLocalRoot||'本机目录')
    setTermOut(prev=>prev+`\n$ [${runner.mode==='ssh'?'SSH '+runner.sshHost:'LOCAL'}] ${text}\n`)
    const ctrl=new AbortController()
    abortRef.current=ctrl
    try{
      const res=await streamExec({...reqParams(runner),command:text},ctrl.signal,chunk=>{
        setTermOut(prev=>prev+chunk)
        requestAnimationFrame(()=>{if(termRef.current)termRef.current.scrollTop=termRef.current.scrollHeight})
      })
      const snapshot={
        at:Date.now(),mode:runner.mode,target:targetLabel,cmd:text,
        code:res.code,durationMs:res.durationMs,
        stdout:res.stdout.slice(0,12000),stderr:res.stderr.slice(0,4000)
      }
      setLastRun(snapshot)
      const autoChart=parseChartFromText(res.stdout)
      if(autoChart)tell('运行完成（退出码 '+res.code+'），已识别到指标，可点「记入本次实验」保存。')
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
    if(parsed){setShowAnalyst(true);setRightTab('viz')}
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
      `执行环境：${runner.mode==='ssh'?'远程 SSH '+runner.sshHost+' ('+runner.remoteRoot+')':'本机 ('+(runner.localRoot||hostInfo.defaultLocalRoot||'默认目录')+')'}`,
      `环境落位约定：代码目录=${ws.codeDir||connRoot||'.'} ｜ 运行环境=${ws.envSpec||'默认'} ｜ 数据目录=${ws.dataDir||'./data'} ｜ 报告目录=${ws.reportDir||'reports'}`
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
  },[proj,runner,ws,connRoot,hostInfo.defaultLocalRoot,doc,selectedRun])

  const launchAi=kind=>{
    setShowAnalyst(true)
    if(kind==='design'){
      setRightTab('design')
      setPreset(p=>({seq:(p?.seq||0)+1,text:buildExperimentDesignPrompt(proj,ws,connRoot,doc?.path),attach:true}))
      tell('已装填「AI 实验思路与可执行代码」提示词，发送后可一键写入当前环境！')
      return
    }
    setRightTab('report')
    setPreset(p=>({seq:(p?.seq||0)+1,text:buildExperimentReportPrompt(proj,selectedRun,kind),attach:true}))
    tell('已装填「'+(kind==='chart'?'生成可视化图表':'生成实验报告')+'」提示词并附上实验日志，请核对后发送。')
  }

  const handleAiReply=text=>{
    setLastAiReply(text)
    const kit=parseExperimentKit(text)
    if(kit){
      setAiKit(kit)
      const map={}
      kit.files.forEach((f,idx)=>{map[idx]=joinRel(ws.codeDir,f.path)})
      setKitPaths(map)
      tell(`AI 已生成实验方案（含 ${kit.files.length} 个代码文件），确认落位路径后可一键写入当前环境！`)
    }
    const chart=parseChartFromText(text)
    const isReportLike=rightTab==='report'||/实验报告|核心指标|消融|实验目的/.test(text)
    if(chart||isReportLike){
      const patch={}
      if(chart)patch.chart=chart
      if(isReportLike){
        const entry={
          id:'rep_'+Date.now().toString(36),
          at:Date.now(),
          title:(chart?.title||proj.name+' 实验报告')+' · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}),
          md:text.slice(0,48000),
          chart:chart||null
        }
        patch.reportMd=text.slice(0,48000)
        patch.expReports=[entry,...(proj.expReports||[])].slice(0,20)
        setAutoReportNotice({title:entry.title,hasChart:Boolean(chart),md:entry.md})
      }
      if(Object.keys(patch).length)updateActive(patch)
      if(chart&&isReportLike)tell('已自动记录实验报告，并从报告指标自动生成可视化图表！')
      else if(chart)tell('已自动从回复中提取图表数据并更新可视化面板！')
    }
  }

  const writeKitToEnv=async()=>{
    if(!aiKit?.files?.length||writingKit)return
    setWritingKit(true)
    try{
      let firstWritten=''
      for(let idx=0;idx<aiKit.files.length;idx++){
        const f=aiKit.files[idx]
        const targetPath=(kitPaths[idx]||f.path).trim().replace(/^[/\\]+/,'')
        if(!targetPath)continue
        await api('exp-write',{...reqParams(runner),path:targetPath,code:f.content})
        if(!firstWritten)firstWritten=targetPath
      }
      if(aiKit.experiments?.length){
        const added=aiKit.experiments.map(normalizeExperiment).filter(Boolean)
        if(added.length)updateActive({experiments:[...(proj.experiments||[]),...added].slice(0,24)})
      }
      if(connState==='connected'){
        const refreshed=await api('exp-tree',{...reqParams(runner),dir:''}).catch(()=>null)
        if(refreshed)setDirMap(m=>({...m,'':refreshed.entries||[]}))
        if(firstWritten)await openFile(firstWritten)
      }
      if(aiKit.runCmd)setCmd(withEnvCmd(aiKit.runCmd))
      tell(`已将 ${aiKit.files.length} 个实验代码文件写入当前${runner.mode==='ssh'?'远程 SSH':'本机'}环境！`)
    }catch(e){
      tell('写入环境失败：'+e.message,'warn')
    }finally{setWritingKit(false)}
  }

  const saveReportToEnv=async(mdText='')=>{
    const content=mdText||lastAiReply||proj.reportMd
    if(!content)return
    const stamp=new Date().toISOString().replace(/[:T]/g,'-').slice(0,16)
    const dir=(ws.reportDir||'reports').trim().replace(/^[/\\]+|[/\\]+$/g,'')||'reports'
    const relPath=dir+'/exp_report_'+stamp+'.md'
    try{
      await api('exp-write',{...reqParams(runner),path:relPath,code:content})
      if(connState==='connected'){
        const refreshed=await api('exp-tree',{...reqParams(runner),dir:''}).catch(()=>null)
        if(refreshed)setDirMap(m=>({...m,'':refreshed.entries||[]}))
      }
      tell('已将实验报告写入当前环境：'+relPath)
    }catch(e){
      tell('写入报告文件失败：'+e.message,'warn')
    }
  }

  const syncWsToMemory=async()=>{
    const seed=buildProjectMemoryMarkdown(proj)
    try{
      await api('project-memory',{op:'write',projectId:proj.id,content:seed})
      tell('已将当前项目的目录、环境配置与最新结论同步至项目记忆 (MEMORY.md)！')
    }catch(e){tell(e.message,'warn')}
  }

  const applyPastedChart=()=>{
    const spec=parseChartFromText(pasteChart)
    if(!spec){tell('未能识别有效的 CSV、JSON 或 `key: value` 数据，请检查格式。','warn');return}
    updateActive({chart:spec})
    setPasteChart('')
    tell('已渲染可视化图表：'+spec.title)
  }

  // Flatten lazy-loaded directory map into a VS Code-style indented tree
  const flatRows=useMemo(()=>{
    const out=[]
    const q=fileFilter.trim().toLowerCase()
    function visit(parent,depth){
      const list=dirMap[parent]||[]
      for(const item of list){
        if(!showHidden&&item.hidden)continue
        const match=!q||item.name.toLowerCase().includes(q)||item.path.toLowerCase().includes(q)
        const isOpen=expanded.has(item.path)
        if(match)out.push({...item,depth,isOpen,loading:loadingDirs.has(item.path)})
        if(item.folder&&isOpen)visit(item.path,depth+1)
      }
    }
    visit('',0)
    return out
  },[dirMap,expanded,loadingDirs,showHidden,fileFilter])

  const hiddenCount=(dirMap['']||[]).filter(x=>x.hidden).length
  const dirty=Boolean(doc&&doc.code!==doc.savedCode)
  const hostKeyErr=/指纹已变更/.test(treeErr)
  const authErr=/Permission denied|认证未通过/.test(treeErr)

  // Unified server dropdown options (Desktop Ops workstations + custom saved + ~/.ssh/config aliases)
  const serverChoices=useMemo(()=>{
    const list=[]
    if(desktopOps.available){
      for(const st of desktopOps.stations){
        list.push({key:'ops:'+st.id,group:'ops',label:`[桌面运维] ${st.name}${st.gpu?' · GPU '+st.gpu:''}`,ops:st})
      }
    }
    for(const s of servers){
      list.push({key:'srv:'+s.id,group:'srv',label:s.name+(s.host!==s.name?' ('+s.host+')':''),srv:s})
    }
    for(const alias of hostInfo.hosts){
      if(!servers.some(s=>s.host===alias)&&!(desktopOps.stations||[]).some(st=>st.alias===alias||st.host===alias)){
        list.push({key:'alias:'+alias,group:'alias',label:alias+' (ssh config)',alias})
      }
    }
    return list
  },[desktopOps,servers,hostInfo.hosts])

  const selectedServerKey=useMemo(()=>{
    if(runner.opsStationId&&desktopOps.stations?.some(s=>s.id===runner.opsStationId))return 'ops:'+runner.opsStationId
    if(runner.serverId&&servers.some(s=>s.id===runner.serverId))return 'srv:'+runner.serverId
    if(runner.sshHost&&hostInfo.hosts.includes(runner.sshHost))return 'alias:'+runner.sshHost
    return ''
  },[runner.opsStationId,runner.serverId,runner.sshHost,desktopOps.stations,servers,hostInfo.hosts])

  const connectOpsStation=st=>{
    clearConnectionState()
    setSessionPass('')
    const next={
      ...runner,
      mode:'ssh',
      opsStationId:st.id,
      serverId:'',
      sshHost:st.host,
      sshUser:st.user||'',
      sshPort:st.port??'',
      remoteRoot:st.projectDir||'~',
      relaxHostKey:false
    }
    setRunner(next)
    setSrvModal(false)
    connectAndLoad(next,'')
  }

  const triggerOpsAction=async(action,extra={})=>{
    setOpsMenuOpen(false)
    try{
      const r=await api('exp-ops-action',{action,stationId:activeOps?.id||desktopOps.stations?.[0]?.id||'',...extra})
      tell(r.message||'已启动桌面运维操作。')
      if(action==='monitor'&&r.monitorUrl){
        window.open(r.monitorUrl,'edgelab_ops_monitor','popup=yes,width=1260,height=820,resizable=yes,scrollbars=yes')
      }
    }catch(e){
      tell(e.message,'warn')
    }
  }

  const onSelectServer=val=>{
    clearConnectionState()
    if(!val){
      setRunner({opsStationId:'',serverId:''})
      return
    }
    if(val.startsWith('ops:')){
      const st=desktopOps.stations?.find(x=>x.id===val.slice(4))
      if(st)connectOpsStation(st)
      return
    }
    if(val.startsWith('srv:')){
      const s=servers.find(x=>x.id===val.slice(4))
      if(s){
        const next={...runner,mode:'ssh',opsStationId:'',serverId:s.id,sshHost:s.host,sshUser:s.user||'',sshPort:s.port??'',remoteRoot:s.remoteRoot||'~',relaxHostKey:Boolean(s.relaxHostKey)}
        setRunner(next)
        if(s.authType==='password')setSessionPass('')
        else connectAndLoad(next,'')
      }
    }else if(val.startsWith('alias:')){
      const alias=val.slice(6)
      // If an ssh config alias matches a Desktop Ops station, default to its project dir if present
      const matchedOps=desktopOps.stations?.find(st=>st.alias===alias||(/l20/i.test(alias)&&st.primary))
      const next={...runner,mode:'ssh',opsStationId:matchedOps?.id||'',serverId:'',sshHost:matchedOps?.host||alias,sshUser:matchedOps?.user||'',sshPort:matchedOps?.port??'',remoteRoot:matchedOps?.projectDir||'~'}
      setRunner(next)
      setSessionPass('')
      connectAndLoad(next,'')
    }
  }

  return <div data-testid="experiment-bench" className={cx('benchIde',!showProjects&&'noLeft',!showAnalyst&&'noRight')}>
    {/* Full-bleed VS Code Top Connection & Panel Bar (collapsible via Top toggle) */}
    {!topCollapsed&&<div className="benchTopBar" data-testid="bench-top-bar">
      <Btn size={13} className={cx('mini',showProjects&&'soft')} icon={PanelLeft} title="显示/收起项目栏" onClick={()=>setShowProjects(v=>!v)}>项目</Btn>

      <div className="benchModeSwitch" role="group" aria-label="执行环境">
        <button type="button" data-testid="bench-mode-local" className={cx(runner.mode==='local'&&'active')} aria-pressed={runner.mode==='local'}
          onClick={()=>{clearConnectionState();setRunner({mode:'local'})}}><HardDrive size={13}/>本机</button>
        <button type="button" data-testid="bench-mode-ssh" className={cx(runner.mode==='ssh'&&'active')} aria-pressed={runner.mode==='ssh'}
          onClick={()=>{clearConnectionState();setRunner({mode:'ssh'})}}><Server size={13}/>远程 SSH</button>
      </div>

      {runner.mode==='local'?<>
        <Btn data-testid="bench-pick-dir" size={12} className="mini" icon={FolderOpen} look="outline" busy={pickingDir} title="打开系统文件夹选择框" onClick={pickFolder}>打开文件夹</Btn>
        <input className="benchPathIn" aria-label="本机项目目录" placeholder={hostInfo.defaultLocalRoot||'留空默认使用 EdgeLab 我的代码目录'}
          value={runner.localRoot} onChange={e=>setRunner({localRoot:e.target.value})}
          onKeyDown={e=>{if(e.key==='Enter')connectAndLoad()}}/>
      </>:<>
        <select data-testid="bench-srv-select" className="benchSrvSelect" aria-label="选择已配置服务器" value={selectedServerKey} onChange={e=>onSelectServer(e.target.value)}>
          <option value="">选择工作站 / 服务器…</option>
          {serverChoices.map(c=><option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        {activeOps?<>
          <input className="benchRemoteIn wide" aria-label="远程工作目录" placeholder={activeOps.projectDir||'~'}
            value={runner.remoteRoot} onChange={e=>setRunner({remoteRoot:e.target.value})}
            onKeyDown={e=>{if(e.key==='Enter')connectAndLoad()}}/>
          {activeOps.workDir&&activeOps.workDir!==activeOps.projectDir&&<button type="button" className="benchOpsDirSwitch"
            title={runner.remoteRoot===activeOps.workDir?`切回个人项目目录：${activeOps.projectDir}`:`切换到共享工作目录：${activeOps.workDir}`}
            onClick={()=>navigateRoot(runner.remoteRoot===activeOps.workDir?activeOps.projectDir:activeOps.workDir)}>
            {runner.remoteRoot===activeOps.workDir?'个人目录':'共享目录'}
          </button>}
          <span className="benchOpsGpuPill" title={activeOps.gpuDesc||`物理 GPU ${activeOps.gpu}`}>
            <Cpu size={12}/>
            {opsStatus?`CPU ${opsStatus.cpu.toFixed(0)}% · GPU ${opsStatus.gpu.toFixed(0)}% · 内存 ${opsStatus.memory.toFixed(0)}%`:`GPU ${activeOps.gpu||'0'}`}
          </span>
          <div className="benchOpsMenuWrap" ref={opsMenuRef}>
            <Btn data-testid="bench-ops-menu" size={12} className="mini" look="soft" icon={Activity} onClick={()=>setOpsMenuOpen(v=>!v)}>桌面运维</Btn>
            {opsMenuOpen&&<div className="benchOpsDropdown" role="menu">
              <button type="button" onClick={()=>triggerOpsAction('monitor')}><Activity size={13}/><span>网页资源监控 (CPU / GPU)</span></button>
              <button type="button" onClick={()=>triggerOpsAction('vscode',{remotePath:connRoot||activeOps.projectDir})}><Code2 size={13}/><span>用我的 VS Code 打开当前目录</span></button>
              <button type="button" onClick={()=>triggerOpsAction('ssh')}><Terminal size={13}/><span>打开原生实验终端</span></button>
              <button type="button" onClick={()=>triggerOpsAction('remote-files')}><FolderOpen size={13}/><span>远程文件 (SFTP / Z: 盘)</span></button>
              {activeOps.hasServiceWeb&&<button type="button" onClick={()=>triggerOpsAction('service-web')}><Globe size={13}/><span>一键 SSH 网页服务</span></button>}
              <hr/>
              <button type="button" onClick={()=>triggerOpsAction('app')}><ExternalLink size={13}/><span>打开「{desktopOps.name}」主面板</span></button>
            </div>}
          </div>
        </>:<>
          <input className="benchHostIn" aria-label="SSH 主机" placeholder="地址 / IP / 别名"
            value={runner.sshHost} onChange={e=>setRunner({sshHost:e.target.value,serverId:'',opsStationId:''})}/>
          <input className="benchUserIn" aria-label="SSH 用户名" placeholder="用户名(可选)"
            value={runner.sshUser||''} onChange={e=>setRunner({sshUser:e.target.value})}/>
          <input className="benchPortIn" type="number" min="1" max="65535" aria-label="SSH 端口" placeholder="端口" value={runner.sshPort??''}
            onChange={e=>setRunner({sshPort:e.target.value===''?'':+e.target.value})}/>
          <input className="benchPassIn" type="password" autoComplete="off" aria-label="SSH 密码" placeholder="密码(免密可空)"
            value={sessionPass} onChange={e=>setSessionPass(e.target.value)}/>
          {sessionPass&&<Btn data-testid="bench-save-key" size={12} className="mini" look="soft" icon={KeyRound} title="用当前密码将本机 SSH 公钥写入服务器，以后永久免密" onClick={async()=>{
            try{
              const r=await api('exp-install-key',reqParams(runner))
              tell(r.message,r.verified?'ok':'warn')
              if(r.verified){
                setSessionPass('')
                const existing=servers.find(s=>s.id===runner.serverId||s.host===runner.sshHost)
                const saved=upsertServer({
                  id:existing?.id||'',
                  name:existing?.name||runner.sshHost,
                  host:runner.sshHost,
                  port:runner.sshPort??'',
                  user:runner.sshUser||'',
                  authType:'key',
                  remoteRoot:runner.remoteRoot||'~',
                  relaxHostKey:Boolean(runner.relaxHostKey)
                })
                setRunner({serverId:saved.id})
                connectAndLoad({...runner,serverId:saved.id},'')
              }
            }catch(e){tell(e.message,'warn')}
          }}>配置免密</Btn>}
          <input className="benchRemoteIn" aria-label="远程工作目录" placeholder="~ 或 /data"
            value={runner.remoteRoot} onChange={e=>setRunner({remoteRoot:e.target.value})}
            onKeyDown={e=>{if(e.key==='Enter')connectAndLoad()}}/>
        </>}
        <Btn data-testid="bench-add-server" size={12} className="mini" icon={Plus} look="outline" title="添加自定义服务器或管理桌面运维集成" onClick={()=>setSrvModal(true)}>服务器</Btn>
      </>}

      <Btn data-testid="bench-connect" icon={RefreshCw} look={connState==='connected'?'outline':'primary'} className="mini" busy={connState==='connecting'} onClick={()=>connectAndLoad()}>
        {connState==='connected'?'刷新':'连接'}
      </Btn>
      {connState==='connected'&&<Btn data-testid="bench-disconnect" icon={Unplug} look="danger" className="mini" title="断开当前连接并清除会话密码" onClick={disconnect}>断开连接</Btn>}

      <span className={cx('benchConnDot',connState)}>
        <i/>{connState==='connected'?'已连接 · '+connLabel:connState==='connecting'?'连接中…':'未连接'}
      </span>

      <div className="push"/>
      <Btn data-testid="bench-toggle-analyst" size={13} className={cx('mini',showAnalyst&&'soft')} icon={PanelRight} onClick={()=>setShowAnalyst(v=>!v)}>
        图表 / AI 报告
      </Btn>
    </div>}

    {treeErr&&<div className="benchBanner warn" role="alert">
      <ShieldAlert size={14}/>
      <span>{treeErr}</span>
      <div className="push"/>
      {hostKeyErr&&<Btn size={12} className="mini" look="primary" onClick={()=>{
        const next={...runner,relaxHostKey:true}
        setRunner({relaxHostKey:true})
        connectAndLoad(next)
      }}>允许新指纹并重连</Btn>}
      {authErr&&<Btn size={12} className="mini" look="primary" onClick={()=>setSrvModal(true)}>填写用户名与密码</Btn>}
      <Btn size={12} className="mini square" icon={X} title="关闭提示" onClick={()=>setTreeErr('')}/>
    </div>}

    {/* Main Full-Bleed IDE Body */}
    <div className="benchBody">
      {/* Collapsible Column 1: Multi-Project Rail */}
      {showProjects&&<aside className="benchRail" data-testid="bench-project-rail">
        <div className="benchRailHead">
          <b>研究项目（{projects.length}）</b>
          <Btn data-testid="bench-new-project" icon={FolderPlus} className="mini" look="soft" onClick={()=>setCreating(v=>!v)}>新建</Btn>
        </div>

        {creating&&<form className="bpNewBox" onSubmit={e=>{
          e.preventDefault()
          const p=createProject(newTpl,newName)
          setNewName('');setCreating(false)
          tell('已新建并切换到项目「'+p.name+'」。')
        }}>
          <select aria-label="选择新项目方向模板" value={newTpl} onChange={e=>setNewTpl(e.target.value)}>
            <option value="custom">空白自定义方向</option>
            {DOMAIN_TEMPLATES.filter(t=>t.id!=='custom').map(t=><option key={t.id} value={t.id}>{t.short} · {t.field}</option>)}
          </select>
          <input data-testid="bench-new-name" type="text" placeholder="新项目名称（可选）" value={newName} onChange={e=>setNewName(e.target.value)}/>
          <div className="row">
            <Btn className="mini" onClick={()=>{setCreating(false);openModal('blueprint')}}>AI 规划新建</Btn>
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
                <span className="bpEnvPill">{p.runner?.mode==='ssh'?'SSH '+(p.runner.sshHost||'未填'):'本机'} · {(p.runs||[]).length} 次</span>
              </button>
              {projects.length>1&&<button type="button" className="bpDel" title="删除项目" aria-label={'删除 '+p.name} onClick={()=>deleteProject(p.id)}>
                <Trash2 size={13}/>
              </button>}
            </div>
          })}
        </div>

        <div className="benchRailPlan">
          <div className="row benchRailTabs">
            <button type="button" data-testid="bench-rail-exp-tab" className={cx(railTab==='exp'&&'active')} onClick={()=>setRailTab('exp')}>
              实验计划 ({(proj.experiments||[]).length})
            </button>
            <button type="button" className={cx(railTab==='plan'&&'active')} onClick={()=>setRailTab('plan')}>
              阶段任务
            </button>
            <div className="push"/>
            <Btn size={12} className="mini" icon={Compass} title="规划新项目或完整实验计划" onClick={()=>openModal('blueprint')}>规划</Btn>
          </div>
          {railTab==='exp'?<div className="benchMiniPlan scroll" data-testid="bench-exp-plan">
            {(proj.experiments||[]).length?(proj.experiments||[]).map(exp=><div key={exp.id} className={cx('benchExpMini',exp.status==='done'&&'done')}>
              <button type="button" className="benchMiniTask" onClick={()=>updateActive({
                experiments:(proj.experiments||[]).map(x=>x.id===exp.id?{...x,status:x.status==='done'?'todo':'done'}:x)
              })}>
                <i>{exp.status==='done'&&<Check size={10}/>}</i>
                <span><b>{exp.name}</b>{exp.metrics&&<small>{exp.metrics}</small>}</span>
              </button>
              {exp.cmd&&<button type="button" className="benchExpRun" title={'在终端运行：'+exp.cmd} aria-label={'运行 '+exp.name}
                disabled={running} onClick={()=>{setCmd(exp.cmd);setShowTerminal(true);runCommand(exp.cmd)}}>
                <Play size={11}/>
              </button>}
            </div>):<small className="benchNoExp">点右上「规划」设计或让 AI 生成完整实验计划</small>}
          </div>:<div className="benchMiniPlan scroll">
            {proj.plan.slice(0,6).map(item=><button key={item.id} type="button" className={cx('benchMiniTask',item.done&&'done')}
              onClick={()=>updateActive({plan:proj.plan.map(x=>x.id===item.id?{...x,done:!x.done}:x)})}>
              <i>{item.done&&<Check size={10}/>}</i>
              <span>{item.title}</span>
            </button>)}
          </div>}
        </div>
      </aside>}

      {/* Center: Resizable VS Code Explorer + Huge Editor + Resizable Terminal */}
      <section className="benchCenter" ref={centerRef}>
        <div className={cx('benchWorkSplit',!showExplorer&&'noExplorer')} ref={workRef}
          style={{gridTemplateColumns:showExplorer?`${Math.min(460,Math.max(236,treeW))}px 1px minmax(0,1fr)`:'minmax(0,1fr)'}}>
          {/* VS Code-Style Lazy File Explorer (collapsible!) */}
          {showExplorer&&<div className="benchTreePane" data-testid="bench-explorer">
            <div className="benchPaneHead">
              <b>{runner.mode==='ssh'?'远程文件':'本机文件'}</b>
              <div className="push"/>
              {runner.mode==='local'&&<Btn size={13} className="square mini" icon={FolderOpen} title="打开其他本机文件夹" busy={pickingDir} onClick={pickFolder}/>}
              {connState==='connected'&&<>
                <Btn size={13} className="square mini" icon={ArrowUp} title="进入上级目录 (..)" onClick={()=>navigateRoot(parentPath(connRoot,runner.mode==='ssh'))}/>
                {runner.mode==='ssh'&&<Btn size={13} className="square mini" icon={Home} title="回到用户主目录 (~)" onClick={()=>navigateRoot('~')}/>}
                <Btn size={13} className={cx('square mini',showHidden&&'soft')} icon={showHidden?Eye:EyeOff} title={showHidden?'隐藏以 . 开头的隐藏文件':'显示隐藏文件（含 '+hiddenCount+' 项 .*）'} onClick={()=>setShowHidden(v=>!v)}/>
                <Btn data-testid="bench-new-file" size={13} className={cx('square mini',createKind==='file'&&'soft')} icon={FilePlus2} title="新建文件" onClick={()=>{setCreateKind(k=>k==='file'?'':'file');setNewEntryPath('')}}/>
                <Btn data-testid="bench-new-folder" size={13} className={cx('square mini',createKind==='folder'&&'soft')} icon={FolderPlus} title="新建文件夹" onClick={()=>{setCreateKind(k=>k==='folder'?'':'folder');setNewEntryPath('')}}/>
                <Btn size={13} className="square mini" icon={RefreshCw} title="重新读取目录" busy={connState==='connecting'} onClick={()=>connectAndLoad()}/>
              </>}
              <Btn size={13} className="square mini" icon={X} title="收起左栏资源管理器" onClick={()=>setShowExplorer(false)}/>
            </div>

            {connState==='connected'&&<div className="benchPathCrumb" title={connRoot}>
              <code>{connRoot}</code>
            </div>}

            {connState==='connected'&&<label className="benchFilterBox">
              <Search size={12}/>
              <input type="search" aria-label="筛选文件" placeholder="筛选当前已展开文件…" value={fileFilter} onChange={e=>setFileFilter(e.target.value)}/>
            </label>}

            {createKind&&<form className="benchNewFile" onSubmit={createEntry}>
              <input data-testid="bench-new-entry-input" type="text"
                placeholder={createKind==='folder'?'新建文件夹路径，如 exp/ablation':'新建文件路径，如 exp/run.py'}
                value={newEntryPath} onChange={e=>setNewEntryPath(e.target.value)}/>
              <Btn type="submit" className="mini" look="primary">创建</Btn>
            </form>}

            <div className="benchTreeList scroll" data-testid="bench-file-tree">
              {connState!=='connected'?<div className="benchEmptyHint">
                <Server size={24}/>
                <b>{runner.mode==='ssh'?(desktopOps.available?`一键连接「${desktopOps.name}」工作站`:'连接你的远程服务器'):'打开本机项目文件夹'}</b>
                <p>{runner.mode==='ssh'?(desktopOps.available?'已自动集成你的桌面运维配置，点击下方任意工作站即可免输密码直连对应项目目录与 GPU。':'支持 ~/.ssh/config 免密登录，也可点击上方「+ 服务器」输入任意 IP、用户名与密码并一键配置免密。'):'点击「打开文件夹」直接选择本机目录，或点「连接」读取当前路径。'}</p>
                {runner.mode==='ssh'&&desktopOps.available&&<div className="benchOpsQuickGrid">
                  {desktopOps.stations.map(st=><button key={st.id} type="button" className="benchOpsCard" onClick={()=>connectOpsStation(st)}>
                    <b>{st.name}</b>
                    <small>{st.projectDir} · GPU {st.gpu||'0'}</small>
                  </button>)}
                </div>}
                <div className="row">
                  {runner.mode==='local'&&<Btn look="primary" className="mini" icon={FolderOpen} busy={pickingDir} onClick={pickFolder}>打开文件夹</Btn>}
                  <Btn look={runner.mode==='local'||(runner.mode==='ssh'&&desktopOps.available)?'outline':'primary'} className="mini" icon={RefreshCw} onClick={()=>connectAndLoad()}>立即连接</Btn>
                  {runner.mode==='ssh'&&desktopOps.available&&<Btn look="soft" className="mini" icon={ExternalLink} onClick={()=>triggerOpsAction('app')}>打开桌面运维</Btn>}
                  {runner.mode==='ssh'&&<Btn look="outline" className="mini" icon={Plus} onClick={()=>setSrvModal(true)}>添加服务器</Btn>}
                </div>
              </div>:!flatRows.length?<div className="benchEmptyHint">
                <p>{fileFilter?'没有匹配的文件。':hiddenCount>0?`当前目录无可见普通文件（另有 ${hiddenCount} 个隐藏文件，可点上方眼睛图标显示）。`:'该目录为空。'}</p>
              </div>:flatRows.map(item=><div key={item.path}
                className={cx('benchNodeRow',item.folder&&'isDir',item.hidden&&'isHidden',activePath===item.path&&'active')}>
                <button type="button" className="benchNode" style={{paddingLeft:(8+item.depth*16)+'px'}}
                  onClick={()=>item.folder?toggleFolder(item.path):openFile(item.path)}>
                  {item.folder?(item.loading?<LoaderCircle size={12} className="spin"/>:item.isOpen?<ChevronDown size={12}/>:<ChevronRight size={12}/>):<span className="benchLeafGap"/>}
                  {item.folder?(item.isOpen?<FolderOpen size={14} className="bIcon dir"/>:<Folder size={14} className="bIcon dir"/>):<FileCode2 size={14} className={cx('bIcon',fileTone(item.name))}/>}
                  <span className="benchNodeName" title={item.path}>{item.name}</span>
                  {item.symlink&&<Link2 size={11} className="benchSym" title="符号链接"/>}
                  {!item.folder&&item.size>0&&<small className="benchNodeSize">{fmtSize(item.size)}</small>}
                </button>
                {item.folder&&<button type="button" className="benchEnterDir" title={'进入此文件夹：'+item.name} aria-label={'进入文件夹 '+item.name} onClick={e=>enterSubfolder(item,e)}>
                  <ArrowUpRight size={12}/>
                </button>}
              </div>)}
            </div>
          </div>}

          {showExplorer&&<Drag onMove={x=>{
            const rect=workRef.current?.getBoundingClientRect()
            if(rect)setTreeW(Math.round(Math.min(460,Math.max(236,x-rect.left))))
          }} reset={()=>setTreeW(280)}/>}

          {/* Spacious Multi-Tab Monaco Editor */}
          <div className="benchEditorPane">
            <div className="benchTabStrip">
              <div className="benchOpenTabs scroll">
                {openTabs.length?openTabs.map(t=>{
                  const isDirty=t.code!==t.savedCode
                  const name=t.path.split('/').pop()
                  return <div key={t.path} className={cx('benchFileTab',t.path===activePath&&'active')}>
                    <button type="button" className="benchTabPick" title={t.path} onClick={()=>setActivePath(t.path)}>
                      <FileCode2 size={13} className={cx('bIcon',fileTone(name))}/>
                      <span>{name}</span>
                      {isDirty&&<i className="dirtyDot" title="有未保存更改"/>}
                    </button>
                    <button type="button" className="benchTabClose" aria-label={'关闭 '+name} onClick={e=>closeTab(t.path,e)}><X size={12}/></button>
                  </div>
                }):<span className="benchTabPlaceholder">点击左侧资源管理器中的文件即可打开编辑（支持多标签页）</span>}
              </div>
              <div className="benchEditorBtns">
                {doc&&/^(?:csv|tsv|json|log|txt)$/i.test(doc.ext)&&<Btn size={12} className="mini" look="soft" icon={BarChart3} onClick={()=>{
                  const spec=parseChartFromText(doc.code)
                  if(spec){updateActive({chart:spec});setShowAnalyst(true);setRightTab('viz');tell('已将 '+doc.path+' 渲染为可视化图表！')}
                  else{setShowAnalyst(true);setRightTab('report');tell('未检测到标准表格列，已打开右侧 AI 面板交由模型解析。','warn')}
                }}>可视化</Btn>}
                <Btn size={12} className="mini" look={dirty?'primary':'outline'} icon={Save} busy={saving} disabled={!doc||!dirty} onClick={saveFile}>保存</Btn>
                <div className="benchLayoutGroup" role="group" aria-label="面板展开与收起">
                  {onToggleTop&&<button type="button" data-testid="bench-toggle-top" className={cx(!topCollapsed&&'active')} aria-pressed={!topCollapsed}
                    aria-label={topCollapsed?'展开上栏':'收起上栏'} title={topCollapsed?'展开上栏（标签与连接栏）':'收起上栏以获得更大视野'} onClick={onToggleTop}><PanelTop size={14}/></button>}
                  <button type="button" data-testid="bench-toggle-explorer" className={cx(showExplorer&&'active')} aria-pressed={showExplorer}
                    aria-label={showExplorer?'收起左栏':'展开左栏'} title={showExplorer?'收起左栏文件树':'展开左栏文件树'} onClick={()=>setShowExplorer(v=>!v)}><PanelLeft size={14}/></button>
                  <button type="button" data-testid="bench-toggle-terminal" className={cx(showTerminal&&'active')} aria-pressed={showTerminal}
                    aria-label={showTerminal?'收起下栏':'展开下栏'} title={showTerminal?'收起下栏终端':'展开下栏终端'} onClick={()=>setShowTerminal(v=>!v)}><PanelBottom size={14}/></button>
                  <button type="button" data-testid="bench-toggle-right" className={cx(showAnalyst&&'active')} aria-pressed={showAnalyst}
                    aria-label={showAnalyst?'收起右栏':'展开右栏'} title={showAnalyst?'收起右栏图表与 AI 报告':'展开右栏图表与 AI 报告'} onClick={()=>setShowAnalyst(v=>!v)}><PanelRight size={14}/></button>
                </div>
              </div>
            </div>

            <div className="benchEditorHost">
              {fileBusy?<div className="benchEmptyHint"><LoaderCircle size={18} className="spin"/><span>正在读取文件…</span></div>:doc?
                <Editor filename={'bench/'+proj.id+'/'+doc.path} value={doc.code} language={langFor(doc.path)}
                  ariaLabel="实验台文件编辑器" font={settings.font||15} wrap={settings.wrap!==false}
                  onChange={updateDocCode} save={saveFile}/>:
                <div className="benchEmptyHint">
                  <FlaskConical size={28}/>
                  <b>类 VS Code 远程 / 本机实验编辑器</b>
                  <p>左侧目录按需懒加载，完整显示所有文件夹与符号链接；点击任意 <code>.py / .cpp / .cu / .yaml / .sh / .csv / .json</code> 文件即可高清晰编辑并 <code>Ctrl+S</code> 保存回服务器。</p>
                </div>}
            </div>
          </div>
        </div>

        {showTerminal&&<Drag vert onMove={y=>{
          const rect=centerRef.current?.getBoundingClientRect()
          if(rect)setTermPct(Math.round(Math.min(68,Math.max(18,(rect.bottom-y)*100/rect.height))))
        }} reset={()=>setTermPct(34)}/>}

        {/* Resizable & Collapsible Interactive Local / SSH Terminal */}
        {showTerminal&&<div className="benchTerminal" data-testid="bench-terminal" style={{height:Math.min(68,Math.max(18,termPct))+'%'}}>
          <div className="benchPaneHead">
            <Terminal size={13}/>
            <b>{runner.mode==='ssh'?'SSH 远程终端':'本机终端'}</b>
            <div className="benchQuickCmds">
              {(runner.mode==='ssh'?['nvidia-smi','ls -la','df -h','git status']:['dir','git status','python --version']).map(c=>
                <button key={c} type="button" onClick={()=>{setCmd(c);runCommand(c)}} disabled={running}>{c}</button>
              )}
            </div>
            <div className="push"/>
            {lastRun&&<span className={cx('benchExitTag',lastRun.code===0?'ok':'bad')}>exit {lastRun.code} · {(lastRun.durationMs/1000).toFixed(2)}s</span>}
            {lastRun&&lastRun.code!==0&&<>
              <Btn data-testid="bench-error-memory" size={12} className="mini" look="outline" title="将本次报错与命令归档到本项目 MEMORY.md，避免下次重踩" onClick={async()=>{
                const note=`命令：\`${lastRun.cmd}\`（退出码 ${lastRun.code}）\n报错摘录：\n\`\`\`\n${(lastRun.stderr||lastRun.stdout||'').slice(0,480)}\n\`\`\``
                await api('project-memory',{op:'append',projectId:proj.id,heading:'实验台报错坑点',note}).catch(()=>{})
                tell('已将本次终端报错归档至项目记忆 (MEMORY.md)！')
              }}>归档坑点</Btn>
              <Btn data-testid="bench-error-drill" size={12} className="mini" look="soft" title="围绕这次真实报错生成一道 3 分钟针对性微练习" onClick={()=>addFrom(`请针对我刚才在实验台遇到的真实报错，设计一道 3 分钟可独立运行的 C++17 微练习题（剥离项目大环境，用最小复现片段检验导致该报错的底层原理）：\n命令：${lastRun.cmd}\n错误输出：\n${(lastRun.stderr||lastRun.stdout||'').slice(0,1200)}`)}>报错转微练习</Btn>
            </>}
            <Btn size={12} className="mini" look="soft" disabled={!lastRun} onClick={snapshotCurrentRun}>记入本次实验</Btn>
            <Btn size={12} className="mini" icon={Sparkles} onClick={()=>launchAi('report')}>生成 AI 报告</Btn>
            <Btn size={13} className="square mini" icon={X} title="收起下栏终端" onClick={()=>setShowTerminal(false)}/>
          </div>

          <form className="benchCmdRow" onSubmit={e=>{e.preventDefault();runCommand()}}>
            <span className="benchPrompt">$</span>
            <input data-testid="bench-cmd-input" type="text" placeholder="输入命令运行实验，如 python eval.py --config exp.yaml（↑↓ 历史命令）"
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

          <pre ref={termRef} className="benchConsole scroll">{termOut||'就绪。连接本机目录或远程 SSH 服务器后，可在此运行终端命令与实验脚本；拖动上方分隔条可调整终端高度。'}</pre>

          {(proj.runs||[]).length>0&&<div className="benchRunsStrip">
            <small>已保存运行（{proj.runs.length}）：</small>
            {proj.runs.slice(0,6).map(r=><button key={r.id} type="button" className={cx('benchRunChip',selectedRun?.id===r.id&&'active')}
              onClick={()=>{setSelectedRunId(r.id);setTermOut(`# [${dateLabel(r.at)}] ${r.target}\n$ ${r.cmd}\n\n${r.stdout}${r.stderr?'\n--- stderr ---\n'+r.stderr:''}`)}}>
              <i className={r.code===0?'ok':'bad'}/>{r.cmd.slice(0,26)}
            </button>)}
          </div>}
        </div>}
      </section>

      {/* Collapsible Right Drawer: Data Visualization / AI Experiment Design / AI Experiment Report */}
      {showAnalyst&&<aside className="benchAnalyst" data-testid="bench-analyst">
        <div className="benchAnalystTabs" role="tablist" aria-label="实验助手与可视化">
          <button type="button" role="tab" data-testid="bench-tab-viz" aria-selected={rightTab==='viz'} onClick={()=>setRightTab('viz')}>
            <BarChart3 size={13}/>可视化
          </button>
          <button type="button" role="tab" data-testid="bench-tab-design" aria-selected={rightTab==='design'} onClick={()=>setRightTab('design')}>
            <FlaskConical size={13}/>AI 实验设计
          </button>
          <button type="button" role="tab" data-testid="bench-tab-report" aria-selected={rightTab==='report'} onClick={()=>setRightTab('report')}>
            <Sparkles size={13}/>AI 报告
          </button>
          <Btn size={13} className="square mini benchCloseDrawer" icon={X} title="收起分析面板" onClick={()=>setShowAnalyst(false)}/>
        </div>

        {rightTab==='viz'?<div className="benchVizPane scroll">
          {proj.chart?<ChartView chart={proj.chart} onKindChange={kind=>updateActive({chart:{...proj.chart,kind}})}/>:
            <div className="benchVizEmpty">
              <BarChart3 size={24}/>
              <b>尚无可视化图表</b>
              <p>运行实验并生成 AI 报告会自动解析表格/指标并渲染图表；也可直接打开 CSV 文件或粘贴数据出图。</p>
            </div>}

          <div className="benchVizActions">
            <Btn icon={FlaskConical} look="soft" className="mini" onClick={()=>launchAi('design')}>AI 设计实验</Btn>
            <Btn icon={Sparkles} look="primary" className="mini" onClick={()=>launchAi('chart')}>AI 生成图表</Btn>
            <Btn icon={FileText} look="outline" className="mini" onClick={()=>launchAi('report')}>生成报告</Btn>
          </div>

          <div className="benchPasteChart">
            <label>
              <b>粘贴实验数据（CSV / Markdown 表格 / JSON / `指标: 数值`）</b>
              <textarea rows={4} placeholder={'method,P50_ms,P95_ms\nBaseline,12.4,18.9\nOurs,6.2,9.1'}
                value={pasteChart} onChange={e=>setPasteChart(e.target.value)}/>
            </label>
            <div className="row">
              <small>自动识别折线/柱状图并可导出 SVG / CSV</small>
              <div className="push"/>
              <Btn className="mini" look="outline" disabled={!pasteChart.trim()} onClick={applyPastedChart}>解析并画图</Btn>
            </div>
          </div>

          {(proj.expReports||[]).length>0&&<div className="benchReportHist">
            <div className="row"><b>历史实验报告（{proj.expReports.length}）</b><span className="push"/><small>点击切换图表与全文</small></div>
            <div className="benchRepList">
              {proj.expReports.slice(0,6).map(rep=><button key={rep.id} type="button" className="benchRepChip" onClick={()=>{
                updateActive({reportMd:rep.md,...(rep.chart?{chart:rep.chart}:{})})
                tell('已载入历史报告：'+rep.title)
              }}>
                <FileText size={12}/><span>{rep.title}</span>{rep.chart&&<em>有图</em>}
              </button>)}
            </div>
          </div>}

          {proj.reportMd&&<div className="benchSavedReport">
            <div className="row">
              <b>已记录的项目实验报告</b>
              <div className="push"/>
              <Btn size={12} className="mini" look="outline" icon={Save} onClick={()=>saveReportToEnv(proj.reportMd)}>写入环境</Btn>
              <Btn size={12} className="mini" icon={Download} onClick={()=>saveDownload(proj.name+'-实验报告.md',proj.reportMd,'text/markdown')}>导出 .md</Btn>
            </div>
            <pre className="scroll">{proj.reportMd}</pre>
          </div>}
        </div>:<div className="benchReportPane">
          {rightTab==='design'?<>
            <div className="benchWsCfg" data-testid="bench-workspace-cfg">
              <div className="row benchWsHead">
                <b>环境落位配置（代码 / 环境 / 数据 / 报告）</b>
                <div className="push"/>
                <Btn size={12} className="mini" look="outline" onClick={syncWsToMemory} title="同步目录与环境到项目 MEMORY.md">同步记忆</Btn>
              </div>
              <div className="benchWsGrid">
                <label><span>代码写在哪里</span><input data-testid="ws-code-dir" placeholder="如 src 或留空用当前根目录" value={ws.codeDir} onChange={e=>setWs({codeDir:e.target.value})}/></label>
                <label><span>环境搭在哪里</span><input data-testid="ws-env-spec" placeholder="如 conda activate torch24" value={ws.envSpec} onChange={e=>setWs({envSpec:e.target.value})}/></label>
                <label><span>数据存在哪里</span><input data-testid="ws-data-dir" placeholder="如 ./data 或 /data/camels" value={ws.dataDir} onChange={e=>setWs({dataDir:e.target.value})}/></label>
                <label><span>报告存在哪里</span><input data-testid="ws-report-dir" placeholder="如 reports" value={ws.reportDir} onChange={e=>setWs({reportDir:e.target.value})}/></label>
              </div>
              <div className="row benchWsActions">
                <Btn data-testid="bench-ai-design" icon={FlaskConical} look="primary" className="mini" onClick={()=>launchAi('design')}>生成实验思路与代码</Btn>
                {connRoot&&<Btn size={12} className="mini" look="outline" onClick={()=>setWs({codeDir:connRoot})}>代码设为当前目录</Btn>}
                <div className="push"/>
                <small>{runner.mode==='ssh'?'目标：远程 SSH':'目标：本机目录'}</small>
              </div>
            </div>

            {aiKit&&<div className="benchKitCard" data-testid="bench-kit-bar">
              <div className="row">
                <Sparkles size={13}/>
                <b>已解析 AI 实验代码包（{aiKit.files.length} 个文件）</b>
                <div className="push"/>
                <Btn size={12} className="mini square" icon={X} title="收起代码包" onClick={()=>setAiKit(null)}/>
              </div>
              {aiKit.idea&&<p className="benchKitIdea">{aiKit.idea}</p>}
              {aiKit.files.length>0&&<div className="benchKitFiles">
                {aiKit.files.map((f,idx)=><div key={idx} className="benchKitRow">
                  <input aria-label={'文件落位路径 '+(idx+1)} value={kitPaths[idx]??f.path} onChange={e=>setKitPaths(m=>({...m,[idx]:e.target.value}))}/>
                  <small>{f.content.split('\n').length} 行</small>
                </div>)}
              </div>}
              <div className="row benchKitBtns">
                {aiKit.files.length>0&&<Btn data-testid="bench-write-kit" size={12} className="mini" look="primary" icon={Save} busy={writingKit} onClick={writeKitToEnv}>一键写入当前环境</Btn>}
                {aiKit.setupCmd&&<Btn size={12} className="mini" look="outline" icon={Terminal} onClick={()=>{setCmd(withEnvCmd(aiKit.setupCmd));setShowTerminal(true);tell('已将环境搭建命令载入终端，可确认后点运行。')}}>载入搭环境命令</Btn>}
                {aiKit.runCmd&&<Btn size={12} className="mini" look="soft" icon={Play} onClick={()=>{setCmd(withEnvCmd(aiKit.runCmd));setShowTerminal(true);tell('已将运行命令载入终端！')}}>载入运行命令</Btn>}
              </div>
            </div>}
          </>:<div className="benchAiBar">
            <div className="row">
              <Btn data-testid="bench-gen-report" icon={FileText} look="soft" className="mini" onClick={()=>launchAi('report')}>生成实验报告</Btn>
              <Btn data-testid="bench-gen-chart" icon={BarChart3} look="soft" className="mini" onClick={()=>launchAi('chart')}>生成图表数据</Btn>
              <div className="push"/>
              {lastAiReply&&<Btn size={12} className="mini" look="outline" icon={Save} onClick={()=>{updateActive({reportMd:lastAiReply});saveReportToEnv(lastAiReply)}}>写入环境报告</Btn>}
              {(proj.reportMd||lastAiReply)&&<Btn size={12} className="mini" icon={Download} onClick={()=>saveDownload(proj.name+'-实验报告.md',lastAiReply||proj.reportMd,'text/markdown')}>导出</Btn>}
            </div>
            {autoReportNotice&&<div className="benchAutoRepBar">
              <Check size={13}/>
              <span>{autoReportNotice.hasChart?'已自动记录报告并生成可视化图表':'已自动记录本次实验报告'}</span>
              <div className="push"/>
              {autoReportNotice.hasChart&&<button type="button" onClick={()=>setRightTab('viz')}>看图表</button>}
              <button type="button" onClick={()=>saveReportToEnv(autoReportNotice.md)}>写入 {ws.reportDir||'reports'}/</button>
              <button type="button" onClick={syncWsToMemory}>记入项目记忆</button>
            </div>}
            <small>自动解析回复中的 JSON / Markdown 表格并实时可视化；支持 ChatGPT / Codex / Gemini 自由切换。</small>
          </div>}
          <div className="benchCoachHost">
            <Coach
              role={rightTab==='design'?'refactor':'report'}
              scope={(rightTab==='design'?'exp-design-':'exp-report-')+proj.id}
              context={aiContext}
              defaultAttach
              preset={preset}
              onReply={handleAiReply}
              lead={rightTab==='design'?'设定上方代码/环境/数据目录后，点「生成实验思路与代码」，AI 将输出可直接一键写入当前本机或远程 SSH 环境的代码与运行命令。':'运行完本机或远程服务器实验后，点上方「生成实验报告」或「生成图表数据」，回复后会自动记录报告并将指标渲染为图表。'}
              suggestions={rightTab==='design'
                ?['结合项目记忆设计一轮消融实验并生成可直接写入环境的 Python 脚本','帮我写一个带计时与 CSV 指标记录的统一评测脚本','帮我设计环境依赖与数据预处理流水线']
                :['生成结构化实验报告并自动输出可对比表格与图表','把本次日志中的指标提取为可视化图表','帮我检查刚才报错的原因并给出修复命令']}
            />
          </div>
        </div>}
      </aside>}
    </div>

    {srvModal&&<ServerManagerModal
      servers={servers}
      sshAliases={hostInfo.hosts}
      desktopOps={desktopOps}
      onConnectOps={connectOpsStation}
      onOpsAction={triggerOpsAction}
      onPickOps={async()=>{
        try{
          const r=await api('exp-ops-pick')
          if(!r.cancelled&&r.ops){
            setHostInfo(h=>({...h,desktopOps:r.ops}))
            tell(`已成功集成桌面运维「${r.ops.name}」（共 ${r.ops.stations?.length||0} 台工作站）。`)
          }
        }catch(e){tell(e.message,'warn')}
      }}
      initial={{
        id:runner.serverId,
        name:servers.find(s=>s.id===runner.serverId)?.name||runner.sshHost,
        host:runner.sshHost,
        port:runner.sshPort??'',
        user:runner.sshUser||'',
        authType:sessionPass?'password':servers.find(s=>s.id===runner.serverId)?.authType||'password',
        password:sessionPass,
        remoteRoot:runner.remoteRoot||'~',
        relaxHostKey:runner.relaxHostKey
      }}
      onInstallKey={async payload=>{
        const r=await api('exp-install-key',payload)
        tell(r.message,r.verified?'ok':'warn')
        return r
      }}
      onSave={srv=>{
        const saved=upsertServer(srv)
        tell('已保存服务器配置：'+saved.name)
        return saved
      }}
      onRemove={id=>{
        removeServer(id)
        if(runner.serverId===id)setRunner({serverId:''})
        tell('已移除该服务器配置。')
      }}
      onConnect={(saved,pass)=>{
        setSessionPass(pass||'')
        const nextRunner={
          ...runner,
          mode:'ssh',
          opsStationId:'',
          serverId:saved.id,
          sshHost:saved.host,
          sshUser:saved.user||'',
          sshPort:saved.port??'',
          remoteRoot:saved.remoteRoot||'~',
          relaxHostKey:Boolean(saved.relaxHostKey)
        }
        setRunner(nextRunner)
        setSrvModal(false)
        connectAndLoad(nextRunner,pass||'')
      }}
      onClose={()=>setSrvModal(false)}
    />}
  </div>
}
