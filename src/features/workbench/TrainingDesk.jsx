import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,Boxes,CalendarCheck2,Download,PanelLeftOpen,Settings2} from 'lucide-react'
import {useCatalog,useJournalState,useNavigation,usePracticeState} from '../../contexts'
import {Btn,Busy,cx,saveDownload} from '../../shared'
import {markTrainingTask} from '../../projectsStore'
import {planText} from '../../../content/edge-plan.mjs'
import {units} from '../../../content/scaffold.mjs'
import {CourseRail} from './CourseRail'
import {Session} from '../scaffold/Scaffold'
import {useScaffold} from '../scaffold/useScaffold'
import {askTutor} from '../scaffold/askTutor'
import PracticeDay,{resources} from '../scaffold/EdgePlan'
import Project from '../scaffold/Project'
import Practice from '../scaffold/Practice'
import CppSession from '../scaffold/CppSession'

export default function TrainingDesk({training}){
  const catalog=useCatalog()
  const {settings}=useJournalState()
  const {work}=usePracticeState()
  const {ask,openModal,tell}=useNavigation()
  const {project,day,days,handlers,resumeSaved}=training
  const state=useScaffold((catalog.data.spaceId||'default')+':'+project.id,project.id)
  const {desk,busy,conflict,error}=state
  const [exercise,setExercise]=useState(null)
  const pane=useRef(null)
  const target=exercise?.day===day?.id?exercise?.target:null
  const cpp=typeof target==='string'&&target.startsWith('cpp_')
  const locked=Boolean(busy||conflict||work.running||work.pending||work.conflict)
  const noteFor=d=>desk?.days.find(r=>r.day===(d.lessonDay||'custom:'+d.id))
  const beforeLeave=async()=>{
    if(locked){tell('先等待当前操作结束，或处理草稿冲突。','warn');return false}
    if(work.doc?.dirty&&!await work.flush())return false
    return state.flush()
  }
  const open=async value=>{
    if(!await beforeLeave())return false
    if(typeof value==='number')state.choose(value)
    setExercise(value==='map'?null:{day:day.id,target:value})
    pane.current?.scrollTo(0,0)
    return true
  }
  const today=()=>open('map')
  const tutor=()=>{
    if(!day)return
    askTutor(ask,{title:project.name+' · '+day.title,scope:'edge-day-'+day.id,
      question:'今天我练习的是“'+day.title+'”。'+day.steps[3]+'请先让我解释做法，再追问一个反例。',
      suggestions:['怎样判断我掌握了原理？','换个输入让我预测结果。','我可以怎样验证这个判断？'],
      label:'本日练习记录',code:noteFor(day)?.note||''})
  }
  useLayoutEffect(()=>{
    handlers.current={beforeLeave,today,ask:tutor}
    return ()=>{handlers.current={}}
  })
  useLayoutEffect(()=>{setExercise(null);pane.current?.scrollTo(0,0)},[day?.id])
  const advance=async(complete,next)=>{
    const tasks=markTrainingTask(day.id,complete)
    if(!next)return false
    const following=tasks.find((t,i)=>i>=day.num&&!t.done)||tasks.find(t=>!t.done)
    if(!following)return false
    const moved=resumeSaved(following.id)
    if(moved)tell('已完成第 '+day.num+' 天，进入下一条任务。')
    return moved
  }
  const links=desk?resources(state,catalog):{}
  const download=()=>{
    const notes=days.map(d=>({day:d.num,done:d.done,note:noteFor(d)?.note}))
    const status=Object.fromEntries(Object.entries(links).map(([key,l])=>[key,l.name+' · '+l.status]))
    saveDownload('EdgeLab-30天端侧推理实战.md',planText(notes,status,days,project.name,project.dailyMins),'text/markdown')
  }
  const label=typeof target==='number'?units[target].title:links[target]?.name
  return <div className={cx('workbench trainingDesk',settings.fold&&'fold')} data-testid="training-desk">
    {!settings.fold&&<CourseRail/>}
    <div className="benchStack">
      <div className="trainingTools">
        <Btn icon={PanelLeftOpen} size={15} className="trainingDrawer" data-testid="training-drawer" onClick={()=>openModal('courses')}>日程</Btn>
        {target!==null?<Btn icon={ArrowLeft} disabled={locked} onClick={today} data-testid="training-return">本日计划与记录</Btn>
          :<span><CalendarCheck2 size={15}/>双传感器分类器 · 电脑 CPU · {days.length} 个练习日</span>}
        {label&&<span className="trainingContext">{label}</span>}
        <span className="push"/>
        <Btn icon={Boxes} size={14} data-testid="training-kit" onClick={()=>openModal('kit-today')}>脚手架</Btn>
        <Btn icon={Download} size={14} disabled={!!busy||!desk} data-testid="plan-export" onClick={download}>导出项目记录</Btn>
      </div>
      <div className="studyPage trainingPane scroll" ref={pane}>
        <div className="scSchool studyCourse">
          {error&&<div role="alert" className="scAlert">{error}{state.saving==='未保存'&&<Btn onClick={()=>state.flush()}>重试保存</Btn>}</div>}
          {conflict&&<div role="alert" className="scAlert">另一窗口已改动当前代码。<Btn onClick={state.recover}>下载草稿并载入新版</Btn></div>}
          {!day?<div className="scAlert">任务列表为空。<Btn icon={Settings2} onClick={()=>openModal('blueprint')}>编辑项目</Btn></div>
            :!desk?(error?null:<Busy>载入项目练习…</Busy>)
            :target===null?<div className="edgePlan" data-testid="edge-plan">
              <PracticeDay key={day.id} day={day} state={state} open={open} links={links}
                record={noteFor(day)} advance={advance} total={days.length} minutes={project.dailyMins}/>
            </div>
            :cpp?<CppSession id={target} key={target} open={open} finish={today}/>
            :target==='project'?<Project state={state} open={open}/>
            :target==='rewrite'||target==='port'?<Practice state={state} mode={target} open={open} key={target}/>
            :<>
              {!desk.available&&<div className="scAlert">可以先阅读、答题和写代码。运行前需要配置本机 PyTorch。<Btn onClick={()=>open('project')}>运行环境</Btn></div>}
              <Session key={state.unit.id} state={state} open={open} finish={today}/>
            </>}
        </div>
      </div>
    </div>
  </div>
}
