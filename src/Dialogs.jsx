import {useCatalog,useJournalState,usePracticeState,useNavigation} from './contexts'
import {useEffect,useState} from 'react'
import {AlertTriangle,Check,Compass,Cpu,ExternalLink,History,Keyboard,Monitor,Play,Puzzle,RefreshCw,RotateCcw,Settings,ShieldCheck,Sparkles,Type} from 'lucide-react'
import {api,Btn,Busy,CopyButton,cx,dateLabel,display,Empty,Modal,Toggle} from './shared'
import {CourseRail} from './features/workbench/CourseRail'
import ToolkitGuide from './features/scaffold/ToolkitGuide'
import {StartDialog} from './features/workbench/ProjectStart'
import Coach from './Coach'
import Workshop from './Workshop'
import Hub from './Hub'
import StartCpp from './StartCpp'
import DomainBlueprint from './DomainBlueprint'
import UserGuide from './UserGuide'
import {TypographyControls} from './TypographyPopover'
import AiRolesSettings from './AiRolesSettings'
import VscodeExtensions from './VscodeExtensions'

function GpuCheck({close}){
  const {data,lesson:l,onStats}=useCatalog()
  const {settings,changeSettings}=useJournalState()
  const {work}=usePracticeState()
  const {goLab}=useNavigation()
  const [station,select]=useState(settings.station||data.stations[0].id)
  const [loading,busy]=useState(false),[error,showError]=useState(''),[preview,showPreview]=useState(null),[result,showResult]=useState(null)
  const d=work.doc,ok=d.result?.status==='pass'&&!d.old
  useEffect(()=>{if(ok)api('preview',{id:l.id,review:d.review,rev:d.rev}).then(showPreview).catch(e=>showError(e.message))},[d.rev,ok])
  async function run(){
    busy(true);showResult(null);showError('')
    try{
      const r=await api('gpu',{id:l.id,review:d.review,rev:d.rev,station})
      showResult(r.device);onStats(r);changeSettings({station})
    }catch(e){showError(e.message)}
    finally{busy(false)}
  }
  return <Modal title="GPU 真卡验证" icon={Cpu} onClose={close} lock={loading} foot={<>
    <Btn icon={Monitor} onClick={()=>{close();goLab('devices')}} disabled={loading}>查看设备状态</Btn>
    <div className="push"/>
    {!ok?<Btn onClick={()=>{close();work.run()}} look="primary" icon={Play} disabled={work.running}>先运行本地测试</Btn>:
      <Btn onClick={run} busy={loading} look="primary" icon={Cpu} disabled={!preview||!data.system.nvrtc}>{loading?'等待设备…':result?'再验证一次':'在所选 GPU 运行'}</Btn>}
    </>}>
    <p className="introText">{l.title} · 先在本机编译设备函数，再通过用户自行配置的 GPU 桥接程序，发送小型 CUDA 内核和数值输入。按输出逐项核对，不测网速或时延。</p>
    <div className="stationPicker">{data.stations.map(s=><button key={s.id} className={cx(station===s.id&&'selected')} onClick={()=>{select(s.id);showResult(null)}} disabled={loading}>
      <Cpu size={18}/><span><b>{s.name}</b><small>{s.site}</small></span>{station===s.id&&<Check size={16}/>}</button>)}</div>
    {!ok&&<div className="notice">当前版本还没有通过本地测试。保存、运行并通过后，才能进行真卡验证。</div>}
    {!data.system.nvrtc&&<div className="notice warn">本机缺少 NVRTC 或 PowerShell 7，参见项目使用说明。</div>}
    {preview&&ok&&<details className="generated"><summary>查看将编译的 CUDA 代码 · {preview.blocks} 块 × {preview.width} 线程</summary><pre>{preview.source}</pre></details>}
    {error&&<div className="notice warn">{error}</div>}
    {result&&(result.ok?<div className={cx('gpuReport',result.pass?'survived':'tryAgain')}><b>{result.name} · {result.cases.filter(c=>c.pass).length}/{result.cases.length} 组通过</b><p>设备实际返回</p><div className={cx('deviceOut',l.id==='thread_index'&&'gridOut')}>{result.values.map((v,i)=><code key={i} className={!result.cases[i].pass?'bad':''}>{display(v)}</code>)}</div></div>:<div className="notice warn">{result.message}</div>)}
    <div className="footSmall"><ShieldCheck size={15}/>每次手动提交一个限定规模的核。设备负载过高时跳过，不更改服务器配置。</div>
  </Modal>
}
function HistoryBox({close}){
  const {work}=usePracticeState()
  const {lesson:l}=useCatalog()
  const {tell}=useNavigation(),[list,setList]=useState(null),[i,select]=useState(0)
  useEffect(()=>{api('history',{id:l.id,review:work.doc.review}).then(v=>setList(v.versions)).catch(e=>tell(e.message,'warn'))},[])
  return <Modal title="历史版本" onClose={close} icon={History} foot={<><Btn onClick={close}>取消</Btn><Btn look="primary" disabled={!list?.[i]} onClick={()=>work.replace(list[i].code)}>恢复这一版</Btn></>}>
    {list==null?<Busy/>:!list.length?<Empty title="当前练习还没有历史版本" icon={History}>首次修改、手动替换或隔一段时间再编辑时会保留旧版。每份练习保留最近 40 个版本。</Empty>:<>
      <select value={i} onChange={e=>select(+e.target.value)}>{list.map((item,j)=><option key={j} value={j}>{dateLabel(item.time)} · {item.code.length} 字符</option>)}</select><pre className="historyCode">{list[i].code}</pre>
    </>}
  </Modal>
}
export default function Dialogs(){
  const {data,lesson:l,refresh}=useCatalog()
  const {journal,settings,changeSettings}=useJournalState()
  const {modal,openModal,theme,switchTheme,target,tell,projectHome}=useNavigation()
  const {work}=usePracticeState()
  const [shortcutBusy,setShortcutBusy]=useState(false)
  const makeShortcut=async()=>{
    setShortcutBusy(true)
    try{
      const r=await api('create-shortcut')
      tell('已生成桌面快捷方式：'+(r.path||r.name||'EdgeLab'))
    }catch(e){
      tell(e.message||'未能创建桌面快捷方式','warn')
    }finally{setShortcutBusy(false)}
  }
  const close=()=>openModal(null)
  if(modal.startsWith('project:')&&data.catalog.projects.some(p=>p.id===modal.slice(8)))return <Workshop initialProject={modal.slice(8)} close={close}/>
  switch(modal){
    case 'startup':return <StartDialog close={close}/>
    case 'kit-guide':
    case 'kit-today':return <ToolkitGuide close={close}/>
    case 'journal-conflict':{
      const c=journal.problem
      if(!c)return null
      const note=c.action==='note',mine=note?journal.notes[c.key]||'':journal.input
      const choose=how=>{journal.resolve(how);close()}
      return <Modal title={note?'这条笔记有两份修改':'标准输入有两份修改'} icon={AlertTriangle} onClose={close} foot={<>
        <Btn onClick={()=>choose('remote')}>使用硬盘版</Btn><Btn onClick={()=>choose('local')}>保留当前版本</Btn>
        {note&&<Btn look="primary" disabled={mine.length+c.remote.length>22998} onClick={()=>choose('merge')}>合并两份笔记</Btn>}</>}>
        <p>硬盘上的内容在你编辑期间被另一个窗口修改。尚未覆盖任何一方。</p>
        <h3>当前窗口 <CopyButton text={mine}/></h3><pre className="historyCode">{mine||'（空）'}</pre>
        <h3>硬盘版本 <CopyButton text={c.remote}/></h3><pre className="historyCode">{c.remote||'（空）'}</pre>
        {note&&<p className="footSmall">合并时保留硬盘版本，空一行后追加你的内容。超过 23,000 字请先复制并精简。</p>}
      </Modal>
    }
    case 'search':case 'today':case 'skills':case 'growth':case 'notes':return <Hub key={modal} initial={modal} close={close}/>
    case 'start-cpp':return <StartCpp close={close}/>
    case 'blueprint':return <DomainBlueprint close={close}/>
    case 'workshop':return <Workshop close={close}/>
    case 'workshop-import':return <Workshop initialMode="import" close={close}/>
    case 'courses':return <Modal title="全部课程" width="340px" onClose={close}><CourseRail/></Modal>
    case 'ask':return <Modal title={target.title} onClose={close} icon={Sparkles}><div className="coachModal"><Coach key={target.scope} {...target} scope={target.scope||'general'}/></div></Modal>
    case 'gpu':return <GpuCheck close={close}/>
    case 'history':return <HistoryBox close={close}/>
    case 'reset':return <Modal title="重置练习代码" icon={RotateCcw} onClose={close} foot={<><Btn onClick={close}>取消</Btn><Btn look="primary" onClick={()=>work.replace(work.doc.reviewStarter||l.starter)}>保留旧版并重置</Btn></>}>
      <p>将 {l.file} 还原到起始状态。当前代码会保存到历史版本，已获得的进度和笔记不变。</p></Modal>
    case 'conflict':return <Modal title="两边都修改了这份代码" icon={AlertTriangle} lock onClose={close} foot={<>
      <Btn onClick={()=>work.resolveConflict(true)}>加载硬盘版本</Btn><div className="push"/><Btn look="primary" onClick={()=>work.resolveConflict(false)}>备份硬盘版本并保留此处</Btn>
      </>}><p>你的代码和 VS Code 的文件都发生了变化。选择加载硬盘版本前，可以先复制下方草稿。</p>
      <h3>实训台草稿 <CopyButton text={work.doc.code}/></h3><pre className="historyCode">{work.doc.code}</pre><h3>硬盘版本</h3><pre className="historyCode">{work.conflict?.code}</pre></Modal>
    case 'settings':return <Modal title="个性化设置" onClose={close} icon={Settings} foot={<><Btn icon={RotateCcw} onClick={()=>changeSettings({font:16,wrap:true,reduce:false,fold:false,split:46,bottom:43})}>恢复布局</Btn><div className="push"/><Btn onClick={close} look="primary">完成</Btn></>}>
      <div data-testid="settings-list" className="settingsRows">
        <div><span><b>启动内容</b><small>从空白项目开始、继续已有项目，或打开分步学习</small></span><Btn icon={Compass} data-testid="settings-start" onClick={()=>openModal('startup')}>启动设置</Btn></div>
        <div><span><b>使用教程与快捷键</b><small>各工作区与核心组件分步操作指南（也可按 F1 随时打开）</small></span><Btn icon={Keyboard} onClick={()=>openModal('help')}>打开使用教程</Btn></div>
        <div><span><b>浅色主题</b><small>白天白红 · 夜晚黑蓝，同步切换编辑器、推演图与图标</small></span><Toggle label="浅色主题" value={theme==='light'} onChange={switchTheme}/></div>
        <div className="typoSettingsBlock">
          <div className="typoSettingsHead"><Type size={15}/><b>全局字体、字号与粗细</b><small>应用于全站阅读区、侧栏与代码</small></div>
          <TypographyControls/>
        </div>
        <div className="typoSettingsBlock">
          <AiRolesSettings autoSync={!projectHome}/>
        </div>
        <div><span><b>学习工具</b><small>今日安排、研究方向计划、加练和跨课程笔记</small></span><Btn icon={Compass} onClick={()=>openModal('blueprint')}>方向计划</Btn><Btn onClick={()=>openModal('today')}>今日训练</Btn><Btn onClick={()=>openModal('workshop')}>加课</Btn></div>
        <div><span><b>VS Code 工作区</b><small>{data.system.updatePending?'有待完成的更新。可在已打开的编辑器中选择「文件 → 从文件打开工作区」。':'点击「VS Code」会调用本机 VS Code 与已装插件；首次打开请先信任工作区，保存后自动同步回实训台。'}</small></span><CopyButton look="outline" label="复制路径" text={data.system.workspace}/></div>
        <div><span><b>VS Code 本地插件</b><small>与本机 ~/.vscode/extensions 实时共享，内置推荐工科插件包一键同步</small></span><Btn icon={Puzzle} look="outline" data-testid="open-vscode-ext" onClick={()=>openModal('vscode-ext')}>管理与同步</Btn></div>
        <div><span><b>代码自动换行</b></span><Toggle label="自动换行" value={settings.wrap!==false} onChange={wrap=>changeSettings({wrap})}/></div>
        <div><span><b>减少界面动效</b></span><Toggle label="减少动效" value={settings.reduce} onChange={reduce=>changeSettings({reduce})}/></div>
        <div><span><b>默认显卡</b><small>只在你手动提交时连接</small></span><select value={settings.station||data.stations[0].id} onChange={e=>changeSettings({station:e.target.value})}>{data.stations.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div><span><b>桌面快捷方式</b><small>在桌面生成 EdgeLab 启动图标（Windows .lnk / macOS .command / Linux .desktop），下次双击直开</small></span><Btn icon={ExternalLink} look="outline" busy={shortcutBusy} disabled={data.system.teamPreview} data-testid="create-shortcut-btn" onClick={makeShortcut}>生成桌面快捷方式</Btn></div>
        <div><span><b>EdgeLab {data.release} · 课程 {data.version}</b><small>{data.units.length} 章 · {data.lessons.length} 道题 · 含 {data.catalog.added} 道外部题目</small></span><Btn icon={RefreshCw} look="outline" onClick={refresh}>刷新课程包</Btn></div>
      </div>
      {data.catalog.errors.map(e=><p className="notice warn" key={e}>{e}</p>)}
      <p className="footSmall">进度、代码、笔记和新导师对话存放在本机。旧版浏览器对话仍可查阅。两位导师使用各自的登录与额度，原生会话由对应应用管理。</p>
    </Modal>
    case 'help':return <UserGuide close={close}/>
    case 'vscode-ext':return <VscodeExtensions onClose={close}/>
    default:return null
  }
}
