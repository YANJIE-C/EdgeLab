import {useEffect,useRef,useState} from 'react'
import {useCatalog,useJournalState,useNavigation} from '../contexts'
import {BarChart3,BookOpen,CalendarCheck2,Columns2,Compass,CopyPlus,ExternalLink,Gauge,Search,Server,CheckCheck,CircleAlert,HardDrive,Plus,LoaderCircle,Save,Settings,Sun,Moon,PanelLeft,ChevronRight,ChevronLeft,Sparkles,X} from 'lucide-react'
import {WorkbenchIcon,KernelIcon,LabIcon,PapersIcon,InterviewIcon,FilesIcon} from './Icons'
import {Btn,cx,Mark,two} from '../shared'
import {trackId} from '../tracks'
import TypographyPopover from '../TypographyPopover'
import {useTypography} from '../typography'
import {isBuiltinProject,useProjects} from '../projectsStore'

// Preserve the original Alt+1…6 order, including Interview on 5 and Files on 6.
export const views=[['learn','实训台',WorkbenchIcon],['source','源码精读',KernelIcon],['lab','实验室',LabIcon],['papers','论文库',PapersIcon],['interview','面试训练',InterviewIcon],['files','代码库',FilesIcon]]
const WINDOW_TARGETS=[
  {id:'papers',hash:'#papers',label:'论文库',desc:'读论文、划词即译与笔记',Icon:PapersIcon},
  {id:'bench',hash:'#lab/bench',label:'多项目实验台',desc:'本机 / 远程工作站复现实验',Icon:Server},
  {id:'learn',hash:'#learn',label:'实训台',desc:'课程练习、编译运行与导师',Icon:WorkbenchIcon},
  {id:'source',hash:'#source',label:'源码精读',desc:'核心算子源码逐行对照',Icon:KernelIcon},
  {id:'files',hash:'#files',label:'代码库',desc:'个人脚本与复现文件管理',Icon:FilesIcon},
  {id:'interview',hash:'#interview',label:'面试训练',desc:'技术追问与工程表达训练',Icon:InterviewIcon},
  {id:'mastery',hash:'#lab/mastery',label:'异构加速营',desc:'Roofline 破案、真卡打榜与云边切分',Icon:Gauge},
  {id:'lab',hash:'#lab/cache',label:'性能实验室',desc:'缓存推演、性能对照与记录',Icon:LabIcon}
]

