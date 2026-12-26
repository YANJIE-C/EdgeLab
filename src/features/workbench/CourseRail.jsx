import {useCatalog,useNavigation} from '../../contexts'
import {useEffect,useRef,useState} from 'react'
import {Boxes,BrainCircuit,CheckCircle2,ChevronDown,ChevronRight,Circle,CircleAlert,CircleCheck,CirclePlay,Compass,Plus,Sparkles,SquareTerminal,Trash2,X} from 'lucide-react'
import {api,cx,two} from '../../shared'
import {RoutePicker} from '../../shell/Top'
import {dailyLabel} from '../../../content/edge-plan.mjs'
import {isBuiltinProject,useProjects} from '../../projectsStore'

function TrainingList({training,close}){
  const {days,day,choose}=training
  const set=days.reduce((groups,d)=>{
    if(groups.at(-1)?.name!==d.phase)groups.push({name:d.phase,first:d.num,items:[]})
    groups.at(-1).items.push(d)
    return groups
  },[])
  const current=set.find(g=>g.items.includes(day))?.first
  const [opened,toggle]=useState([current])
  const selected=useRef(null)
  useEffect(()=>{
    toggle(ids=>ids.includes(current)?ids:[...ids,current])
    requestAnimationFrame(()=>selected.current?.scrollIntoView({block:'nearest'}))
  },[current,day?.id])
  return <div className="trainingList" data-testid="training-list">
    {set.map(({name,first,items},i)=>{
      const open=opened.includes(first)
      return <div key={first} className={cx('unit',open&&'open')}>
        <button className="unitName" type="button" data-testid={'plan-phase-'+first} aria-expanded={open}
          onClick={()=>toggle(ids=>open?ids.filter(n=>n!==first):[...ids,first])}>
          {open?<ChevronDown size={14}/>:<ChevronRight size={14}/>}<span className="unitN">{two(i+1)}</span><span>{name}</span>
          <small>{items.filter(r=>r.done).length}/{items.length}</small>
        </button>
        {open&&<div className="children">{items.map(d=>
          <button key={d.id} type="button" className={cx('courseItem',day===d&&'selected')} ref={day===d?selected:null}
            data-testid={'plan-day-'+d.num} aria-current={day===d?'step':undefined}
            title={'第 '+d.num+' 天 · '+d.title} onClick={async()=>{if(await choose(d.id))close()}}>
            {d.done?<CircleCheck className="mint" size={15}/>:<small>{two(d.num)}</small>}<span>{d.title}</span>
          </button>)}</div>}
      </div>
    })}
  </div>
}

