import {usePlacement} from './usePlacement'
import {usePreference} from './usePreference'
import './styles/tokens.css'
import{Component,memo,useMemo,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AlertTriangle,Check,X} from 'lucide-react'
import {api,Btn,cx,Empty,useLatest} from './shared'
import {LabProviders,useActions} from './contexts'
import Header,{views} from './shell/Top'
import {joinTracks,linkedId,placement,firstLesson,recommendation} from './tracks'
import {usePractice} from './usePractice'
import {useJournal} from './useJournal'
import Workbench from './Workbench'
import {useTraining} from './features/workbench/useTraining'
import {isBuiltinProject,prefersProject,registerTrainingProject,useProjects} from './projectsStore'
import {ProjectStart} from './features/workbench/ProjectStart'
import Dialogs from './Dialogs'
import Source from './Source'
import Lab from './Lab'
import Papers from './Papers'
import Interview from './Interview'
import CodeLibrary from './CodeLibrary'
import './base.css'
import './workbench.css'
import './visual.css'
import './pages.css'
import './adaptive.css'
import './hub.css'
import './library.css'
import './files.css'
import './cpp.css'
import './styles/shell.css'
import './styles/studio.css'
import './styles/trace.css'
import './styles/growth.css'
import './styles/engineering.css'
import './styles/mentor.css'
import './styles/responsive.css'
import './styles/blueprint.css'
import './styles/bench.css'
import './styles/typography.css'
import './styles/guide.css'
import './styles/mastery.css'
import './styles/xray.css'
import {applyTypography,loadTypography} from './typography'