function MultiWindowPopover({open,onClose,anchorRef,currentView,currentLabTab,tell}){
  const ref=useRef(null)
  const [winMode,setWinMode]=useState(()=>{
    try{return localStorage.getItem('edgelab.winMode')==='tab'?'tab':'popup'}catch{return 'popup'}
  })
  const changeMode=m=>{
    setWinMode(m)
    try{localStorage.setItem('edgelab.winMode',m)}catch{/* ignore */}
  }
  useEffect(()=>{
    if(!open)return
    const onDown=e=>{
      if(ref.current?.contains(e.target)||anchorRef?.current?.contains(e.target))return
      onClose()
    }
    const onKey=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();anchorRef?.current?.focus()}
    }
    window.addEventListener('pointerdown',onDown,true)
    window.addEventListener('keydown',onKey,true)
    return()=>{
      window.removeEventListener('pointerdown',onDown,true)
      window.removeEventListener('keydown',onKey,true)
    }
  },[open,onClose,anchorRef])

  if(!open)return null

  const launch=(hash,label)=>{
    const base=location.origin+location.pathname+location.search
    const url=base+hash
    const winName='edgelab_'+hash.replace(/[^a-z0-9]/gi,'_')+'_'+Date.now()
    const w=winMode==='popup'
      ?window.open(url,winName,'popup=yes,width=1360,height=860,resizable=yes,scrollbars=yes')
      :window.open(url,'_blank')
    if(!w){
      tell('浏览器拦截了独立弹窗，请在地址栏允许本机弹窗，或上方切换为「新标签页」。','warn')
      return
    }
    w.focus?.()
    onClose()
    tell(`已在新${winMode==='popup'?'窗口':'标签页'}打开「${label}」，可直接拖到副屏并行使用。`)
  }

  const currentHash=currentView==='lab'?`#lab/${currentLabTab||'bench'}`:`#${currentView}`
  const currentLabel=currentView==='lab'&&currentLabTab==='bench'?'多项目实验台':(views.find(v=>v[0]===currentView)?.[1]||'当前页面')
  const quickPair=currentView==='papers'
    ?{hash:'#lab/bench',label:'多项目实验台',tip:'一边读论文，一边在副屏跑实验'}
    :{hash:'#papers',label:'论文库',tip:'一边写代码跑实验，一边在副屏读论文'}

  return <div ref={ref} data-testid="multi-window-popover" className="multiWinPopover" role="region" aria-label="多屏与多窗口工作区">
    <div className="typoPopHead">
      <Columns2 size={15}/>
      <b>多屏 / 多窗口并行打开</b>
      <Btn icon={X} size={15} className="square" title="关闭多屏面板 (Esc)" onClick={onClose}/>
    </div>
    <div className="mwBody scroll">
      <p className="mwLead">可同时打开 2 个、3 个或更多 EdgeLab 页面（如主屏读论文、副屏跑实验），进度、字体与主题自动同步。</p>

      <div className="mwModeSeg" role="group" aria-label="打开方式">
        <button type="button" data-testid="mw-mode-popup" className={cx(winMode==='popup'&&'active')} aria-pressed={winMode==='popup'} onClick={()=>changeMode('popup')}>
          独立窗口（适合拖到副屏）
        </button>
        <button type="button" data-testid="mw-mode-tab" className={cx(winMode==='tab'&&'active')} aria-pressed={winMode==='tab'} onClick={()=>changeMode('tab')}>
          浏览器新标签页
        </button>
      </div>

      <div className="mwHeroRow">
        <button type="button" data-testid="mw-quick-pair" className="mwHeroBtn" onClick={()=>launch(quickPair.hash,quickPair.label)}>
          <ExternalLink size={15}/>
          <span>
            <b>副屏打开 · {quickPair.label}</b>
            <small>{quickPair.tip}</small>
          </span>
        </button>
        <button type="button" data-testid="mw-dup-current" className="mwDupBtn" title="再打开一个相同页面（如同时对照两篇论文或两台服务器）" onClick={()=>launch(currentHash,currentLabel)}>
          <CopyPlus size={14}/>
          <span>再开当前页</span>
        </button>
      </div>

      <div className="mwGridLabel">选择任意工作区在新页面打开</div>
      <div className="mwGrid">
        {WINDOW_TARGETS.map(({id,hash,label,desc,Icon})=><button key={id} type="button" data-testid={'mw-open-'+id} className="mwCard" onClick={()=>launch(hash,label)}>
          <Icon size={16}/>
          <span><b>{label}</b><small>{desc}</small></span>
        </button>)}
      </div>
    </div>
  </div>
}
const status={
  saved:[CheckCheck,'已保存'],saving:[LoaderCircle,'保存中'],editing:[Save,'待保存'],error:[CircleAlert,'保存失败'],conflict:[CircleAlert,'版本冲突'],ready:[HardDrive,'本地模式']
}

export function RoutePicker(){
  const {data,track}=useCatalog()
  const {settings}=useJournalState()
  const {goLesson}=useNavigation()
  if(!data.cpp.length)return null
  return <div className="routeSelect" aria-label="学习方向">
    {[[true,'C++ 回炉'],[false,'端侧实战']].map(([cpp,name])=><button key={name} aria-pressed={(track===data.cpp)===cpp}
      onClick={()=>goLesson(trackId(data,settings,cpp))}>{name}</button>)}
  </div>
}

export function Stepper(){
  const {track,lesson}=useCatalog()
  const {goLesson}=useNavigation(),i=track.indexOf(lesson)
  if(i<0)return null
  return <div className="stepper">
    <Btn icon={ChevronLeft} title="上一课" size={15} disabled={!i} onClick={()=>goLesson(track[i-1].id)}/>
    <span>{two(i+1)} / {track.length}</span>
    <Btn icon={ChevronRight} title="下一课" size={15} disabled={i===track.length-1} onClick={()=>goLesson(track[i+1].id)}/>
  </div>
}

