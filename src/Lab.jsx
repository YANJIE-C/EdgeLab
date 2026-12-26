import {useCatalog,useNavigation,useJournalState} from './contexts'
import {useEffect,useRef,useState} from 'react'
import Recorder from './Recorder'
import ExperimentBench from './ExperimentBench'
import ProjectAnalysis from './ProjectAnalysis'
import HeteroMastery from './HeteroMastery'
import Scaffold from './features/scaffold/Scaffold'
import {isBuiltinProject,useProjects} from './projectsStore'
import {BarChart3,Code2,ArrowDownToLine,Binary,Compass,Cpu,FileCode2,FlaskConical,Gauge,GitCompareArrows,Info,Layers,LineChart,MemoryStick,NotebookPen,Play,RefreshCw,Server,Sparkles,Terminal} from 'lucide-react'
import {api,Btn,cx,dateLabel,Label,Note,range,saveDownload,Switcher,two} from './shared'

const metrics={cpu:'CPU 墙钟',events:'CUDA 事件',gpu:'GPU 墙钟'}
const datasets={all:'三组等权',alpha:'模拟 A',beta:'模拟 B',gamma:'模拟 C',short:'短序列'}
const fixed=(v,n=2)=>Number(v).toFixed(n)
function Plot({rows,at,choose}){
  const min=Math.min(...rows.flatMap(r=>[r.off,r.on])),max=Math.max(...rows.flatMap(r=>[r.off,r.on]))
  const step=Math.max(.1,(max-min)/4),base=Math.max(0,min-.55*step),peak=max+.45*step
  const x=i=>66+(rows.length===1?0:i/(rows.length-1)*505)
  const y=n=>213-(n-base)/(peak-base)*181
  return <div className="chartArea">
    <svg viewBox="0 0 610 259" aria-label="缓存开启前后的中位时延折线图">
      <defs><linearGradient id="fillLine" x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--accent)" stopOpacity=".16"/><stop offset="1" stopColor="var(--accent)" stopOpacity="0"/></linearGradient></defs>
      {range(6).map(i=>{
        const n=base+(peak-base)*i/5
        return <g key={i}><line x1="65" x2="578" y1={y(n)} y2={y(n)} stroke="var(--surface-active)" strokeDasharray="4 4"/><text textAnchor="end" x="53" y={y(n)+4} fill="var(--text-secondary)">{fixed(n,peak-base<10?2:1)}</text></g>
      })}
      <text x="50" y="14" fill="var(--text-secondary)" textAnchor="end">μs</text>
      {rows.map((r,i)=><text key={i} textAnchor="middle" x={x(i)} y="237" fill={i===at?'var(--success)':'var(--info)'}>{i+1}</text>)}
      <path d={'M'+x(0)+' 213 '+rows.map((r,i)=>'L'+x(i)+' '+y(r.on)).join(' ')+'L'+x(rows.length-1)+' 213Z'} fill="url(#fillLine)"/>
      <line x1={x(at)} x2={x(at)} y1={22} y2={216} stroke="var(--text-secondary)" opacity=".72" strokeDasharray="3 4"/>
      {['off','on'].map((k,j)=>{
        const color=['var(--info)','var(--success)'][j]
        return <g key={k}><path d={rows.map((r,i)=>(i===0?'M':'L')+x(i)+' '+y(r[k])).join(' ')} fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round"/>
          {rows.map((r,i)=><circle key={i} cx={x(i)} cy={y(r[k])} r={i===at?5.8:4.1} stroke={color} strokeWidth="2.2" fill={i===at?color:'var(--surface-elevated)'}/>)}</g>
      })}
      {rows.map((r,i)=><rect key={i} x={x(i)-38} y="14" width="75" height="230" fill="transparent" style={{cursor:'pointer'}} onClick={()=>choose(i)} onMouseEnter={()=>choose(i)}/>)}
    </svg>
    <div className="chartAxis">有效窗口数</div>
  </div>
}
function CacheLab(){
  const {data}=useCatalog()
  const {goSource,goLesson,ask}=useNavigation()
  const [metric,method]=useState('cpu'),[dataset,setData]=useState('all'),[step,choose]=useState(5)
  const {means,groups}=data.data
  const rows=dataset==='all'?means.map(r=>({off:r[metric+'_off_us'],on:r[metric+'_on_us'],drop:r[metric+'_p50_drop_pct'],count:r.condition_windows})):
    groups.filter(r=>r.backend===metric&&r.dataset===dataset&&r.valid_steps!=='all').map(r=>({off:r.p50_off_us,on:r.p50_on_us,drop:r.p50_reduction_pct,count:r.condition_windows}))
  const at=Math.min(step,rows.length-1),r=rows[at]
  const context=['教学样例 '+datasets[dataset]+' · '+metrics[metric]+'计时','有效窗口 '+(at+1)+'，样本窗口 '+r.count,'关缓存 P50 '+r.off+' μs，开缓存 P50 '+r.on+' μs，降幅 '+r.drop+'%。','这些数据由固定公式生成，用于练习比较指标。没有真实硬件测量。'].join('\n')
  const exportCsv=()=>saveDownload('simulated-cache-'+dataset+'-'+metric+'.csv',['data_source,valid_steps,off_us,on_us,p50_drop_pct,condition_windows',...rows.map((row,i)=>['simulated',i+1,row.off,row.on,row.drop,row.count].join(','))].join('\n'),'text/csv')
  return <div className="labGrid">
    <section data-testid="lab-panel" className="labPanel graphPanel">
      <div className="row"><Label>教学样例</Label><span className="dim">SENSORLAB · 投影缓存消融</span><div className="push"/><Btn icon={ArrowDownToLine} title="下载当前数据表" onClick={exportCsv}>CSV</Btn></div>
      <h2>历史越长，缓存越划算吗？</h2>
      <div className="row chartFilters">
        <Switcher items={Object.entries(metrics)} value={metric} onChange={method}/>
        <select aria-label="数据集" value={dataset} onChange={e=>{setData(e.target.value);choose(5)}}>{Object.entries(datasets).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select>
      </div>
      <div className="legend"><span><i/>关闭缓存</span><span><i/>开启缓存</span><div className="push"/>P50 · μs</div>
      <Plot rows={rows} at={at} choose={choose}/>
      <div className="chartStats">
        <div><small>有效窗数</small><b>{at+1}<i> / {rows.length}</i></b></div>
        <div><small>关闭缓存</small><b>{fixed(r.off)}</b></div>
        <div><small>开启缓存</small><b>{fixed(r.on)}</b></div>
        <div><small>{r.drop>=0?'时延下降':'时延上升'}</small><b className={r.drop>=0?'mint':'goldText'}>{fixed(Math.abs(r.drop))}%</b></div>
      </div>
      <div className="visControls labSlider"><span>选择窗口数</span><input type="range" aria-label="有效窗口数" min={1} max={rows.length} value={at+1} onChange={e=>choose(+e.target.value-1)} style={{'--progress':at/(rows.length-1)*100+'%'}}/><span>{r.count.toLocaleString()} 个条件窗</span></div>
    </section>
    <aside data-testid="lab-panel" className="labPanel readLab">
      <h3><Layers size={17}/>从数据回到代码</h3>
      <p>本次有 <b>{at}</b> 个旧窗可以沿用。示例每窗 48 项、共 6 个槽。容量练习另用 3 组门的场景。</p>
      <div className="cacheBank">{range(6).map(i=><div key={i} className={cx(i>=5-at&&'reused',i===5&&'newOne')}><span>{i===5?'当前':i<5-at?'空':'旧'}</span><i/><i/><i/></div>)}</div>
      <div className="byteEstimate"><span>复用量</span><b>{at} × 48 × 4 = {(at*192).toLocaleString()} B</b></div>
      <p>{metric==='cpu'?'CPU 的长历史请求省去了多次输入投影。有效窗只有一个时，省不掉投影，维护缓存反而有成本。':metric==='events'?'这里仅测 CUDA 事件包围的图重放。缓存需要搬移数据和执行同步，少算几次投影未必抵得过新增开销。':'GPU 墙钟还包含宿主提交、等待与系统负载。这里的几毫秒不可直接解释成某个核的执行时间。'}</p>
      <div className="labLinks"><Btn icon={FileCode2} look="outline" onClick={()=>goSource([89,93])}>看缓存源码</Btn><Btn icon={Code2} onClick={()=>goLesson('bank')}>做容量题</Btn></div>
      <Btn icon={Sparkles} className="questionBtn" onClick={()=>ask('讨论这组实验',context,{scope:'experiment-'+metric,suggestions:['这个对照能支持哪一句结论？','怎样排除共享 GPU 的噪声？','怎么把这组实验搬到 Jetson？']})}>带上当前数据请教导师</Btn>
    </aside>
    <div className="labExplain"><Info size={17}/><p>教学样例由固定公式生成。A、B、C 三组以相同权重汇总。短序列只含两个点。计时范围应分别比较，真实设备数据请在「记录实验」中导入。</p></div>
  </div>
}
const compareSets=[
  {label:'整套部署',id:'A',title:'调度与缓存一起改动',legend:['基线','融合与缓存'],values:[['GPU P50','ms',6,2,'典型延迟'],['GPU P95','ms',8,5,'尾延迟'],['进程峰值','MiB',400,320,'进程级显存']],
    note:'这是教学示例数据。三倍是整套方案的耗时比。还要逐一控制调度、缓冲区和缓存才能估算各自的贡献。'},
  {label:'同分配器',id:'B',title:'固定分配器后比较',legend:['基础算子','专用算子'],values:[['GPU P50','ms',0.25,0.125,'典型延迟'],['GPU P95','ms',0.4,0.29,'尾延迟'],['张量峰值','MiB',12,1.5,'活跃张量峰值']],
    note:'这是教学示例数据。张量峰值仅统计同时存活的张量内存，不含分配器预留池与进程上下文。'},
  {label:'GRU 诊断',id:'C',title:'工作区小了，速度会更快吗？',legend:['路径一','路径二'],values:[['GPU P50','ms',4,5,'典型延迟'],['张量峰值','MiB',24,9,'活跃张量峰值']],
    note:'这是教学示例数据。路径一调用前后各 8 MiB，期间一度达到 24 MiB。换路径后活跃张量峰值下降，但 GPU P50 增大。'}
]
const memoryTiers=[
  ['静态参数体积','约 78.13 KiB','只算导出权重字节数（FP32 按 4 B/参数估算），不含激活与运行库。'],
  ['活跃张量峰值','样例 B / C · MiB','推理瞬间同时存活的激活与临时工作区峰值，如 GRU 中间工作区。'],
  ['分配器保留空间','内存池预留','框架向驱动预留但暂未归还系统的缓冲块，常大于活跃张量峰值以便复用。'],
  ['进程级显存','样例 A · MiB','驱动看到的整进程总占用，叠加了 CUDA 上下文、运行库与驱动保留。']
]
function CompareLab(){
  const {data}=useCatalog()
  const {goLesson,ask}=useNavigation()
  const [cur,set]=useState(0),[sort,by]=useState('gpu50')
  const s=compareSets[cur]
  const items=data.data.model.map(row=>({...row,fp32_kib:row.params*4/1024})).sort((a,b)=>a[sort]-b[sort])
  const fields=[['params','参数量'],['fp32_kib','FP32 权重 KiB'],['mflops','MFLOPs'],['cpu50','CPU P50'],['cpu95','CPU P95'],['gpu50','GPU P50'],['gpu95','GPU P95'],['tensor_mib','活跃张量 MiB']]
  return <div className="compareLab">
    <div className="labGrid">
      <section data-testid="lab-panel" className="labPanel">
        <div className="row comparePick"><Switcher value={cur} items={compareSets.map((c,i)=>[i,c.label])} onChange={set}/><div className="push"/><Label>教学样例 {s.id}</Label></div>
        <h2>{s.title}</h2>
        <div className="legend"><span><i/>{s.legend[0]}</span><span><i/>{s.legend[1]}</span></div>
        {s.values.map(([name,unit,a,b,scope])=><div key={name} className="compareBars">
          <div className="row"><b>{name} · {unit}</b><small className="scopeTag">{scope}</small><span className="push"/><code>{fixed(a/b)}×</code><span className={a>=b?'mint':'goldText'}>{a>=b?'↓':'↑'} {fixed(Math.abs(100*(a-b)/a))}%</span></div>
          {[a,b].map((v,i)=><div className="barTrack" key={i}><div><i style={{width:v/Math.max(a,b)*100+'%'}}/></div><code>{v}</code></div>)}
        </div>)}
        <p>{s.note}</p>
      </section>
      <aside data-testid="lab-panel" className="labPanel readLab">
        <h3><MemoryStick size={18}/>四层显存口径与延迟边界</h3>
        <p>20,000 个 FP32 权重仅占 80,000 字节（约 78.13 KiB），但端侧显存读数往往高出几个量级。对照前先分清四层显存口径：</p>
        <div data-testid="memory-tiers" className="memoryTiers">
          {memoryTiers.map(([t,tag,v],i)=><div className="whyLine" key={t}><b>{two(i+1)}</b><div><h4>{t} <small>{tag}</small></h4><p>{v}</p></div></div>)}
        </div>
        <p className="scopeFootnote"><b>延迟口径：</b>Batch=1 时重复启动与同步同样可能主导耗时。比较速度前须先核实设备、窗口、权重、精度、预热、计时边界与负载，再分报 P50 与 P95。</p>
        <div className="labLinks"><Btn look="outline" icon={Binary} onClick={()=>goLesson('weights')}>计算权重</Btn><Btn icon={Sparkles} onClick={()=>ask('辨别指标口径',JSON.stringify(s),{scope:'metric'+s.id})}>请导师追问</Btn></div>
      </aside>
    </div>
    <section data-testid="lab-panel" className="labPanel benchmark">
      <div className="row"><Label>模拟示例数据</Label><h3>教学对照 · 10 个虚构模型</h3></div>
      <p>表头可排序。FP32 权重按每参数 4 字节换算；「活跃张量 MiB」不含分配器保留空间与进程上下文。示例时延单位为 ms（分报 P50 / P95），仅用于口径练习，不能作为真实设备或论文实测。</p>
      <div className="scroll"><table><thead><tr><th>模型</th>{fields.map(([k,t])=><th key={k}><button className={sort===k?'mint':''} onClick={()=>by(k)}>{t} {sort===k?'↓':''}</button></th>)}</tr></thead>
      <tbody>{items.map(row=><tr key={row.method} className={row.method==='样例 A'?'mine':''}><td>{row.method}</td>{fields.map(([k])=><td key={k}>{k==='params'?row[k].toLocaleString():k==='fp32_kib'?fixed(row[k],1):fixed(row[k],4)}</td>)}</tr>)}</tbody></table></div>
    </section>
  </div>
}
function Devices(){
  const {data,lesson}=useCatalog()
  const {settings,changeSettings}=useJournalState()
  const {openModal,goLesson,go}=useNavigation()
  const [results,update]=useState({}),[pending,loading]=useState({})
  async function query(id){
    loading(p=>({...p,[id]:true}))
    try{const info=await api('device',{station:id});update(p=>({...p,[id]:info}))}
    catch(e){update(p=>({...p,[id]:{ok:false,message:e.message,at:Date.now()}}))}
    finally{loading(p=>({...p,[id]:false}))}
  }
  const which=settings.station||data.stations[0].id
  return <>
    <div className="row labDeviceTitle"><h2>实验室显卡</h2><div className="push"/><Btn look="outline" icon={RefreshCw} busy={Object.values(pending).some(Boolean)} onClick={()=>data.stations.forEach(s=>query(s.id))}>刷新全部状态</Btn></div>
    <div className="gpuList">
      {data.stations.map(s=>{
        const info=results[s.id],busy=info?.util>=85||info?.free<1536
        return <section key={s.id} data-testid="lab-panel" className={cx('labPanel',which===s.id&&'picked')}>
          <div className="deviceName"><span><Cpu size={24}/></span><div><h3>{info?.name?.replace(/^NVIDIA (GeForce )?/,'')||s.name}</h3><small>{s.site}</small></div><div className="push"/><Label color={!info?'muted':info.ok&&!busy?'mint':'gold'}>{pending[s.id]?'查询中':!info?'未查询':!info.ok?'不可用':busy?'繁忙':'已连接'}</Label></div>
          <div className="deviceStats">{info?.ok?<>
            <div className="row"><small>当前利用率</small><b>{info.util}%</b><div className="push"/><small>驱动 {info.driver}</small></div>
            <div className="rail"><i style={{width:info.util+'%'}}/></div>
            <div className="row"><small>空闲显存</small><b>{fixed(info.free/1024,1)} / {fixed(info.total/1024,1)} GiB</b><div className="push"/><small>卡号 {info.physical}</small></div>
          </>:<p>{info?.message||'设备为配置示例。接入本机 GPU 桥后才能查询实时状态。'}</p>}</div>
          <div className="row"><Btn busy={pending[s.id]} icon={RefreshCw} onClick={()=>query(s.id)}>查询</Btn>{info?.at&&<small>{dateLabel(info.at)}</small>}<div className="push"/><Btn look={which===s.id?'soft':'outline'} onClick={()=>changeSettings({station:s.id})}>{which===s.id?'已选用':'设为默认'}</Btn></div>
        </section>
      })}
    </div>
    <div data-testid="lab-panel" className="labPanel connectHelp"><h3><Terminal size={18}/>怎样运行自己的 GPU 练习</h3>
      <p>先在实训台完成支持 GPU 的标量函数，本地通过全部测试后点“GPU 验证”。程序在本机调用 NVIDIA NVRTC 编译受限的 C++ 函数，通过可选的本机 GPU 连接配置在目标卡上执行一个小核。第一课会逐个检查 3 × 8 个线程返回的下标。</p>
      <p>只发送受限内核与数值参数。显存不足 1,536 MiB 或即时利用率达到 85% 时跳过运行。任意 C++ 程序保留在本地隔离环境。验证输出不能直接用作性能结果。</p>
      <div className="row"><Btn icon={Play} look="primary" onClick={()=>{if(lesson.gpu)go('learn');else goLesson('thread_index')}}>返回练习</Btn>
        {lesson.gpu&&<Btn icon={Cpu} look="outline" onClick={()=>openModal('gpu')}>验证当前代码</Btn>}</div>
    </div>
  </>
}
export default function Lab(){
  const {labTab:tab,setLabTab:set,labNote,openModal}=useNavigation()
  const {lesson,data}=useCatalog()
  const {projects,active:proj,selectProject}=useProjects()
  const linked=data.lessons.find(x=>x.id===labNote?.id)||lesson
  const note=useRef(null)
  const [topCollapsed,setTopCollapsed]=useState(false)
  const [showRefDemos,setShowRefDemos]=useState(false)
  const isBuiltin=isBuiltinProject(proj)
  const bench=tab==='bench'
  const prevProjId=useRef(proj.id)
  useEffect(()=>{
    if(proj.id!==prevProjId.current){
      prevProjId.current=proj.id
      setShowRefDemos(false)
      if(!isBuiltinProject(proj)&&(tab==='cache'||tab==='compare'))set('analysis')
    }
  },[proj,tab,set])
  useEffect(()=>{
    if(!labNote||!note.current)return
    note.current.open=true
    note.current.scrollIntoView({block:'nearest'})
  },[labNote])

  if(tab==='scaffold')return <Scaffold/>
  const effectiveTab=!isBuiltin&&!showRefDemos&&(tab==='cache'||tab==='compare')?'analysis':tab
  const labTabs=isBuiltin||showRefDemos
    ?[['bench','实验台',Server],['mastery','异构加速营',Gauge],['analysis','项目分析',BarChart3],['cache','缓存推演',LineChart],['compare','性能对照',GitCompareArrows],['devices','GPU 设备',Cpu],['record','记录实验',NotebookPen]]
    :[['bench','实验台',Server],['mastery','异构加速营',Gauge],['analysis','实验分析与对比',BarChart3],['devices','GPU 设备',Cpu],['record','记录实验',NotebookPen]]

  return <div data-testid="lab-page" className={cx('labPage pageScroll scroll',bench&&'benchFullPage')}>
    <div data-testid="page-wrap" className={cx('pageWrap',bench&&'benchFullWrap')}>
      {!(bench&&topCollapsed)&&<header data-testid="page-title" className={cx('pageTitle',bench&&'benchCompactHeader')}>
        <div>
          {!bench&&<span className="kicker"><FlaskConical size={15}/>{effectiveTab==='mastery'?'HETEROGENEOUS EDGE-CLOUD MASTERY':isBuiltin?'EDGELAB / WORKBENCH & PERFORMANCE':`${proj.field||'RESEARCH LAB'} / ${proj.name||'PROJECT'}`}</span>}
          <div className="row labTitleRow">
            <h1>{bench?`${proj.name||'多项目'} · 实验台`:effectiveTab==='mastery'?'异构边端推理高手训练营':(isBuiltin?'多项目实验台与性能分析':`${proj.name||'项目'} · 实验分析与记录`)}</h1>
            {projects.length>1&&<select data-testid="lab-project-select" className="labProjSelect" aria-label="切换实验室当前项目" value={proj.id} onChange={e=>selectProject(e.target.value)}>
              {projects.map(p=><option key={p.id} value={p.id}>{p.name||'未命名项目'}</option>)}
            </select>}
          </div>
        </div>
        <div data-testid="page-tabs" className="pageTabs">{labTabs.map(([id,t,I])=><button key={id} className={cx(effectiveTab===id&&'active')} onClick={()=>set(id)}><I size={16}/>{t}</button>)}</div>
      </header>}
      {!bench&&effectiveTab!=='analysis'&&effectiveTab!=='mastery'&&<div className="labBenchBanner">
        <Server size={16}/>
        <span><b>多项目实验台：</b>全屏类 VS Code 工作台，支持本机/远程 SSH、在线编辑、实时终端、选择实验记录与 AI 重构设计。</span>
        <div className="push"/>
        <Btn size={12} className="mini" icon={BarChart3} look="outline" onClick={()=>set('analysis')}>项目实验分析</Btn>
        <Btn size={12} className="mini" icon={Compass} look="outline" onClick={()=>openModal('blueprint')}>新建方向 / 计划</Btn>
        <Btn size={12} className="mini" icon={Server} look="primary" onClick={()=>set('bench')}>进入实验台</Btn>
      </div>}
      {!bench&&effectiveTab!=='mastery'&&isBuiltin&&<details className="labNote" data-testid="lab-note" key={linked.id} ref={note}>
        <summary>实验笔记 · {linked.title}</summary>
        <Note label="实验笔记" id={'lab:'+linked.id} meta={{title:linked.title}} placeholder="写下实验条件、观察和仍待验证的猜测。本课笔记会同步关联。"/>
      </details>}
      {bench?<ExperimentBench topCollapsed={topCollapsed} onToggleTop={()=>setTopCollapsed(v=>!v)}/>
        :effectiveTab==='mastery'?<HeteroMastery startScaffold={labNote?.id} onGoBench={()=>set('bench')}/>
        :effectiveTab==='analysis'?<ProjectAnalysis onGoBench={()=>set('bench')} onOpenRef={!isBuiltin?()=>{setShowRefDemos(true);set('cache')}:null}/>
        :effectiveTab==='cache'?<CacheLab/>
        :effectiveTab==='compare'?<CompareLab/>
        :effectiveTab==='devices'?<Devices/>
        :<Recorder onGoAnalysis={()=>set('analysis')}/>}
    </div>
  </div>
}
