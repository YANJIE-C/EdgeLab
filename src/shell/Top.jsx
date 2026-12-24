import {useEffect,useRef,useState} from 'react'
import {useCatalog,useJournalState,useNavigation} from '../contexts'
import {BarChart3,CalendarCheck2,Compass,Search,CheckCheck,CircleAlert,HardDrive,Keyboard,Plus,LoaderCircle,Save,Settings,Sun,Moon,PanelLeft,ChevronRight,ChevronLeft,Sparkles} from 'lucide-react'
import {WorkbenchIcon,KernelIcon,LabIcon,PapersIcon,InterviewIcon,FilesIcon} from './Icons'
import {Btn,cx,Mark,two} from '../shared'
import {trackId} from '../tracks'
import TypographyPopover from '../TypographyPopover'
import {useTypography} from '../typography'

// Preserve the original Alt+1…6 order, including Interview on 5 and Files on 6.
export const views=[['learn','实训台',WorkbenchIcon],['source','源码精读',KernelIcon],['lab','实验室',LabIcon],['papers','论文库',PapersIcon],['interview','面试训练',InterviewIcon],['files','代码库',FilesIcon]]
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
  const {view,toggleCourses}=useNavigation()
  const {data,lesson:l}=useCatalog()
  if(view!=='learn')return <div data-testid="lesson-location" className="contextPath"><strong>Edge<span>Lab</span></strong><ChevronRight size={13}/><b>{views.find(v=>v[0]===view)[1]}</b></div>
  return <div data-testid="lesson-location" className="contextPath learnPath">
    <Btn className="railToggle" icon={PanelLeft} title="切换课程目录 (Ctrl+B)" onClick={toggleCourses}/>
    <RoutePicker/>
    {l.id!=='playground'&&<span className="pathUnit">第 {two((l.stage??l.unit)+1)} 章 · {data.units[l.unit]}</span>}
    <b className="pathLesson" title={l.title}>{l.title}{review?' · 默写':''}</b>
    <Stepper/>
  </div>
}

export default function Top({syncState,conflict,flushCode,review}){
  const {view,go,modal,openModal,tell,fileSync,fileState,theme,switchTheme,assist,toggleAssist}=useNavigation()
  const {journal}=useJournalState()
  const {rec,data}=useCatalog()
  const {isCustom}=useTypography()
  const [typoOpen,setTypoOpen]=useState(false)
  const typoBtn=useRef(null)
  useEffect(()=>{if(modal)setTypoOpen(false)},[modal])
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
      <button className="homeMark" onClick={()=>go('learn')} title="EdgeLab · 回到实训台" aria-label="EdgeLab 主页"><Mark size={26}/></button>
      <nav data-testid="workspace-nav" aria-label="工作区">{views.map(([k,label,I],i)=><button key={k} aria-label={label} aria-keyshortcuts={'Alt+'+(i+1)} data-key={'Alt+'+(i+1)}
        className={cx(k===view&&'active')} onClick={()=>go(k)} aria-current={k===view?'page':undefined}>
        <I size={19}/><span>{label}</span></button>)}</nav>
      <div className="activityTools">
        <button data-testid="open-blueprint" aria-label="研究方向与构建计划" title="研究方向与构建计划 · 接入 Codex / Gemini" onClick={()=>openModal('blueprint')}><Compass size={18}/></button>
        <button className="growthTool" aria-label="学习进度" title="复习与错题" onClick={()=>openModal('growth')}><BarChart3 size={18}/>{due>0&&<i/>}</button>
        <button ref={typoBtn} data-testid="typography-toggle" className={cx('typoTool',typoOpen&&'active')} aria-label="全局字体与粗细" aria-expanded={typoOpen} title="全局字体、字号与粗细" onClick={()=>setTypoOpen(v=>!v)}>Aa{isCustom&&<i/>}</button>
        <Btn icon={theme==='light'?Moon:Sun} title={theme==='light'?'切换深色模式':'切换浅色模式'} onClick={switchTheme} size={18}/>
        <Btn icon={Keyboard} title="快捷键与使用说明" size={18} onClick={()=>openModal('help')}/>
        <Btn data-testid="desktop-settings" icon={Settings} title="个性化设置" size={18} onClick={()=>openModal('settings')}/>
      </div>
    </div>
    <TypographyPopover open={typoOpen} onClose={()=>setTypoOpen(false)} anchorRef={typoBtn}/>
    <ContextPath review={review}/>
    <Btn icon={Search} size={15} data-testid="search-open" className="quickFind" aria-label="打开全局搜索" title="搜索课程、语法、源码、文件、论文和笔记 (Ctrl+K)" onClick={()=>openModal('search')}>
      <span>{data.system.teamPreview?'协作预览 · 搜索学习内容…':'搜索课程、语法、源码、论文…'}</span><kbd>Ctrl K</kbd>
    </Btn>
    <div data-testid="header-actions" className="topRight">
      <Btn icon={CalendarCheck2} data-testid="today" className="todayBtn" title="今日训练" aria-label="今日训练" onClick={()=>openModal('today')}><span>今日训练</span></Btn>
      <Btn icon={Plus} data-testid="add-lesson" className="addLesson" title="给自己加一课" aria-label="加课" onClick={()=>openModal('workshop')}><span>加课</span></Btn>
      <button className={cx('save',state)} onClick={sync} aria-label={label} title={label+' · 点击保存或重试'}><Icon className={state==='saving'?'spin':''} size={15}/><span>{label}</span></button>
      {view==='learn'&&<Btn icon={Sparkles} size={15} className="toggleAssist" title="导师、语法与源码对照 (Ctrl+I)" aria-label="导师与语法速查" aria-description="同时提供 SENSORLAB 源码对照" aria-expanded={!!assist} onClick={toggleAssist}><span>导师 / 语法</span></Btn>}
      <Btn data-testid="mobile-settings" icon={Settings} className="mobileSettings" title="个性化设置" size={18} onClick={()=>openModal('settings')}/>
    </div>
  </header>
}
