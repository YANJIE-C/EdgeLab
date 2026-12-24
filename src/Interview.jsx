import InterviewTools,{meaningfulAnswer} from './features/InterviewTools'
import {useCatalog,useJournalState,useNavigation} from './contexts'
import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowDownToLine,ArrowRight,ArrowUpRight,BriefcaseBusiness,Check,CheckCircle2,ChevronRight,CircleCheckBig,CircleDashed,ClipboardCheck,Clock,CodeXml,Compass,EyeOff,FileText,Flag,Lightbulb,NotebookPen,Pause,Pencil,Play,Plus,RotateCcw,Search,Shuffle,Sparkles,Target,Trash2,X} from 'lucide-react'
import {Btn,cx,Label,Modal,Note,saveDownload,two,useTimer} from './shared'
import {cardsFor,jobs,scenarios} from './interviewBank'
import {isBuiltinProject,useProjects} from './projectsStore'
import {normalizeInterviewCard} from './blueprintData'

function safeKwPattern(text){
  const parts=String(text||'').split(/[\s、，,。；;：:/()（）[\]【】]+/).filter(s=>s.length>=2).slice(0,4)
  if(!parts.length)return '.*'
  return parts.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')
}

function ClockFace({visible}){
  const [seconds,setSecs]=useState(90),[run,start]=useState(false)
  const end=useRef(null)
  function change(next){
    if(next){const s=seconds||90;end.current=Date.now()+s*1000;setSecs(s)}
    start(next)
  }
  useEffect(()=>{if(!visible)start(false)},[visible])
  useTimer(()=>{const s=Math.max(0,Math.ceil((end.current-Date.now())/1000));setSecs(s);if(!s)start(false)},run?200:null)
  return <div className={cx('timer',!seconds&&'expired')}>
    <div className="timeDisk" style={{'--angle':(seconds*4)+'deg'}}><Clock size={13}/></div>
    <b>{two(Math.floor(seconds/60))}:{two(seconds%60)}</b>
    <Btn icon={run?Pause:Play} size={15} title={run?'暂停计时':'开始 90 秒计时'} onClick={()=>change(!run)}/>
    <Btn icon={RotateCcw} size={15} title="计时器归零" onClick={()=>{setSecs(90);start(false)}}/>
  </div>
}

