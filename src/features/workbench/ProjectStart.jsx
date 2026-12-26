import {useEffect,useState} from 'react'
import {ArrowRight,BookOpen,FolderOpen,FolderPlus} from 'lucide-react'
import {Btn,Mark,Modal} from '../../shared'
import {chooseStart,savedProjects} from '../../projectsStore'
import {useNavigation,usePracticeState} from '../../contexts'
import '../../styles/project-home.css'

function StartChoice({enter,guard}){
  const [name,rename]=useState(''),[focus,describe]=useState('')
  const [projects]=useState(savedProjects)
  const [id,pick]=useState(projects.find(p=>p.active)?.id||projects[0]?.id||'')
  const [waiting,busy]=useState(false),[error,warn]=useState('')
  const commit=async mode=>{
    if(waiting)return
    busy(true)
    warn('')
    try{
      if(guard&&!await guard())throw Error('请先完成当前运行或处理未保存的内容。')
      chooseStart(mode,{name,focus,id})
      enter(mode)
    }catch(e){warn(e.message)}
    finally{busy(false)}
  }
  return <div className="startChoice" data-testid="start-choice">
    <div className="startHeading"><FolderPlus size={22}/><h2>从空白项目开始</h2></div>
    <p>只需填写项目名称。课程、任务、实验、源码和面试题都从空白开始。</p>
    <form onSubmit={e=>{e.preventDefault();commit('blank')}}>
      <label>项目名称
        <input value={name} onChange={e=>rename(e.target.value)} required maxLength={80} placeholder="例如　城市交通数据分析" data-testid="start-name"/>
      </label>
      <label>想解决的问题 <span>选填</span>
        <input value={focus} onChange={e=>describe(e.target.value)} maxLength={240} placeholder="例如　比较不同线路的高峰等待时间" data-testid="start-focus"/>
      </label>
      <Btn type="submit" icon={ArrowRight} look="primary" disabled={!name.trim()||waiting} data-testid="start-create">创建并进入项目</Btn>
    </form>
    {error&&<p role="alert">{error}</p>}
    {projects.length>0&&<div className="startExisting"><select aria-label="已有项目" value={id} onChange={e=>pick(e.target.value)} data-testid="start-existing">
      {projects.map(p=><option key={p.id} value={p.id}>{p.name||'未命名项目'}</option>)}
    </select><Btn icon={FolderOpen} onClick={()=>commit('continue')} disabled={waiting} data-testid="start-continue">从这个项目启动</Btn></div>}
    <Btn icon={BookOpen} onClick={()=>commit('study')} disabled={waiting} data-testid="start-study">使用原来的分步学习启动页</Btn>
    <small>选择项目后，下次启动会进入上次使用的项目。已有项目和学习记录保留，论文库与代码库仍为共用资料。你随时可以在「启动设置」里更改。</small>
  </div>
}

export function ProjectStart({enter}){
  useEffect(()=>{document.title='选择启动方式 · EdgeLab'},[])
  return <main className="startPage scroll"><section>
    <header><Mark size={28}/>EdgeLab</header>
    <StartChoice enter={enter}/>
  </section></main>
}

export function StartDialog({close}){
  const {go,goLab,view,training}=useNavigation()
  const {work}=usePracticeState()
  const guard=async()=>{
    if(view==='learn'&&await training?.handlers.current.beforeLeave?.()===false)return false
    if(work.running||work.pending||work.conflict)return false
    return !work.doc?.dirty||await work.flush()
  }
  const leave=()=>{
    if(location.hash==='#start')history.replaceState(null,'','#'+view)
    close()
  }
  return <Modal title="启动设置" onClose={leave} width="530px">
    <StartChoice guard={guard} enter={mode=>{
      const study=mode==='study'
      history.replaceState(null,'',study?'#study':'#learn')
      close()
      if(study)goLab('scaffold')
      else go('learn')
    }}/>
  </Modal>
}