const Top=memo(Header)
const LAB_TABS=new Set(['bench','scaffold','mastery','analysis','cache','compare','devices','record'])
function parseHashRoute(){
  const raw=decodeURIComponent((location.hash||'').replace(/^#\/?/,''))
  if(!raw&&prefersProject())return {view:'learn',labTab:'cache'}
  if(!raw||raw==='study'||raw.startsWith('study/'))return {view:'lab',labTab:'scaffold'}
  const [head,sub]=raw.split('/')
  if(head==='lab')return {view:'lab',labTab:LAB_TABS.has(sub)?sub:'bench'}
  if(views.some(v=>v[0]===head))return {view:head,labTab:'cache'}
  return {view:'learn',labTab:'cache'}
}
class Boundary extends Component{
  state={err:null}
  static getDerivedStateFromError(err){return {err}}
  componentDidCatch(err){console.error(err)}
  render(){return this.state.err?<Empty title="这部分暂时无法显示" action={<Btn look="outline" onClick={()=>this.setState({err:null})}>重新加载</Btn>}>{this.state.err.message}</Empty>:this.props.children}
}
// A hidden page receives the transition out, then the latest context on its
// return. Storing its own provider also keeps Monaco, PDF and drafts mounted.
const Workspace=memo(function Workspace({scopes,id,Page}){
  const content=useMemo(()=><Boundary><Page/></Boundary>,[Page])
  return <div className="view" data-workspace={id} hidden={id!==scopes.navigation.view}>
    <LabProviders scopes={scopes}>{content}</LabProviders>
  </div>
},(a,b)=>a.id!==a.scopes.navigation.view&&b.id!==b.scopes.navigation.view&&
  a.scopes.catalog.data===b.scopes.catalog.data&&a.scopes.journal.settings===b.scopes.journal.settings)

function Application({initial}){
  const [initRoute]=useState(parseHashRoute)
  const training=useTraining(initial.spaceId,linkedId(initial))
  const {active:project,startMode}=useProjects()
  const [reference,study]=useState(()=>linkedId(initial)?project.id:null)
  const personal=!training&&!isBuiltinProject(project)&&(project.projectHome||startMode==='project')
  const projectHome=personal&&reference!==project.id?project:null
  useEffect(()=>{if(reference&&reference!==project.id)study(null)},[project.id,reference])
  const [data,setData]=useState(initial),[stats,onStats]=useState({progress:initial.progress,log:initial.log})
  const [saved,setSaved]=useState(initial.saved)
  const [view,setView]=useState(initRoute.view),[modal,openModal]=useState(null)
  const [material,setMaterial]=useState('')
  const [fileRequest,setFileRequest]=useState(null),[fileState,setFileState]=useState('ready'),fileSync=useRef(null)
  const goFile=request=>{setFileRequest({...request});go('files')}
  const [interviewRequest,startInterview]=useState(null),[paperRequest,readPaper]=useState(null),[labTab,setLabTab]=useState(initRoute.labTab)
  const focused=view==='lab'&&labTab==='scaffold'
  const lastFocus=useRef(focused)
  useLayoutEffect(()=>{
    if(focused===lastFocus.current)return
    lastFocus.current=focused
    const url=parseHashRoute()
    const pointsToStudy=url.view==='lab'&&url.labTab==='scaffold'
    if(focused!==pointsToStudy)history.pushState(null,'',focused?'#study':view==='lab'?'#lab/'+labTab:'#'+view)
  },[focused,view,labTab])
  const [sourceRange,showRange]=useState([121,128]),[target,openTarget]=useState(null)
  const [toast,notify]=useState(null),toastTime=useRef(null)
  const tell=(text,kind='ok')=>{
    clearTimeout(toastTime.current);notify({text,kind})
    toastTime.current=setTimeout(()=>notify(null),kind==='warn'?6200:2600)
  }
  const journal=useJournal(initial,tell)
  const placementQuiz=usePlacement(initial.placement,initial.spaceId)
  const {settings,changeSettings,notes,saveNote,pages,rememberPage}=journal
  const [theme,saveTheme]=usePreference(journal,'theme','dark','theme')
  const switchTheme=()=>saveTheme(theme==='light'?'dark':'light')
  const [isOpen,rememberDrawer]=usePreference(journal,'drawerOpen',false)
  const [assist,setPanel]=useState(()=>isOpen?{tab:'coach',query:''}:null)
  const {setAssist}=useActions({setAssist:panel=>{
    setPanel(panel)
    if(!!panel!==isOpen)rememberDrawer(!!panel)
  }})
  const showAssist=(tab='coach',query='')=>setAssist({tab,query})
  const toggleAssist=()=>assist?setAssist(null):showAssist()
  useLayoutEffect(()=>{
    document.documentElement.dataset.theme=theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='light'?'#ffffff':'#06080c')
  },[theme])
  useLayoutEffect(()=>{applyTypography(loadTypography())},[])
  const pin=async key=>{
    try{setSaved((await api('pin',{key,value:!saved.includes(key)})).saved)}catch(e){tell(e.message,'warn')}
  }
  const [first]=useState(()=>firstLesson(data,settings))
  const remember=id=>{
    const patch=placement(data,journal.settings,id)
    if(patch)changeSettings(patch)
  }
  const work=usePractice({onStats,tell,openModal,remember,first,journal,spaceId:initial.spaceId,defer:focused||Boolean(training?.active||projectHome)})
  const lesson=data.lessons.find(v=>v.id===(work.doc?.id||first))||data.free
  const track=(lesson.cpp||(lesson===data.free&&settings.route==='cpp'))?data.cpp:data.edge
  const toggleCourses=()=>{
    if(projectHome)return openModal('blueprint')
    if(work.expanded||innerWidth<1400||(assist&&innerWidth<1640))openModal('courses')
    else changeSettings({fold:!settings.fold})
  }
  const rec=useMemo(()=>recommendation(data,track,lesson,stats.progress),[data,track,lesson,stats.progress])
  const go=(k,lessonTarget=false)=>{
    if(!views.some(v=>v[0]===k))return
    if(k==='learn'&&!lessonTarget&&personal){
      study(null)
      if(location.hash.startsWith('#learn/'))history.replaceState(null,'','#learn')
    }
    if(k==='learn'&&!registerTrainingProject())tell('项目列表暂时无法更新。原有记录已保留，请检查浏览器存储。','warn')
    if(k!==view)work.flush()
    if(focused&&k!=='lab'){
      // Do not start an invisible experiment bench when exiting the guided lesson.
      visited.current.delete('lab')
      setLabTab('bench')
    }
    if(view==='files'&&k!==view)fileSync.current?.()
    if(k!=='learn')work.setExpanded(false)
    setView(k)
  }
  const [focusLesson,focusPart]=useState(null)
  const goLesson=async(id,review=false,part=null)=>{
    if(work.running){tell('正在运行代码，请等待这次提交完成。');return}
    if(modal!=='conflict')openModal(null)
    if(review)focusPart(null)
    if((id!==lesson.id||review)&&!await work.load(id,review?'review':'lesson'))return
    if(training)training.regular(true)
    if(part)work.setExpanded(false)
    if(id!==lesson.id||part||review)setAssist(null)
    focusPart(part?{id,part}:null)
    if(id===lesson.id&&!review)remember(id)
    if(location.hash.startsWith('#learn/')&&linkedId(data)!==id)history.replaceState(null,'','#learn/'+id)
    if(personal)study(project.id)
    go('learn',true)
    return true
  }
  const addFrom=text=>{setMaterial(text||'');openModal('workshop')}
  const goInterview=(id,review=false)=>{startInterview({id,review});go('interview')}
  const goSource=(range,notes=false)=>{showRange([range[0],range[1],notes===true?'notes':'guide']);go('source')}
  const goPaper=(item,pdf,start)=>{readPaper({item,pdf,start});go('papers')}
  const [labNote,setLabNote]=useState(null)
  const goLab=(tab,id=null)=>{setLabNote(id?{id}:null);setLabTab(tab);go('lab')}
  const ask=(title,context,props={})=>{openTarget({title,context,...props});openModal('ask')}
  const refresh=async(silent=false)=>{
    const next=joinTracks(await api('refresh'))
    if(![...next.lessons,next.free].some(l=>l.id===lesson.id)){
      if(!await work.load(next.lessons[0].id))return
    }
    setData(d=>({...d,...next}))
    if(silent!==true)tell(next.catalog.errors.length?'有课程包需要修正':'课程已刷新，共 '+next.lessons.length+' 题',next.catalog.errors.length?'warn':'ok')
  }
  const actions=useActions({go,goSource,goLab,goPaper,goInterview,goFile,goLesson,ask,
    addFrom,tell,switchTheme,showAssist,toggleCourses,toggleAssist})
  const {refresh:reloadCatalog,pin:pinPaper,flush:flushCode}=useActions({refresh,pin,flush:work.flush})
  const catalog=useMemo(()=>({data,track,stats,onStats,lesson,rec,placement:placementQuiz,refresh:reloadCatalog}),
    [data,track,stats,onStats,lesson,rec,placementQuiz,reloadCatalog])
  const journalState=useMemo(()=>({journal,notes,saveNote,pages,rememberPage,saved,pin:pinPaper,settings,changeSettings}),
    [settings,notes,pages,saved,pinPaper,journal.input,journal.meta,journal.tags,journal.status,journal.problem])
  const navigation=useMemo(()=>({...actions,training,projectHome,theme,assist,setAssist,focusLesson,fileRequest,setFileState,fileState,fileSync,
    labTab,setLabTab,labNote,paperRequest,interviewRequest,sourceRange,showRange,view,modal,openModal,material,setMaterial,target}),
    [actions,training,projectHome,theme,assist,focusLesson,fileRequest,fileState,labTab,labNote,paperRequest,interviewRequest,sourceRange,view,modal,material,target])
  const scopes={catalog,journal:journalState,navigation,practice:{work}}
  const live=useLatest({data,view,training,projectHome,modal,assist,work,openModal,...actions})
  useEffect(()=>{
    const key=e=>{
      const {modal,work,view,openModal}=live.current
      if(e.isComposing)return
      if(view==='learn'&&modal==='courses'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='b'){
        e.preventDefault();openModal(null);return
      }
      if(modal||document.querySelector('.view:not([hidden]) [role="dialog"]'))return
      if(view==='learn'&&e.key==='Escape'){
        if(document.querySelector('.workbench .popupMenu'))return
        if(work.expanded){work.setExpanded(false);return}
        if(live.current.assist){setAssist(null);return}
      }
      if(view==='learn'&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&/^[bi]$/i.test(e.key)){
        e.preventDefault();e.stopPropagation()
        if(!e.repeat){
          if(e.key.toLowerCase()==='b')live.current.toggleCourses()
          else if(live.current.projectHome)openModal('blueprint')
          else if(live.current.training?.active)live.current.training.handlers.current.ask?.()
          else live.current.toggleAssist()
        }
        return
      }
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopPropagation();openModal('search');return}
      if(e.key==='F1'){e.preventDefault();openModal('help')}
      if(e.altKey&&/^[1-6]$/.test(e.key)){e.preventDefault();live.current.go(views[+e.key-1][0])}
      if(view==='learn'&&!live.current.projectHome&&!live.current.training?.active&&!e.target.closest('textarea,input,.monaco-editor,select,.mentor,.inlineSandbox')){
        if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();work.run()}
        if(e.ctrlKey&&e.key.toLowerCase()==='s'){e.preventDefault();work.flush(true)}
      }
    }
    const linked=()=>{
      const id=linkedId(live.current.data)
      if(id){live.current.goLesson(id);return}
      if(location.hash==='#learn/edge30'){
        registerTrainingProject(true)
        live.current.training?.regular(false)
      }
      if(location.hash==='#start'){live.current.openModal('startup');return}
      if(!location.hash||location.hash==='#'){
        if(prefersProject())live.current.go('learn')
        else live.current.goLab('scaffold')
        return
      }
      if(location.hash){
        const route=parseHashRoute()
        if(route.view==='lab')live.current.goLab(route.labTab)
        else live.current.go(route.view)
      }
    }
    window.addEventListener('hashchange',linked)
    window.addEventListener('keydown',key,true)
    return()=>{window.removeEventListener('keydown',key,true);window.removeEventListener('hashchange',linked)}
  },[])
  useEffect(()=>{
    const titleText=view==='learn'?(training?.active?training.project.name:projectHome?.name||lesson.title):view==='lab'&&labTab==='bench'?'多项目实验台':view==='lab'&&labTab==='scaffold'?'分步学习':view==='lab'&&labTab==='mastery'?'异构加速营':views.find(v=>v[0]===view)[1]
    document.title=titleText+' · EdgeLab'+(data.system.teamPreview?' · 协作预览':'')
  },[view,labTab,lesson,data.system.teamPreview,training,projectHome])
  const visited=useRef(new Set([initRoute.view]))
  visited.current.add(view)
  return <LabProviders scopes={scopes}>
    <div data-testid="studio" className={cx('app studio',focused&&'isStudy',settings.reduce&&'reduced')}>
      {!focused&&<Top syncState={work.status} conflict={!!work.conflict} flushCode={flushCode} review={!!work.doc?.review}/>}
      {journal.problem&&modal!=='journal-conflict'&&<button className="journalWarning" onClick={()=>openModal('journal-conflict')}>检测到另一份修改 · 核对版本</button>}
      <main>
        {views.map(([id],i)=>{
          if(!visited.current.has(id))return null
          const Page=[Workbench,Source,Lab,Papers,Interview,CodeLibrary][i]
          return <Workspace key={id} scopes={scopes} id={id} Page={Page}/>
        })}
      </main>
      {modal&&<Boundary><Dialogs key={modal}/></Boundary>}
      {toast&&<div className={cx('toast',toast.kind)} role="status" onClick={()=>notify(null)}>{toast.kind==='warn'?<AlertTriangle size={17}/>:<Check size={17}/>}<span>{toast.text}</span><X size={13}/></div>}
    </div>
  </LabProviders>
}
const root=createRoot(document.getElementById('root'))
async function start(){
  applyTypography(loadTypography())
  try{
    if(location.hash==='#start'){
      const enter=mode=>{
        history.replaceState(null,'',mode==='study'?'#study':'#learn')
        start()
      }
      root.render(<Boundary><ProjectStart enter={enter}/></Boundary>)
      return
    }
    const d=joinTracks(await api('init'))
    if(parseHashRoute().view==='learn')registerTrainingProject(location.hash==='#learn/edge30')
    root.render(<Boundary><Application initial={d}/></Boundary>)}
  catch(e){root.render(<Empty title="暂时无法连接实训台" action={<Btn look="primary" onClick={()=>location.reload()}>重新连接</Btn>}>{e.message}</Empty>)}
}
start()
