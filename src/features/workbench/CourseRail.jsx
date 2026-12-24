import {useCatalog,useNavigation} from '../../contexts'
import {useEffect,useRef,useState} from 'react'
import {Boxes,BrainCircuit,CheckCircle2,ChevronDown,ChevronRight,Circle,CircleAlert,CircleCheck,CirclePlay,Compass,Plus,SquareTerminal,Trash2,X} from 'lucide-react'
import {api,cx,two} from '../../shared'
import {RoutePicker} from '../../shell/Top'
import {useProjects} from '../../projectsStore'

export function CourseRail(){
  const {data,track,lesson:l,stats,rec,refresh,placement:{record:{answers}}}=useCatalog()
  const {goLesson,openModal,tell}=useNavigation()
  const {projects,active:proj,selectProject,updateActive}=useProjects()
  const projLessons=(proj.lessonIds||[]).map(id=>data.lessons.find(v=>v.id===id)).filter(Boolean)
  const showProjBox=projects.length>1||projLessons.length>0||proj.templateId!=='edge-ai'
  const removeFromProj=id=>{updateActive({lessonIds:(proj.lessonIds||[]).filter(x=>x!==id)});tell('已从当前项目移除该题。')}
  const deleteCustom=async id=>{
    try{
      await api('delete-lesson',{id})
      await refresh(true)
      updateActive({lessonIds:(proj.lessonIds||[]).filter(x=>x!==id)})
      tell('已删除自建实训题。')
    }catch(e){tell(e.message,'warn')}
  }
  const cpp=track===data.cpp
  const [opened,toggle]=useState([Math.max(0,l.unit)])
  useEffect(()=>{if(l.unit>=0)toggle(p=>p.includes(l.unit)?p:[...p,l.unit])},[l.unit])
  const activeEl=useRef(null)
  useEffect(()=>{const a=activeEl.current;if(a){let holder=a.closest('.courseList');const r=a.getBoundingClientRect(),box=holder.getBoundingClientRect();if(r.top<box.top||r.bottom>box.bottom)a.scrollIntoView({block:'nearest'})}},[opened,l.id])
  return <aside className="courseRail" data-testid="course-rail" aria-label="学习路线">
    <div className="courseTop">
      <div className="railSwitcher"><RoutePicker/></div>
      <button className="progressCard" onClick={()=>openModal('growth')} title="查看学习进度、错题和今日建议">
        <div className="progressDesc"><span>{cpp?'语法与工程基础':'端侧推理工程师'}</span><b>{rec.trackDone}<i> / {track.length}</i></b></div>
        <div className="progress"><span style={{width:rec.trackDone/track.length*100+'%'}}/></div>
      </button>
      {cpp&&<button data-testid="start-course" className="startCourse" onClick={()=>openModal('start-cpp')}><Compass size={15}/>起点小测<span>{answers.length?answers.length+' / 9':'9 题'}</span><ChevronRight size={13}/></button>}
    </div>
    <div className="courseList scroll">
      {showProjBox&&<section className="projCourseBox" data-testid="project-course-section">
        <div className="row projCourseHead">
          {projects.length>1?<select className="projSyncSelect" aria-label="切换研究项目" value={proj.id} onChange={e=>selectProject(e.target.value)}>
            {projects.map(p=><option key={p.id} value={p.id}>{p.name||'未命名项目'}</option>)}
          </select>:<b title={proj.name}>{proj.name}</b>}
          <button type="button" className="projCourseBtn" title="规划或生成本项目实训题" onClick={()=>openModal('blueprint')}><Plus size={12}/></button>
        </div>
        {projLessons.length?<div className="projCourseItems">{projLessons.map(v=>{
          const p=stats.progress[v.id],isActive=v.id===l.id,Icon=p?.cleared?CircleCheck:isActive?CirclePlay:p?.fails?CircleAlert:Circle
          return <div key={v.id} className="projCourseRow">
            <button type="button" className={cx('courseItem',isActive&&'selected')} onClick={()=>goLesson(v.id)} title={v.title}>
              <Icon size={13} className={cx(p?.cleared&&'mint',!isActive&&p?.fails&&!p?.cleared&&'goldText')}/>
              <span>{v.title}</span>
            </button>
            <button type="button" className="projCourseAct" title="从本项目移除" onClick={()=>removeFromProj(v.id)}><X size={11}/></button>
            {v.tag==='拓展训练'&&<button type="button" className="projCourseAct del" title="删除自建题" onClick={()=>deleteCustom(v.id)}><Trash2 size={11}/></button>}
          </div>
        })}</div>:<button type="button" className="projCourseEmpty" onClick={()=>openModal('blueprint')}>为此方向生成 / 关联专属实训题 →</button>}
      </section>}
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
    </div>
    <div className="railFoot">
      <button onClick={()=>openModal('growth')}><BrainCircuit size={17}/><span>复习与错题</span>{(rec.due.length+rec.undone.length+rec.decisions.length)>0?<b>{rec.due.length+rec.undone.length+rec.decisions.length}</b>:<ChevronRight size={14}/>}</button>
      <button className={cx(l.id==='playground'&&'active')} onClick={()=>goLesson('playground')}><SquareTerminal size={17}/><span>自由练习</span><kbd>C++</kbd></button>
    </div>
  </aside>
}
