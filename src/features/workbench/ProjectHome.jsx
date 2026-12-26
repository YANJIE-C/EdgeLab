import {useRef,useState} from 'react'
import {ArrowRight,Boxes,Check,Circle,Code2,Compass,FolderOpen,LibraryBig,Plus,Settings2} from 'lucide-react'
import {useCatalog,useNavigation} from '../../contexts'
import {Btn} from '../../shared'
import {useProjects,writeProjectTask} from '../../projectsStore'

export default function ProjectHome(){
  const {active,selectProject,projects}=useProjects()
  const {go,goLesson,openModal}=useNavigation()
  const {data}=useCatalog()
  const [title,setTitle]=useState('')
  const [error,warn]=useState('')
  const field=useRef(null)
  const tasks=active.plan
  const done=tasks.filter(t=>t.done).length
  const linked=active.lessonIds.map(key=>data.lessons.find(l=>l.id===key)).filter(Boolean)
  const change=patch=>{
    try{
      writeProjectTask(active.id,patch)
      warn('')
      if(!patch.id){setTitle('');field.current?.focus()}
    }catch(e){warn(e.message)}
  }
  return <section className="projectHome scroll" data-testid="project-home">
    <div className="homeContent">
      <div className="homeTools">
        <span><FolderOpen size={16}/>实训台</span>
        {projects.length>1&&<select value={active.id} aria-label="项目列表" data-testid="home-picker" onChange={e=>selectProject(e.target.value)}>
          {projects.map(p=><option value={p.id} key={p.id}>{p.name||'未命名项目'}</option>)}
        </select>}
        <Btn icon={Settings2} data-testid="home-start" onClick={()=>openModal('startup')}>启动设置</Btn>
      </div>
      <h1>{active.name||'我的项目'}</h1>
      {active.focus&&<p className="homeFocus">{active.focus}</p>}
      <section className="homeTasks">
        <header><h2>项目任务</h2><span data-testid="home-count">{done} / {tasks.length}</span>
          <Btn size={15} icon={Compass} data-testid="home-manage" onClick={()=>openModal('blueprint')}>管理项目</Btn>
        </header>
        {!tasks.length&&<p>从一件可以验证的小事开始。写下你打算做什么，以及怎样知道做到了。</p>}
        {tasks.length<40?<form onSubmit={e=>{e.preventDefault();change({title})}}>
          <input ref={field} data-testid="home-task" placeholder="写下下一步，按 Enter 添加" aria-label="新任务" value={title} maxLength={160} onChange={e=>setTitle(e.target.value)}/>
          <Btn type="submit" look="primary" icon={Plus} disabled={!title.trim()} data-testid="home-add">添加</Btn>
        </form>:<small>已达到 40 项。打开「管理项目」整理任务后可以继续添加。</small>}
        {error&&<p role="alert">{error}</p>}
        <ul data-testid="home-tasks">{tasks.map(t=><li key={t.id}>
          <button type="button" aria-pressed={!!t.done} onClick={()=>change({id:t.id,done:!t.done})}>
            {t.done?<Check size={17}/>:<Circle size={16}/>}<span>{t.title}{t.deliverable&&<small>{t.deliverable}</small>}</span>
          </button>
        </li>)}</ul>
      </section>
      {linked.length>0&&<section className="homeLinks">
        <h2>本项目练习</h2>
        {linked.map(l=><Btn icon={ArrowRight} key={l.id} onClick={()=>goLesson(l.id)}>{l.title}</Btn>)}
      </section>}
      <div className="homeQuick">
        <Btn icon={Code2} onClick={()=>go('files')}>代码库</Btn>
        <Btn icon={LibraryBig} onClick={()=>go('papers')}>论文库</Btn>
        <Btn icon={Boxes} data-testid="home-kit" onClick={()=>openModal('kit-guide')}>脚手架</Btn>
      </div>
    </div>
  </section>
}