export default function Interview(){
  const {data,stats}=useCatalog()
  const {journal,settings,changeSettings,notes}=useJournalState()
  const {goLesson,goSource,openModal,ask,tell,view,interviewRequest}=useNavigation()
  const {projects,active:proj,selectProject,updateActive}=useProjects()

  const projCards=useMemo(()=>(proj.interviews||[]).map(c=>({
    id:'proj_'+c.id,
    rawId:c.id,
    isProject:true,
    title:c.title,
    q:c.q,
    p:[...(c.points||[]).slice(0,3).map(pt=>[pt,safeKwPattern(pt)]),c.followup||'如果约束收紧一半，你会怎么权衡？'],
    why:c.why||''
  })),[proj.interviews])

  const builtinCards=useMemo(()=>cardsFor(data.lessons),[data.lessons])
  const cards=useMemo(()=>[...projCards,...builtinCards],[projCards,builtinCards])

  const isBuiltinProj=isBuiltinProject(proj)
  const [id,choose]=useState(()=>projCards[0]?.id||'pitch')
  const [filter,setFilter]=useState(()=>(!isBuiltinProj||projCards.length)?'active-proj':'role')
  const [reveal,show]=useState(false)

  // In-page Interview CRUD modal
  const [crudOpen,setCrudOpen]=useState(false)
  const [editRawId,setEditRawId]=useState('')
  const [form,setForm]=useState({title:'',q:'',p1:'',p2:'',p3:'',followup:'',why:''})

  // Auto-switch to active project's own interview bank (custom projects stay cleanly isolated even when empty!)
  const prevProjSig=useRef(proj.id+':'+projCards.length)
  useEffect(()=>{
    const sig=proj.id+':'+projCards.length
    if(sig===prevProjSig.current)return
    prevProjSig.current=sig
    if(!isBuiltinProject(proj)||projCards.length>0){
      setFilter('active-proj')
      if(projCards[0])choose(projCards[0].id)
      show(false)
    }else if(filter==='active-proj'){
      setFilter('role')
      choose('pitch')
    }
  },[proj,projCards.length])

  const tag=journal.tags
  useEffect(()=>{
    try{
      const old=JSON.parse(localStorage.getItem('edge:interview-tag')||'{}')
      for(const [k,v] of Object.entries(old))if(!tag[k]&&['again','done'].includes(v)&&cards.some(c=>c.id===k))journal.setTag(k,v)
    }catch{}
  },[])
  const [search,query]=useState(''),[role,roles]=useState(false)
  const job=jobs.find(v=>v.id===settings.track)||jobs[0],q=cards.find(v=>v.id===id)||cards[0]

  const cardRef=useRef({})
  const lessonMatch=q.lesson?data.lessons.find(l=>l.id===q.lesson):null
  const safeId=q.id.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,48)
  const field='interview:'+safeId,value=notes[field]||'',check=q.p.slice(0,3)
  const tried=cards.filter(c=>meaningfulAnswer(notes['interview:'+c.id.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,48)]))
  const group=filter==='active-proj'?projCards:filter==='all'?cards:filter==='role'?job.cards.map(k=>cards.find(c=>c.id===k)).filter(Boolean):filter==='project'?builtinCards.slice(0,scenarios.length):cards.filter(c=>tag[c.id]==='again')
  const list=group.filter(c=>[c.title,c.q].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  const n=list.indexOf(q),next=list[(n+1)%list.length]
  const rubric=check.map(([t,reg])=>{
    try{return [t,new RegExp(reg,'i').test(value)]}
    catch{return [t,false]}
  })
  const pick=k=>{choose(k);show(false)}
  useEffect(()=>{if(interviewRequest){setFilter('all');query('');pick(interviewRequest.id);if(interviewRequest.review)show(true)}},[interviewRequest])
  useEffect(()=>{if(view==='interview')cardRef.current[q.id]?.scrollIntoView({block:'nearest'})},[q.id,view,filter])
  const score=c=>(tag[c.id]==='again'?100:0)+(stats.progress[c.lesson]?.fails?30:0)+(tag[c.id]==='done'?-50:0)+(notes['interview:'+c.id.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,48)]?0:15)
  function selectNext(){
    const ranked=group.filter(c=>c.id!==id).sort((a,b)=>score(b)-score(a))
    const pool=ranked.filter(c=>score(c)>=score(ranked[0])-10)
    if(pool.length)pick(pool[Math.floor(Math.random()*pool.length)].id)
  }
  const exportNotes=()=>saveDownload('EdgeLab-面试复盘.md',['# 面试与答辩复盘','',`${proj.name} · ${job.name}`,'',job.evidence,'',...tried.flatMap(c=>{
    const key='interview:'+c.id.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,48)
    return ['## '+c.title,'',c.q,'',notes[key],'','追问 · '+c.p[3],'','自评 · '+(tag[c.id]==='done'?'能讲清':tag[c.id]==='again'?'还需练习':'未自评'),'']
  })].join('\n'))
  const changeRole=nextJob=>{changeSettings({track:nextJob.id});setFilter('role');pick(nextJob.cards[0]);roles(false);query('')}
  function setList(k){
    setFilter(k);query('')
    if(k==='active-proj'&&projCards[0])pick(projCards[0].id)
    else if(k==='role'&&!job.cards.includes(id))pick(job.cards[0])
    else if(k==='project'&&!scenarios.some(c=>c.id===id))pick('pitch')
  }

  // In-page Project Interview CRUD
  const openNewCard=()=>{
    setEditRawId('')
    setForm({title:'',q:'',p1:'',p2:'',p3:'',followup:'',why:''})
    setCrudOpen(true)
  }
  const openEditCard=card=>{
    const raw=(proj.interviews||[]).find(x=>x.id===card.rawId)
    if(!raw)return
    setEditRawId(raw.id)
    setForm({title:raw.title,q:raw.q,p1:raw.points?.[0]||'',p2:raw.points?.[1]||'',p3:raw.points?.[2]||'',followup:raw.followup||'',why:raw.why||''})
    setCrudOpen(true)
  }
  const saveCard=e=>{
    e.preventDefault()
    const item=normalizeInterviewCard({
      id:editRawId||undefined,title:form.title,q:form.q,
      points:[form.p1,form.p2,form.p3].filter(Boolean),
      followup:form.followup,why:form.why
    })
    if(!item)return
    const cur=proj.interviews||[]
    const next=editRawId?cur.map(x=>x.id===editRawId?item:x):[...cur,item]
    updateActive({interviews:next})
    setFilter('active-proj')
    pick('proj_'+item.id)
    setCrudOpen(false)
    tell(editRawId?'已更新项目面试题。':'已新增项目专属面试题。')
  }
  const deleteCard=card=>{
    if(!card.isProject)return
    const next=(proj.interviews||[]).filter(x=>x.id!==card.rawId)
    updateActive({interviews:next})
    if(next.length)pick('proj_'+next[0].id)
    else{setFilter('role');pick('pitch')}
    tell('已删除项目面试题：'+card.title)
  }

  const projEmpty=filter==='active-proj'&&!projCards.length
  const prompt=['当前项目：'+proj.name+' · 岗位方向：'+job.name,'模拟题\n'+q.q,'我的回答\n'+(value.trim()||'还没有作答'),'复盘关注点\n'+check.map(c=>c[0]).join('、')].join('\n\n')
  return <div className="interviewPage">
    <aside className="interviewRail" data-testid="interview-rail">
      <div className="intHead">
        <div className="row">
          <h2>面试题库</h2>
          <span className="push"/>
          <Btn data-testid="iv-new-btn" size={12} className="mini square" icon={Plus} title="为当前项目新增面试题" onClick={openNewCard}/>
          <Btn size={12} className="mini square" icon={Compass} title="规划项目或让 AI 生成面试题" onClick={()=>openModal('blueprint')}/>
          <small>{tried.length} / {cards.length}</small>
        </div>
        {projects.length>1&&<select className="projSyncSelect" aria-label="切换研究项目" value={proj.id} onChange={e=>selectProject(e.target.value)}>
          {projects.map(p=><option key={p.id} value={p.id}>项目：{p.name||'未命名项目'} ({(p.interviews||[]).length})</option>)}
        </select>}
        <div className="searchBox"><Search size={16}/><input value={search} onChange={e=>query(e.target.value)} placeholder="搜索面试题" aria-label="搜索面试题"/>{search&&<Btn title="清空" icon={X} onClick={()=>query('')}/>}</div>
        <select value={filter} aria-label="题目范围" onChange={e=>setList(e.target.value)}>
          {(!isBuiltinProj||projCards.length>0)&&<option value="active-proj">当前项目 · {projCards.length} 题</option>}
          <option value="role">内置岗位方向 · {job.cards.length} 题</option>
          <option value="project">内置项目场景 · 6 题</option>
          <option value="all">全部题目 · {cards.length} 题</option>
          <option value="again">需要再练</option>
        </select>
      </div>
      <div className="questionList scroll">
        {list.map((c,i)=><button ref={el=>{cardRef.current[c.id]=el}} key={c.id} className={cx(c.id===q.id&&'active')} onClick={()=>pick(c.id)}><small>{two(i+1)}</small><span>{c.title}</span>{tag[c.id]==='done'?<CheckCircle2 size={14} className="mint"/>:tag[c.id]==='again'?<Flag className="goldText" size={14}/>:notes['interview:'+c.id.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,48)]?<NotebookPen size={13}/>:null}</button>)}
        {!list.length&&<p>没有匹配的题目。</p>}
      </div>
      <div className="exportAnswers"><Btn icon={ArrowDownToLine} disabled={!tried.length} onClick={exportNotes}>导出面试复盘</Btn></div>
    </aside>
    <main className="interviewContent scroll">
      {projEmpty?<div className="projEmptyStage" data-testid="interview-project-empty">
        <div className="projEmptyStageBox">
          <BriefcaseBusiness size={32}/>
          <h2>「{proj.name||'当前项目'}」尚未生成专属面试与答辩题库</h2>
          <p>新项目保持独立干净，不会把其他领域的面试题混进来。你可以直接让内置 Codex / Gemini 为本项目生成 90 秒答辩与面试模拟题，或手动新增题目。</p>
          <div className="row">
            <Btn look="primary" icon={Sparkles} onClick={()=>openModal('blueprint')}>AI 一键生成本项目四件套</Btn>
            <Btn look="outline" icon={Plus} onClick={openNewCard}>手动新增面试题</Btn>
            <Btn icon={Target} onClick={()=>setList('role')}>浏览内置参考题库</Btn>
          </div>
        </div>
      </div>:<div className="intWrap">
        <div className="row roleLine">
          <div className="roleSymbol"><BriefcaseBusiness size={21}/></div>
          <div><small>{q.isProject?'当前研究项目专属面试':'技术岗位方向'}</small><button onClick={()=>q.isProject?openModal('blueprint'):roles(true)}><h2>{q.isProject?proj.name:job.name}</h2><ChevronRight size={16}/></button></div>
          <span className="push"/><Btn icon={Shuffle} onClick={selectNext} disabled={group.length<2}>智能抽题</Btn>
          <Btn icon={Plus} look="soft" onClick={openNewCard}>新增题目</Btn>
          <Btn icon={Target} look="outline" onClick={()=>roles(true)}>切换方向</Btn>
        </div>
        <div className="compactIntSelect"><select aria-label="选择模拟题" value={q.id} onChange={e=>pick(e.target.value)}>{cards.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
        <div className="interviewGrid">
          <section data-testid="interview-card" className="questionCard">
            <div className="row">
              <Label color={q.isProject?'accent':undefined}>{q.isProject?'项目专属题':scenarios.some(v=>v.id===q.id)?'项目模拟题':'课程追问'}</Label>
              <span className="intentDim">{q.title}</span>
              <div className="push"/>
              {q.isProject&&<>
                <Btn data-testid="iv-edit-btn" size={13} className="mini square" icon={Pencil} title="编辑此题" onClick={()=>openEditCard(q)}/>
                <Btn data-testid="iv-del-btn" size={13} className="mini square" icon={Trash2} title="删除此题" onClick={()=>deleteCard(q)}/>
              </>}
              <ClockFace key={q.id} visible={view==='interview'}/>
            </div>
            <h1>{q.q}</h1>
            <p>先用 90 秒讲给自己听。写下要点和能支撑它的一个实验，再展开复盘。</p>
            <InterviewTools key={field} field={field} visible={view==='interview'}/>
            <Note id={field} placeholder={'我当时要解决的问题是…\n\n我具体做了…\n\n证据和限制是…'} extra="草稿自动保存在本机"/>
            <div className="row interviewBtns">
              <Btn icon={reveal?EyeOff:ClipboardCheck} look="primary" onClick={()=>show(!reveal)}>{reveal?'收起复盘':'对照要点'}</Btn>
              <Btn icon={Sparkles} onClick={()=>ask('请导师模拟追问',prompt,{scope:'interview-'+safeId,lead:'我会根据本题和你的回答指出具体遗漏。不会把自评当成面试成绩。',suggestions:['指出我的回答哪里缺证据','请扮演面试官追问一次','帮我压缩成 90 秒回答']})}>导师追问</Btn>
              <span className="push"/><Btn disabled={!next||next.id===id} onClick={()=>pick(next.id)}>下一题<ArrowRight size={14}/></Btn>
            </div>
          </section>
          <aside className="questionReview">
            {reveal?<div data-testid="rubric" className="checkRubric">
              <h3><ClipboardCheck size={18}/>回答自查</h3>
              <small>只标出是否提到了相关词，正确性请自己核对。</small>
              {rubric.map(([tip,hit])=><div className="rubricItem" key={tip}>{hit?<CircleCheckBig size={17} className="mint"/>:<CircleDashed size={17}/>}<span>{tip}</span><small>{hit?'已提及':'待补充'}</small></div>)}
              <p>{q.why}</p><div className="followup"><h4>进一步追问</h4><p>{q.p[3]}</p></div>
              <div className="row"><Btn look={tag[id]==='again'?'soft':'outline'} icon={Flag} onClick={()=>journal.setTag(id,'again')}>还需再练</Btn><Btn look={tag[id]==='done'?'soft':'outline'} icon={Check} onClick={()=>journal.setTag(id,'done')}>能讲清了</Btn></div>
            </div>:<div className="roleInfo">
              <h3><Target size={18}/>{q.isProject?'本项目答辩重点':'岗位准备'}</h3>
              {q.isProject?<>
                <div className="roleCompany"><b>{proj.field||'自定义工科方向'}</b></div>
                <p>{proj.focus||'把本项目的核心痛点、实验证据与工程边界用 90 秒讲透。'}</p>
                <div className="portfolioTask"><h4>关键技术栈与硬件</h4><p>{[proj.stack,proj.hardware].filter(Boolean).join(' · ')||'结合你的真实实验数据作答'}</p></div>
              </>:<>
                <div className="roleCompany"><b>{job.employer}</b><a href={job.href} target="_blank" rel="noreferrer">校招材料<ArrowUpRight size={13}/></a></div>
                <p>{job.focus}</p>
                <div className="portfolioTask"><h4>建议准备的作品</h4><p>{job.evidence}</p></div>
                <small>据 2027 届公开招聘资料设计。题目为项目模拟，招聘状态与地点请以公司最新公告为准。</small>
              </>}
              <div className="guideTip"><Lightbulb size={16}/>作答后点“对照要点”，查看自查清单和下一轮追问。</div>
            </div>}
            {lessonMatch&&<button className="goLink" onClick={()=>goLesson(lessonMatch.id)}><CodeXml size={19}/><span><small>回到相关练习</small><b>{lessonMatch.title}</b></span><ArrowRight size={15}/></button>}
            {lessonMatch?.lines&&<Btn icon={FileText} onClick={()=>goSource(lessonMatch.lines)}>查看相关源码</Btn>}
          </aside>
        </div>
        <div className="intBottom"><p>优先抽取标记“还需再练”、关联练习曾出错或未写回答的题目。</p><Btn icon={ArrowDownToLine} onClick={exportNotes} disabled={!tried.length}>导出回答</Btn></div>
      </div>}
    </main>
    {role&&<Modal title="选择求职方向" icon={BriefcaseBusiness} onClose={()=>roles(false)}>
      <p>方向会改变优先练习的面试题和作品建议，保留之前的全部回答。</p>
      <div className="jobChoices">{jobs.map(j=><button className={cx(job.id===j.id&&'chosen')} key={j.id} onClick={()=>changeRole(j)}><span><b>{j.name}</b><small>{j.employer} · {j.focus}</small></span>{job.id===j.id?<Check size={17}/>:<ChevronRight size={17}/>}</button>)}</div>
    </Modal>}
    {crudOpen&&<Modal width="600px" title={editRawId?'编辑项目面试题':'新增项目专属面试题'} icon={Sparkles} onClose={()=>setCrudOpen(false)} foot={<>
      <Btn onClick={()=>setCrudOpen(false)}>取消</Btn>
      <div className="push"/>
      <Btn look="primary" onClick={saveCard} disabled={!form.title.trim()&&!form.q.trim()}>保存面试题</Btn>
    </>}>
      <form className="bpCrudForm" onSubmit={saveCard}>
        <div className="bpFormGrid">
          <input className="span2" placeholder="题目标题 *" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))}/>
          <textarea className="span2" rows={3} placeholder="90 秒模拟面试提问 *" value={form.q} onChange={e=>setForm(f=>({...f,q:e.target.value}))}/>
          <input placeholder="自查要点 1" value={form.p1} onChange={e=>setForm(f=>({...f,p1:e.target.value}))}/>
          <input placeholder="自查要点 2" value={form.p2} onChange={e=>setForm(f=>({...f,p2:e.target.value}))}/>
          <input placeholder="自查要点 3" value={form.p3} onChange={e=>setForm(f=>({...f,p3:e.target.value}))}/>
          <input placeholder="进一步追问" value={form.followup} onChange={e=>setForm(f=>({...f,followup:e.target.value}))}/>
          <input className="span2" placeholder="考察意图与回答建议" value={form.why} onChange={e=>setForm(f=>({...f,why:e.target.value}))}/>
        </div>
      </form>
    </Modal>}
  </div>
}
