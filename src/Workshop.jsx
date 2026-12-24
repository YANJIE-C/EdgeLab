import {useCatalog,useNavigation,usePracticeState,useJournalState} from './contexts'
import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,Check,Compass,FlaskConical,GraduationCap,Plus,RefreshCw,ShieldCheck,Sparkles,Upload} from 'lucide-react'
import {api,Btn,Busy,CopyButton,cx,fmt,Label,Modal,Switcher,two} from './shared'
import {jobs} from './interviewBank'

export default function Workshop({close,initialProject,initialMode}){
  const {data,stats,lesson,rec,refresh}=useCatalog()
  const {goLesson,openModal,tell,material,setMaterial}=useNavigation()
  const {work}=usePracticeState()
  const {settings}=useJournalState()
  const [mode,change]=useState(initialProject?'project':initialMode||(material?'codex':'local')),[preview,set]=useState(null),[sending,busy]=useState(''),[error,warn]=useState('')
  const [file,text]=useState(''),[fileName,setName]=useState(''),picker=useRef(null),stop=useRef(null)
  const job=jobs.find(j=>j.id===settings.track)||jobs[0]
  const target=rec.undone[0]||rec.decisions[0]||rec.due[0]||rec.weak[0]||(lesson.unit>=0?lesson:rec.next)
  const p=stats.progress[target.id]
  const [topic,edit]=useState(material||'我的目标是'+job.name+'。我正在学「'+target.title+'」，'+(p?.fails?'已提交 '+p.attempts+' 次，有 '+p.fails+' 次没通过。':'想结合端侧部署练习。')+(target.cpp?'请围绕这条原理出一个新的 C++17 小题，解释什么时候适用、什么时候会出错，并给一组手算示例。':'请用不同于原题的输入语义加一道 C++17 小题，最好能手算验证。'))
  const all=mode==='project'?data.catalog.projects:data.catalog.available
  const list=[...all].sort((a,b)=>Number(a.installed)-Number(b.installed)||Number(b.track===job.id||b.unit===target.unit)-Number(a.track===job.id||a.unit===target.unit))
  const [choice,select]=useState(initialProject||'')
  const id=list.some(v=>v.id===choice)?choice:list[0].id
  const abort=()=>{stop.current?.abort();busy('')}
  useEffect(()=>()=>{stop.current?.abort();setMaterial('')},[])
  const create=async()=>{
    warn('');busy('draft')
    const ctrl=new AbortController();stop.current=ctrl
    try{
      const payload=mode==='import'?{mode,raw:file}:mode==='codex'?{mode,topic}:{mode,id}
      const candidate=await api('draft',payload,ctrl.signal)
      if(!ctrl.signal.aborted)set(candidate)
    }catch(e){if(e.name!=='AbortError')warn(e.message)}
    finally{if(ctrl===stop.current)busy('')}
  }
  const accept=async()=>{
    busy('accept')
    try {
      if(!await work.flush())return
      const {id}=await api('accept',{key:preview.key})
      await refresh(true)
      await goLesson(id)
      tell('已加入学习路线，原来的代码和进度已保留。')
    }catch(e){warn(e.message)}
    finally{busy('')}
  }
  async function load(ev){
    const f=ev.target.files[0];ev.target.value=''
    if(!f)return
    warn('')
    if(f.size>72000)return warn('文件太大，请使用单题 JSON。')
    text(await f.text());setName(f.name)
  }
  const blocked=mode==='local'||mode==='project'?list.find(l=>l.id===id)?.installed:mode==='import'?!file.trim():!data.system.codex||!topic.trim()
  return <Modal icon={GraduationCap} title="给自己加一课" onClose={close} width="660px" lock={sending==='accept'} foot={
    preview?<><Btn icon={ArrowLeft} disabled={!!sending} onClick={()=>{set(null);warn('')}}>返回编辑</Btn><div className="push"/><Btn icon={Plus} look="primary" busy={!!sending} onClick={accept}>加入课程并练习</Btn></>:
    sending?<><Btn onClick={abort}>取消等待</Btn></>:<><Btn icon={RefreshCw} onClick={()=>refresh()}>刷新本机课程</Btn><Btn icon={Compass} onClick={()=>openModal('blueprint')}>方向与计划</Btn><div className="push"/><Btn icon={mode==='codex'?Sparkles:FlaskConical} disabled={blocked} look="primary" onClick={create}>{mode==='codex'?'发送给 Codex 并核验':'核验并预览'}</Btn></>}>
    {preview?<div className="lessonPreview">
      <div className="row"><Label>验证完成</Label><span className="dim">C++17 · 仅本地练习</span></div>
      <h2>{preview.title}</h2>
      <p>{preview.concept}</p>{preview.principles&&<details><summary>场景与原理</summary>{preview.principles.map((v,i)=><p key={i}><b>{['场景','原理','适用条件','边界','验证'][i]}</b>　{v}</p>)}</details>}<p>{preview.request}</p><pre className="historyCode">{preview.starter}</pre>
      <div className="extensionSamples">{preview.examples.map((t,i)=><span key={i}>{t.args.map(x=>JSON.stringify(x)).join(', ')} → <b>{fmt(t.expected)}</b></span>)}</div>
      <div className="notice ok"><ShieldCheck size={17}/>参考实现通过 {preview.passed}/{preview.total} 组，起始版本通过 {preview.starterPassed}/{preview.total} 组。</div>
      <p className="footSmall">以上核验用于发现编译问题和给定用例间的矛盾。仍请核对单位、题意和边界，尤其是模型生成的内容。确认后只写入本地的新题。</p>
    </div>:<>
      <Switcher value={mode} items={[[ 'local','离线加练'],['project','项目实战'],['codex','Codex 定制'],['import','导入新题']]} onChange={v=>{change(v);select('');warn('')}}/>
      {sending?<div className="creating"><Busy>{mode==='codex'?'请求定制练习，并在本地编译参考实现…':'正在编译起始代码与参考实现…'}</Busy></div>:
        mode==='local'||mode==='project'?<>
          <p className="workshopIntro">{mode==='project'?'用一份 C++ 文件完成一个小型部署任务。已按求职方向排序，全部支持本地离线运行。':'结合当前课程和最近的练习情况，为你推荐相关项目题。点选后先看效果，确认再加入。'}</p>
          <div className={cx('extensionGrid',mode==='project'&&'projectGrid')}>{list.map(v=><button key={v.id} data-testid={'draft-'+v.id} aria-pressed={v.id===id} className={cx(v.id===id&&'chosen',v.installed&&'installed')} onClick={()=>{if(v.installed)goLesson(v.id);else select(v.id)}}>
            <div className="row"><small>{v.track?jobs.find(j=>j.id===v.track).name+' · '+v.mins+' 分钟':'第 '+two(v.unit+1)+' 章'}</small><div className="push"/>{v.installed?<Label color="muted">去练习</Label>:v.unit===target.unit||v.track===job.id?<Label>推荐</Label>:null}{v.id===id&&!v.installed&&<Check size={15} className="mint"/>}</div>
            <h3>{v.title}</h3><small>{v.objective}</small></button>)}</div>
        </>:mode==='codex'?<>
          <p className="workshopIntro">{material?'下面已填入你选中的材料。核对并删去不想发送的部分，点右下角才会请求 Codex。':'写下想补的知识点。默认只带上职业方向、一道课名和练习次数。下框是发给 Codex 的个人材料，可以自行修改。'}</p>
          <textarea rows={5} maxLength={2200} aria-label="定制学习需求" value={topic} onChange={e=>edit(e.target.value)}/>
          <div className="row"><p className="footSmall">通过本机 Codex 联网生成，使用账号额度。含数值输入的单函数练习，支持 int 与 double。</p><CopyButton text={topic} label="复制需求"/></div>
          {!data.system.codex&&<div className="notice">未检测到 Codex，可复制需求回原聊天，再导入新题。</div>}
        </>:<>
          <p className="workshopIntro">导入由 Codex 或你自己写的单题 JSON。包含起始函数、参考实现、三层提示和至少六组不同测试。详细格式见项目说明。</p>
          <div className="row"><Btn look="outline" icon={Upload} onClick={()=>picker.current.click()}>选择 JSON</Btn><small>{fileName}</small></div>
          <input hidden type="file" ref={picker} accept=".json,application/json" onChange={load}/>
          <textarea className="lessonJson" aria-label="课程 JSON" rows={8} placeholder="也可以在此粘贴 JSON…" value={file} maxLength={24000} onChange={e=>text(e.target.value)}/>
        </>}
    </>}
    {error&&<div className="notice warn">{error}</div>}
  </Modal>
}