function ContextPath({review}){
  const {view,toggleCourses,openModal,training,projectHome}=useNavigation()
  const {data,lesson:l}=useCatalog()
  const {projects,active:proj,selectProject}=useProjects()
  const isBuiltin=isBuiltinProject(proj)
  const compact=view==='learn'&&isBuiltin
  const projPicker=<div className="topProjGroup" data-testid="top-project-picker">
    {projects.length>1?<select className="topProjSelect" aria-label="切换研究项目" value={compact?'':proj.id} title={'切换项目 · '+proj.name}
      onChange={async e=>{
        const id=e.target.value
        if(await training?.handlers.current.beforeLeave?.()!==false)selectProject(id)
      }}>
      {compact&&<option value="" disabled>项目</option>}
      {projects.map(p=><option key={p.id} value={p.id}>{p.name||'未命名项目'}</option>)}
    </select>:<button type="button" className="topProjBadge" title="管理研究项目与方向" onClick={()=>openModal('blueprint')}>
      <Compass size={13}/><span>{proj.name||'当前项目'}</span>
    </button>}
  </div>
  if(view!=='learn')return <div data-testid="lesson-location" className="contextPath"><strong>Edge<span>Lab</span></strong><ChevronRight size={13}/>{(!isBuiltin||projects.length>1)&&<>{projPicker}<ChevronRight size={13}/></>}<b>{views.find(v=>v[0]===view)[1]}</b></div>
  if(projectHome)return <div data-testid="lesson-location" className="contextPath learnPath ownPath">{projPicker}</div>
  return <div data-testid="lesson-location" className="contextPath learnPath">
    <Btn className="railToggle" icon={PanelLeft} title="切换课程目录 (Ctrl+B)" onClick={toggleCourses}/>
    {isBuiltin?<><RoutePicker/>{projects.length>1&&<div className="workbenchProject">{projPicker}</div>}</>:projPicker}
    {isBuiltin&&l.id!=='playground'&&<span className="pathUnit">第 {two((l.stage??l.unit)+1)} 章 · {data.units[l.unit]}</span>}
    {training?.active?<b className="pathLesson" data-testid="training-crumb">{training.day?'第 '+training.day.num+' 天 · '+training.day.title:'项目计划'}</b>
      :<b className="pathLesson" title={l.title}>{l.title}{review?' · 默写':''}</b>}
    {isBuiltin&&<Stepper/>}
  </div>
}