export function CourseRail(){
  const {data,track,lesson:l,stats,rec,refresh,placement:{record:{answers}}}=useCatalog()
  const {goLesson,goLab,openModal,tell,training}=useNavigation()
  const {projects,active:proj,selectProject,updateActive}=useProjects()
  const cpp=track===data.cpp
  const isBuiltin=isBuiltinProject(proj)
  const projLessons=(proj.lessonIds||[]).map(id=>data.lessons.find(v=>v.id===id)).filter(Boolean)
  const showProjBox=projects.length>1||projLessons.length>0||!isBuiltin

  // Custom / new projects isolate their own course rail by default instead of showing unrelated Edge-AI lessons
  const [railScope,setRailScope]=useState(()=>isBuiltin?'builtin':'project')
  const prevProjId=useRef(proj.id)
  useEffect(()=>{
    if(proj.id===prevProjId.current)return
    prevProjId.current=proj.id
    setRailScope(isBuiltinProject(proj)?'builtin':'project')
  },[proj])

  const [opened,toggle]=useState([Math.max(0,l.unit)])
  useEffect(()=>{if(l.unit>=0)toggle(p=>p.includes(l.unit)?p:[...p,l.unit])},[l.unit])
  const activeEl=useRef(null)
  useEffect(()=>{const a=activeEl.current;if(a){let holder=a.closest('.courseList');const r=a.getBoundingClientRect(),box=holder.getBoundingClientRect();if(r.top<box.top||r.bottom>box.bottom)a.scrollIntoView({block:'nearest'})}},[opened,l.id])

  const removeFromProj=id=>{updateActive({lessonIds:(proj.lessonIds||[]).filter(x=>x!==id)});tell('已从当前项目移除该题。')}
  const deleteCustom=async id=>{
    try{
      await api('delete-lesson',{id})
      await refresh(true)
      updateActive({lessonIds:(proj.lessonIds||[]).filter(x=>x!==id)})
      tell('已删除自建实训题。')
    }catch(e){tell(e.message,'warn')}
  }

  const inProjMode=!isBuiltin&&(training?training.active:railScope==='project')
  const projDone=training?training.days.filter(d=>d.done).length:projLessons.filter(v=>stats.progress[v.id]?.cleared).length
  const total=training?training.days.length:projLessons.length
  const switchScope=async builtin=>{
    if(!training){setRailScope(builtin?'builtin':'project');return}
    if(!builtin&&training.day)return training.choose(training.day.id)
    if(await training.handlers.current.beforeLeave?.()===false)return
    training.regular(builtin)
  }

  return <aside className="courseRail" data-testid="course-rail" aria-label="学习路线">
    <div className="courseTop">
      {showProjBox&&<div className="projCourseTop" data-testid="project-course-section">
        <div className="row projCourseHead">
          {projects.length>1?<select className="projSyncSelect" data-testid="course-project-picker" aria-label="切换研究项目" value={proj.id} onChange={async e=>{
            const id=e.target.value
            if(await training?.handlers.current.beforeLeave?.()!==false)selectProject(id)
          }}>
            {projects.map(p=><option key={p.id} value={p.id}>{p.name||'未命名项目'}</option>)}
          </select>:<b title={proj.name}>{proj.name}</b>}
          <button type="button" className="projCourseBtn" title="规划或生成本项目实训题" onClick={()=>openModal('blueprint')}><Plus size={12}/></button>
        </div>
        {!isBuiltin&&<div className="projModePills" role="group" aria-label="课程视图">
          <button type="button" data-testid="course-scope-project" className={cx(inProjMode&&'active')} onClick={()=>switchScope(false)}>本项目 ({total}{training?' 天':''})</button>
          <button type="button" data-testid="course-scope-builtin" className={cx(!inProjMode&&'active')} onClick={()=>switchScope(true)}>内置参考课</button>
        </div>}
      </div>}

      {inProjMode?<>
        <div className="progressCard staticProjProg">
          <div className="progressDesc"><span>{training?'自评完成 · 每天 '+dailyLabel(proj.dailyMins):proj.field||'当前研究方向'}</span><b data-testid="plan-count">{projDone}<i> / {total}</i></b></div>
          <div className="progress"><span style={{width:(total?projDone/total*100:0)+'%'}}/></div>
        </div>
      </>:<>
        <div className="railSwitcher"><RoutePicker/></div>
        <button className="progressCard" onClick={()=>openModal('growth')} title="查看学习进度、错题和今日建议">
          <div className="progressDesc"><span>{cpp?'语法与工程基础':'端侧推理工程师'}</span><b>{rec.trackDone}<i> / {track.length}</i></b></div>
          <div className="progress"><span style={{width:rec.trackDone/track.length*100+'%'}}/></div>
        </button>
        {cpp&&<button data-testid="start-course" className="startCourse" onClick={()=>openModal('start-cpp')}><Compass size={15}/>起点小测<span>{answers.length?answers.length+' / 9':'9 题'}</span><ChevronRight size={13}/></button>}
      </>}
    </div>

    <div className="courseList scroll">
      {inProjMode?<>
        {training?<TrainingList training={training} close={()=>openModal(null)}/>:projLessons.length?<div className="projCourseItems">{projLessons.map(v=>{
          const p=stats.progress[v.id],isActive=v.id===l.id,Icon=p?.cleared?CircleCheck:isActive?CirclePlay:p?.fails?CircleAlert:Circle
          return <div key={v.id} className="projCourseRow">
            <button type="button" className={cx('courseItem',isActive&&'selected')} onClick={()=>goLesson(v.id)} title={v.title}>
              <Icon size={13} className={cx(p?.cleared&&'mint',!isActive&&p?.fails&&!p?.cleared&&'goldText')}/>
              <span>{v.title}</span>
            </button>
            <button type="button" className="projCourseAct" title="从本项目移除" onClick={()=>removeFromProj(v.id)}><X size={11}/></button>
            {v.tag==='拓展训练'&&<button type="button" className="projCourseAct del" title="删除自建题" onClick={()=>deleteCustom(v.id)}><Trash2 size={11}/></button>}
          </div>
        })}</div>:<div className="projEmptyCard" data-testid="project-course-empty">
          <Sparkles size={18}/>
          <b>尚未生成本项目实训题</b>
          <p>新项目保持独立干净，不混入其他方向课程。点击下方即可让 Codex / Gemini 为「{proj.name}」生成专属可编译实训题。</p>
          <button type="button" className="projEmptyPrimary" onClick={()=>openModal('blueprint')}>去生成 / 关联本项目实训题</button>
          <button type="button" className="projEmptyGhost" onClick={()=>setRailScope('builtin')}>查看通用 C++ / 内置参考课</button>
        </div>}
      </>:<>
        {data.units.map((name,unit)=>{
          const list=track.filter(v=>v.unit===unit),show=opened.includes(unit)
          if(!list.length)return null
          const done=list.filter(v=>stats.progress[v.id]?.cleared).length
          return <div className={cx('unit',show&&'open')} key={unit}>
            <button className="unitName" aria-expanded={show} onClick={()=>toggle(prev=>show?prev.filter(i=>i!==unit):[...prev,unit])}>
              {show?<ChevronDown size={14}/>:<ChevronRight size={14}/>}<span className="unitN">{two((list[0].stage??unit)+1)}</span><span>{name}</span>
              {done===list.length?<CheckCircle2 className="mint" size={14}/>:done>0?<small>{done}/{list.length}</small>:null}
            </button>
            {show&&<div className="children">{list.map(v=>{
              const p=stats.progress[v.id],isActive=v.id===l.id,Icon=p?.cleared?CircleCheck:isActive?CirclePlay:p?.fails?CircleAlert:Circle
              return <button key={v.id} aria-current={isActive?'step':undefined} className={cx('courseItem',isActive&&'selected')} ref={isActive?activeEl:null} onClick={()=>goLesson(v.id)} title={v.title}>
                <Icon size={isActive?15:13} className={cx(p?.cleared&&'mint',!isActive&&p?.fails&&!p?.cleared&&'goldText')}/>
                <span>{v.title}</span>{p?.cleared&&p?.next<=Date.now()&&<i className="dueDot" title="复习已到期"/>}
              </button>
            })}</div>}
          </div>
        })}
        {!!data.catalog.projects.length&&<section className="phaseList" data-testid="phase-projects">
          <h3><Boxes size={15}/>阶段综合项目 <small>{data.catalog.projects.filter(v=>stats.progress[v.id]?.cleared).length} / {data.catalog.projects.length}</small></h3>
          {data.catalog.projects.map(v=><button key={v.id} data-testid={'phase-'+v.id} title={v.objective}
            onClick={()=>v.installed?goLesson(v.id):openModal('project:'+v.id)}>
            <span>{v.title}</span><small>{stats.progress[v.id]?.cleared?'通过':v.installed?'继续':v.mins+' 分'}</small>
          </button>)}
        </section>}
      </>}
    </div>
    <div className="railFoot">
      <button type="button" data-testid="rail-scaffold" onClick={()=>{openModal(null);goLab('scaffold')}}><Boxes size={17}/><span>脚手架入门</span><kbd>PyTorch</kbd></button>
      <button onClick={()=>openModal('growth')}><BrainCircuit size={17}/><span>复习与错题</span>{(rec.due.length+rec.undone.length+rec.decisions.length)>0?<b>{rec.due.length+rec.undone.length+rec.decisions.length}</b>:<ChevronRight size={14}/>}</button>
      <button className={cx(l.id==='playground'&&'active')} onClick={()=>goLesson('playground')}><SquareTerminal size={17}/><span>自由练习</span><kbd>C++</kbd></button>
    </div>
  </aside>
}
