import {useNavigation,usePracticeState,useCatalog,useJournalState} from './contexts'
import {memo,useEffect,useRef,useState} from 'react'
import {PanelLeftOpen} from 'lucide-react'
import {Btn,Busy,clamp,cx,Drag,Switcher} from './shared'
import {useActions} from './contexts'
import {CourseRail as CourseTree} from './features/workbench/CourseRail'
import LessonPane from './features/workbench/Learning'
import CodePane from './features/workbench/CodePane'
import AssistantDock from './features/workbench/AssistantDock'
import TrainingDesk from './features/workbench/TrainingDesk'
import ProjectHome from './features/workbench/ProjectHome'

const Learning=memo(LessonPane),CourseRail=memo(CourseTree)
export default function Workbench(){
  const {view,openModal,focusLesson,assist,training,projectHome}=useNavigation()
  const {work}=usePracticeState()
  const {lesson:l}=useCatalog()
  const {settings,changeSettings}=useJournalState()
  const host=useRef(null),[jump,to]=useState(null),[mobileTab,tab]=useState('theory')
  useEffect(()=>{to(null);tab('theory')},[l.id])
  useEffect(()=>{if(focusLesson?.part)tab('theory')},[focusLesson])
  useEffect(()=>{if(['notes','examples'].includes(work.tab)||work.running)tab('code')},[l.id,work.tab,work.running])
  useEffect(()=>{if(assist)tab('code')},[assist])
  const tools=useActions({
    editCode:()=>editCode(),
    openExamples:()=>{work.setTab('examples');tab('code')},
    original:()=>work.load(l.id,'original')
  })
  if(projectHome)return <ProjectHome key={projectHome.id}/>
  if(training?.active)return <TrainingDesk training={training}/>
  if(!work.doc)return <Busy>正在读取本地练习…</Busy>
  const key=l.id+work.doc.review
  const todo=work.doc.code.split('\n').findIndex(row=>row.includes('TODO'))
  function editCode(){
    tab('code')
    requestAnimationFrame(()=>{
      work.editor.current?.layout()
      if(todo>=0)work.goto(todo+1)
      else if(l.cpp)work.goto(1)
      else work.goto(null,1,true)
    })
  }
  return <div className={cx('workbench',settings.fold&&'fold',work.expanded&&'focus',assist&&'hasAssist','small-'+mobileTab)}>
    {!work.expanded&&!settings.fold&&<CourseRail/>}
    <div className="benchStack">
      <div data-testid="mobile-head" className="mobileHead"><Btn icon={PanelLeftOpen} title="打开课程" onClick={()=>openModal('courses')}>课程</Btn>
        <Switcher items={[['theory','讲解'],['code','代码与测试']]} value={mobileTab} onChange={tab}/>
      </div>
      <div className="benchMain" ref={host} style={{'--split':(settings.split||46)+'%'}}>
        <Learning key={'learn-'+key} jump={jump} todo={todo} review={work.doc.review} {...tools} active={view==='learn'&&!work.expanded}/>
        <Drag onMove={x=>{const r=host.current.getBoundingClientRect();changeSettings({split:clamp(Math.round((x-r.left)/r.width*100),34,61)})}} reset={()=>changeSettings({split:46})}/>
        <CodePane key={key} onJump={value=>{to({...value});work.setExpanded(false);tab('theory')}}/>
      </div>
    </div>
    <AssistantDock/>
  </div>
}