export default function Top({syncState,conflict,flushCode,review}){
  const {view,labTab,go,goLab,modal,openModal,tell,fileSync,fileState,theme,switchTheme,assist,toggleAssist,training,projectHome}=useNavigation()
  const course=view==='learn'&&training?.active
  const {journal}=useJournalState()
  const {rec,data}=useCatalog()
  const {isCustom}=useTypography()
  const [typoOpen,setTypoOpen]=useState(false)
  const [winOpen,setWinOpen]=useState(false)
  const typoBtn=useRef(null)
  const winBtn=useRef(null)
  useEffect(()=>{if(modal){setTypoOpen(false);setWinOpen(false)}},[modal])
  const state=view==='files'&&fileState!=='ready'?fileState:['error','conflict'].includes(syncState)?syncState:journal.status==='saved'?syncState:journal.status
  const [Icon,label]=status[state]
  const sync=async()=>{
    if(view==='files'&&fileSync.current&&!await fileSync.current(true))return
    if(conflict)return openModal('conflict')
    if(journal.problem)return openModal('journal-conflict')
    const ok=await Promise.all([flushCode(),journal.flush()])
    if(ok.every(Boolean))tell('已保存到本机。')
  }
  const due=rec.due.length+rec.undone.length+rec.decisions.length
  return <header className="top" data-testid="studio-header">
    <div className="activity" data-testid="activity-bar">
      <button className="homeMark" data-testid="study-back" onClick={()=>goLab('scaffold')} title="回到当前学习任务" aria-label="EdgeLab 主页"><Mark size={23}/><span>学习</span></button>
      <nav data-testid="workspace-nav" aria-label="工作区">{views.map(([k,label,I],i)=><button key={k} aria-label={label} aria-keyshortcuts={'Alt+'+(i+1)} data-key={'Alt+'+(i+1)}
        className={cx(k===view&&'active')} onClick={()=>go(k)} aria-current={k===view?'page':undefined}>
        <I size={19}/><span>{label}</span></button>)}</nav>
      <div className="activityTools">
        <button ref={winBtn} data-testid="multi-window-toggle" className={cx(winOpen&&'active')} aria-label="多屏与多窗口打开" aria-expanded={winOpen} title="多屏 / 多窗口打开（可同时读论文与复现实验）" onClick={()=>{setTypoOpen(false);setWinOpen(v=>!v)}}><Columns2 size={18}/></button>
        <button data-testid="open-blueprint" aria-label="研究方向与构建计划" title="研究方向与构建计划 · 接入 Codex / Gemini" onClick={()=>openModal('blueprint')}><Compass size={18}/></button>
        <button className="growthTool" aria-label="学习进度" title="复习与错题" onClick={()=>openModal('growth')}><BarChart3 size={18}/>{due>0&&<i/>}</button>
        <button ref={typoBtn} data-testid="typography-toggle" className={cx('typoTool',typoOpen&&'active')} aria-label="全局字体与粗细" aria-expanded={typoOpen} title="全局字体、字号与粗细" onClick={()=>{setWinOpen(false);setTypoOpen(v=>!v)}}>Aa{isCustom&&<i/>}</button>
        <Btn icon={theme==='light'?Moon:Sun} title={theme==='light'?'切换深色模式':'切换浅色模式'} onClick={switchTheme} size={18}/>
        <Btn data-testid="open-guide" icon={BookOpen} title="使用教程（各组件详解）与快捷键 (F1)" aria-label="使用教程与快捷键" size={18} onClick={()=>openModal('help')}/>
        <Btn data-testid="desktop-settings" icon={Settings} title="个性化设置" size={18} onClick={()=>openModal('settings')}/>
      </div>
    </div>
    <TypographyPopover open={typoOpen} onClose={()=>setTypoOpen(false)} anchorRef={typoBtn}/>
    <MultiWindowPopover open={winOpen} onClose={()=>setWinOpen(false)} anchorRef={winBtn} currentView={view} currentLabTab={labTab} tell={tell}/>
    <ContextPath review={review}/>
    <Btn icon={Search} size={15} data-testid="search-open" className="quickFind" aria-label="打开全局搜索" title="搜索课程、语法、源码、文件、论文和笔记 (Ctrl+K)" onClick={()=>openModal('search')}>
      <span>{data.system.teamPreview?'协作预览 · 搜索学习内容…':'搜索课程、语法、源码、论文…'}</span><kbd>Ctrl K</kbd>
    </Btn>
    <div data-testid="header-actions" className="topRight">
      {projectHome?<Btn icon={Compass} data-testid="project-manage" aria-label="管理项目" title="管理项目" onClick={()=>openModal('blueprint')}><span>管理项目</span></Btn>:course?<><Btn icon={CalendarCheck2} data-testid="training-today" aria-label="本日计划" title="本日计划与记录" onClick={()=>training.handlers.current.today?.()}><span>本日计划</span></Btn>
        <Btn icon={Compass} data-testid="training-manage" aria-label="管理项目" title="管理项目与任务" onClick={()=>openModal('blueprint')}><span>管理项目</span></Btn>
        <Btn icon={Sparkles} data-testid="training-mentor" aria-label="请导师追问" title="请导师追问（Ctrl+I）" onClick={()=>training.handlers.current.ask?.()}><span>导师</span></Btn>
      </>:<>
      <Btn icon={CalendarCheck2} data-testid="today" className="todayBtn" title="今日训练" aria-label="今日训练" onClick={()=>openModal('today')}><span>今日训练</span></Btn>
      <Btn icon={Plus} data-testid="add-lesson" className="addLesson" title="给自己加一课" aria-label="加课" onClick={()=>openModal('workshop')}><span>加课</span></Btn>
      <button className={cx('save',state)} onClick={sync} aria-label={label} title={label+' · 点击保存或重试'}><Icon className={state==='saving'?'spin':''} size={15}/><span>{label}</span></button>
      {view==='learn'&&<Btn icon={Sparkles} size={15} className="toggleAssist" title="导师、语法与源码对照 (Ctrl+I)" aria-label="导师与语法速查" aria-description="同时提供 SENSORLAB 源码对照" aria-expanded={!!assist} onClick={toggleAssist}><span>导师 / 语法</span></Btn>}
      </>}
      <Btn data-testid="mobile-settings" icon={Settings} className="mobileSettings" title="个性化设置" size={18} onClick={()=>openModal('settings')}/>
    </div>
  </header>
}
