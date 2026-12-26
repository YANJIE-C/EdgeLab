import {useMemo,useRef,useState} from 'react'
import {
  ArrowDown,ArrowUp,BookOpen,Check,CheckCircle2,Code2,Compass,Download,
  FileCode2,FlaskConical,FolderPlus,HelpCircle,ListPlus,MessageSquare,
  Pencil,Play,Plus,RotateCcw,Search,Sparkles,Trash2,Undo2,Wand2,X
} from 'lucide-react'
import {useCatalog,useNavigation} from './contexts'
import {api,Btn,CopyButton,cx,Modal,saveDownload} from './shared'
import Coach from './Coach'
import {
  BUILD_TASKS,DAILY_OPTIONS,DOMAIN_TEMPLATES,GOALS,WEEKS_OPTIONS,
  buildBlueprintContext,buildBlueprintMarkdown,makeDefaultBlueprint,
  normalizeExperiment,normalizeInterviewCard,normalizeSourceDoc,parseBlueprintReply
} from './blueprintData'
import {blankFields,registerTrainingProject,useProjects} from './projectsStore'
import {restoreTrainingTasks,trainingId,trainingName} from '../content/training-project.mjs'

function reorder(list,idx,delta){
  const to=idx+delta
  if(to<0||to>=list.length)return list
  const next=[...list]
  const [item]=next.splice(idx,1)
  next.splice(to,0,item)
  return next
}

export default function DomainBlueprint({close}){
  const {view,go,goLab,goLesson,tell}=useNavigation()
  const {data,refresh}=useCatalog()
  const {projects,active:bp,selectProject,createProject,updateActive,deleteProject}=useProjects()

  const training=bp.id===trainingId
  const restored=useMemo(()=>training?restoreTrainingTasks(bp.plan):[],[training,bp.plan])
  const missing=restored.length-bp.plan.length
  const [tab,setTab]=useState('setup') // mobile: setup | mentor
  const [modTab,setModTab]=useState(training||bp.projectHome?'plan':'profile') // profile | experiments | plan | sources | interviews | lessons
  const [showRules,setShowRules]=useState(false)

  // Project create form
  const [creating,setCreating]=useState(false)
  const [draftTpl,setDraftTpl]=useState('blank')
  const [draftName,setDraftName]=useState('')
  const [draftFocus,setDraftFocus]=useState('')

  // Search filter per CRUD list
  const [searchQ,setSearchQ]=useState('')

  // Plan CRUD state
  const [newPhase,setNewPhase]=useState('阶段 1')
  const [newTitle,setNewTitle]=useState('')
  const [newDeliv,setNewDeliv]=useState('')
  const [editPlanId,setEditPlanId]=useState('')
  const [editPlanForm,setEditPlanForm]=useState({phase:'',title:'',deliverable:''})

  // Experiment CRUD state
  const [expName,setExpName]=useState('')
  const [expObj,setExpObj]=useState('')
  const [expCmd,setExpCmd]=useState('')
  const [expMetrics,setExpMetrics]=useState('')
  const [editExpId,setEditExpId]=useState('')
  const [editExpForm,setEditExpForm]=useState({name:'',objective:'',cmd:'',metrics:''})

  // Source CRUD state
  const [srcEditorOpen,setSrcEditorOpen]=useState(false)
  const [editSrcId,setEditSrcId]=useState('')
  const [srcForm,setSrcForm]=useState({filename:'core_kernel.hpp',language:'cpp',title:'',summary:'',code:'',secTitle:'',secDetail:'',secQ:'',secAnswer:''})

  // Interview CRUD state
  const [ivEditorOpen,setIvEditorOpen]=useState(false)
  const [editIvId,setEditIvId]=useState('')
  const [ivForm,setIvForm]=useState({title:'',q:'',p1:'',p2:'',p3:'',followup:'',why:''})

  // Lesson link picker
  const [linkLessonId,setLinkLessonId]=useState('')

  // Paste / direct JSON or checklist import
  const [pasteOpen,setPasteOpen]=useState(false)
  const [pasteText,setPasteText]=useState('')

  // Direct AI apply pipeline
  const [preset,setPreset]=useState(null)
  const [mentorProject,openMentor]=useState(null)
  const [autoApply,setAutoApply]=useState(!bp.projectHome)
  const pendingMode=useRef('update')
  const [detected,setDetected]=useState(null)
  const [appliedInfo,setAppliedInfo]=useState(null)
  const [lessonState,setLessonState]=useState(null)
  const [installingLesson,setInstallingLesson]=useState(false)

  const patch=part=>updateActive(part)
  const experiments=bp.experiments||[]
  const sources=bp.sources||[]
  const interviews=bp.interviews||[]
  const lessonIds=bp.lessonIds||[]
  const q=searchQ.trim().toLowerCase()

  const restoreProject=()=>{
    if(!registerTrainingProject(true,true))return tell('无法添加项目，请检查浏览器存储。','warn')
    setModTab('plan');setSearchQ('');setPreset(null);setAppliedInfo(null)
    tell('已重新添加默认日程。本机保存的练习记录仍可查看。')
  }
  const restoreDays=()=>{
    if(restored.length>40)return tell('项目最多放 40 条任务。请先腾出 '+(restored.length-40)+' 个位置。','warn')
    patch({plan:restored})
    setSearchQ('')
    tell('已补回 '+missing+' 个练习。已有任务和勾选已保留。')
  }

  const applyTemplate=id=>{
    const base=makeDefaultBlueprint(id)
    updateActive({
      projectHome:false,templateId:base.templateId,name:base.name,field:base.field,focus:base.focus,
      stack:base.stack,hardware:base.hardware,background:base.background,
      goal:base.goal,weeks:base.weeks,dailyMins:base.dailyMins,
      plan:base.plan,experiments:base.experiments,sources:base.sources,interviews:base.interviews
    })
    setPreset(null)
    const t=DOMAIN_TEMPLATES.find(d=>d.id===id)
    tell('已切换当前项目为「'+(t?.short||id)+'」工科模板（含阶段计划、实验、源码与面试题）。')
  }

  const handleCreate=e=>{
    e.preventDefault()
    const created=draftTpl==='blank'
      ?createProject('custom',draftName,blankFields(draftName.trim()||'我的项目',draftFocus))
      :createProject(draftTpl,draftName,draftFocus.trim()?{focus:draftFocus.trim()}:{})
    setDraftName('');setDraftFocus('');setCreating(false)
    setPreset(null);setDetected(null);setAppliedInfo(null)
    tell('已新建并切换到研究项目「'+created.name+'」。')
  }

  // --- Plan CRUD ---
  const toggleTask=id=>patch({plan:bp.plan.map(item=>item.id===id?{...item,done:!item.done}:item)})
  const removeTask=id=>patch({plan:bp.plan.filter(item=>item.id!==id)})
  const moveTask=(idx,d)=>patch({plan:reorder(bp.plan,idx,d)})
  const addTask=e=>{
    e.preventDefault()
    if(!newTitle.trim()||bp.plan.length>=40)return
    patch({plan:[...bp.plan,{id:'m_'+Date.now(),phase:newPhase.trim()||'自定义',title:newTitle.trim(),deliverable:newDeliv.trim(),done:false}]})
    setNewTitle('');setNewDeliv('')
  }
  const startEditPlan=item=>{setEditPlanId(item.id);setEditPlanForm({phase:item.phase,title:item.title,deliverable:item.deliverable||''})}
  const saveEditPlan=e=>{
    e.preventDefault()
    if(!editPlanForm.title.trim())return
    patch({plan:bp.plan.map(item=>item.id===editPlanId?{...item,phase:editPlanForm.phase.trim()||'阶段',title:editPlanForm.title.trim(),deliverable:editPlanForm.deliverable.trim()}:item)})
    setEditPlanId('');tell('已更新阶段任务。')
  }

  // --- Experiment CRUD ---
  const toggleExp=id=>patch({experiments:experiments.map(item=>item.id===id?{...item,status:item.status==='done'?'todo':'done'}:item)})
  const removeExp=id=>patch({experiments:experiments.filter(item=>item.id!==id)})
  const moveExp=(idx,d)=>patch({experiments:reorder(experiments,idx,d)})
  const addExperiment=e=>{
    e.preventDefault()
    const item=normalizeExperiment({name:expName,objective:expObj,cmd:expCmd,metrics:expMetrics})
    if(!item)return
    patch({experiments:[...experiments,item]})
    setExpName('');setExpObj('');setExpCmd('');setExpMetrics('')
    tell('已添加到完整实验计划：'+item.name)
  }
  const startEditExp=exp=>{setEditExpId(exp.id);setEditExpForm({name:exp.name,objective:exp.objective||'',cmd:exp.cmd||'',metrics:exp.metrics||''})}
  const saveEditExp=e=>{
    e.preventDefault()
    if(!editExpForm.name.trim())return
    patch({experiments:experiments.map(item=>item.id===editExpId?{...item,name:editExpForm.name.trim(),objective:editExpForm.objective.trim(),cmd:editExpForm.cmd.trim(),metrics:editExpForm.metrics.trim()}:item)})
    setEditExpId('');tell('已更新实验项。')
  }
  const runExpInBench=exp=>{
    if(exp.cmd)updateActive({runner:{...bp.runner,runCmd:exp.cmd}})
    close();goLab('bench')
    tell(exp.cmd?'已进入实验台并载入命令：'+exp.cmd:'已进入项目实验台。')
  }

  // --- Source CRUD ---
  const openNewSource=()=>{
    setEditSrcId('')
    setSrcForm({filename:'core_kernel.hpp',language:'cpp',title:'',summary:'',code:'',secTitle:'',secDetail:'',secQ:'',secAnswer:''})
    setSrcEditorOpen(true)
  }
  const openEditSource=doc=>{
    const s0=doc.sections?.[0]||{}
    setEditSrcId(doc.id)
    setSrcForm({
      filename:doc.filename||'module.hpp',language:doc.language||'cpp',title:doc.title||'',summary:doc.summary||'',
      code:doc.code||'',secTitle:s0.title||'',secDetail:s0.detail||'',secQ:s0.q||'',secAnswer:s0.answer||''
    })
    setSrcEditorOpen(true)
  }
  const saveSourceDoc=e=>{
    e.preventDefault()
    const lines=Math.max(1,(srcForm.code||'').split('\n').length)
    const existing=sources.find(s=>s.id===editSrcId)
    const sections=existing?.sections?.length>1
      ?existing.sections.map((s,idx)=>idx===0?{...s,title:srcForm.secTitle.trim()||s.title,detail:srcForm.secDetail.trim()||s.detail,q:srcForm.secQ.trim(),answer:srcForm.secAnswer.trim()}:s)
      :[{id:'sec_'+Date.now(),group:'核心导读',title:srcForm.secTitle.trim()||srcForm.title.trim()||'核心逻辑',a:1,b:Math.min(lines,40),shape:'',detail:srcForm.secDetail.trim()||srcForm.summary.trim()||'精读本段代码的核心原理与边界条件。',q:srcForm.secQ.trim(),answer:srcForm.secAnswer.trim()}]
    const doc=normalizeSourceDoc({id:editSrcId||undefined,filename:srcForm.filename,language:srcForm.language,title:srcForm.title||srcForm.filename,summary:srcForm.summary,code:srcForm.code,sections})
    if(!doc)return
    const next=editSrcId?sources.map(s=>s.id===editSrcId?doc:s):[...sources,doc]
    patch({sources:next})
    setSrcEditorOpen(false);setEditSrcId('')
    tell(editSrcId?'已更新源码精读文档，切换到「源码精读」即可查看。':'已新增源码精读文档，切换到「源码精读」即可查看。')
  }
  const removeSourceDoc=id=>{patch({sources:sources.filter(s=>s.id!==id)});tell('已删除该源码精读文档。')}

  // --- Interview CRUD ---
  const openNewInterview=()=>{
    setEditIvId('')
    setIvForm({title:'',q:'',p1:'',p2:'',p3:'',followup:'',why:''})
    setIvEditorOpen(true)
  }
  const openEditInterview=card=>{
    setEditIvId(card.id)
    setIvForm({
      title:card.title||'',q:card.q||'',
      p1:card.points?.[0]||'',p2:card.points?.[1]||'',p3:card.points?.[2]||'',
      followup:card.followup||'',why:card.why||''
    })
    setIvEditorOpen(true)
  }
  const saveInterviewCard=e=>{
    e.preventDefault()
    const card=normalizeInterviewCard({
      id:editIvId||undefined,title:ivForm.title,q:ivForm.q,
      points:[ivForm.p1,ivForm.p2,ivForm.p3].filter(Boolean),
      followup:ivForm.followup,why:ivForm.why
    })
    if(!card)return
    const next=editIvId?interviews.map(c=>c.id===editIvId?card:c):[...interviews,card]
    patch({interviews:next})
    setIvEditorOpen(false);setEditIvId('')
    tell(editIvId?'已更新项目面试题，切换到「面试训练」即可练习。':'已新增项目面试题，切换到「面试训练」即可练习。')
  }
  const removeInterviewCard=id=>{patch({interviews:interviews.filter(c=>c.id!==id)});tell('已删除该面试题。')}

  // --- Project Lessons CRUD ---
  const projectLessons=useMemo(()=>lessonIds.map(id=>data.lessons.find(l=>l.id===id)).filter(Boolean),[lessonIds,data.lessons])
  const availableToLink=useMemo(()=>data.lessons.filter(l=>!lessonIds.includes(l.id)),[data.lessons,lessonIds])
  const unlinkLesson=id=>{patch({lessonIds:lessonIds.filter(x=>x!==id)});tell('已从当前项目题单移除（课程本身仍保留）。')}
  const deletePersonalLesson=async id=>{
    try{
      await api('delete-lesson',{id})
      await refresh(true)
      patch({lessonIds:lessonIds.filter(x=>x!==id)})
      tell('已彻底删除该自建实训题并刷新课程列表。')
    }catch(e){tell(e.message,'warn')}
  }

  // --- Direct Apply Parsed AI / JSON ---
  const applyParsed=(parsed,mode='update')=>{
    if(!parsed)return false
    const projSpec=parsed.project||{}
    const nextPlan=parsed.plan?.length?parsed.plan:(projSpec.plan||[])
    const nextExps=parsed.experiments?.length?parsed.experiments:(projSpec.experiments||[])
    const nextSources=parsed.sources?.length?parsed.sources:(projSpec.sources||[])
    const nextInterviews=parsed.interviews?.length?parsed.interviews:(projSpec.interviews||[])

    if(mode==='create'){
      const prevId=bp.id
      const created=createProject('custom',projSpec.name||'AI 新研究项目',{
        ...projSpec,
        ...(nextPlan.length?{plan:nextPlan}:{}),
        ...(nextExps.length?{experiments:nextExps}:{}),
        ...(nextSources.length?{sources:nextSources}:{}),
        ...(nextInterviews.length?{interviews:nextInterviews}:{})
      })
      const msg=`已直接新建项目「${created.name}」（${created.plan.length} 任务 · ${(created.experiments||[]).length} 实验 · ${(created.sources||[]).length} 源码 · ${(created.interviews||[]).length} 面试题），全站已同步！`
      setAppliedInfo({msg,undo:()=>{deleteProject(created.id);selectProject(prevId);setAppliedInfo(null);tell('已撤销新建项目。')}})
      tell(msg)
      return true
    }

    const prevSnapshot={
      name:bp.name,field:bp.field,focus:bp.focus,stack:bp.stack,hardware:bp.hardware,
      background:bp.background,goal:bp.goal,weeks:bp.weeks,dailyMins:bp.dailyMins,
      plan:bp.plan,experiments,sources,interviews
    }
    if(mode==='append'){
      updateActive({
        ...(nextPlan.length?{plan:[...bp.plan,...nextPlan]}:{}),
        ...(nextExps.length?{experiments:[...experiments,...nextExps]}:{}),
        ...(nextSources.length?{sources:[...sources,...nextSources]}:{}),
        ...(nextInterviews.length?{interviews:[...interviews,...nextInterviews]}:{})
      })
      const msg=`已向当前项目追加：${nextPlan.length} 任务 · ${nextExps.length} 实验 · ${nextSources.length} 源码 · ${nextInterviews.length} 面试题！`
      setAppliedInfo({msg,undo:()=>{updateActive(prevSnapshot);setAppliedInfo(null);tell('已撤销追加。')}})
      tell(msg)
      return true
    }

    updateActive({
      ...(projSpec.name?{name:projSpec.name}:{}),
      ...(projSpec.field?{field:projSpec.field}:{}),
      ...(projSpec.focus?{focus:projSpec.focus}:{}),
      ...(projSpec.stack?{stack:projSpec.stack}:{}),
      ...(projSpec.hardware?{hardware:projSpec.hardware}:{}),
      ...(projSpec.background?{background:projSpec.background}:{}),
      ...(projSpec.goal?{goal:projSpec.goal}:{}),
      ...(projSpec.weeks?{weeks:projSpec.weeks}:{}),
      ...(projSpec.dailyMins?{dailyMins:projSpec.dailyMins}:{}),
      ...(nextPlan.length?{plan:nextPlan}:{}),
      ...(nextExps.length?{experiments:nextExps}:{}),
      ...(nextSources.length?{sources:nextSources}:{}),
      ...(nextInterviews.length?{interviews:nextInterviews}:{})
    })
    const msg=`已直接更新当前项目全套内容（${nextPlan.length||bp.plan.length} 任务 · ${nextExps.length||experiments.length} 实验 · ${nextSources.length||sources.length} 源码 · ${nextInterviews.length||interviews.length} 面试题），全站已同步！`
    setAppliedInfo({msg,undo:()=>{updateActive(prevSnapshot);setAppliedInfo(null);tell('已撤销并恢复原项目内容。')}})
    tell(msg)
    return true
  }

  const verifyLessonRaw=async raw=>{
    if(!raw)return
    setLessonState({status:'checking',draft:null,err:'',raw})
    try{
      const checked=await api('draft',{mode:'import',raw})
      setLessonState({status:'ready',draft:checked,err:'',raw})
      tell(`新实训题「${checked.title}」已通过本地 Clang 核验（${checked.passed}/${checked.total}），可一键加入实训台！`)
    }catch(e){
      setLessonState({status:'error',draft:null,err:e.message,raw})
    }
  }

  const installVerifiedLesson=async()=>{
    if(!lessonState?.draft?.key||installingLesson)return
    setInstallingLesson(true)
    try{
      const r=await api('accept',{key:lessonState.draft.key})
      await refresh(true)
      patch({lessonIds:[...new Set([...lessonIds,r.id])]})
      setLessonState(null)
      close()
      await goLesson(r.id)
      tell(`已将「${lessonState.draft.title}」加入实训台与本项目题单并为你打开！`)
    }catch(e){
      tell(e.message,'warn')
    }finally{
      setInstallingLesson(false)
    }
  }

  const handleAiReply=text=>{
    const parsed=parseBlueprintReply(text)
    if(!parsed)return
    setDetected(parsed)
    if(parsed.lessonRaw)verifyLessonRaw(parsed.lessonRaw)
    if(autoApply&&(parsed.project||parsed.plan?.length||parsed.experiments?.length||parsed.sources?.length||parsed.interviews?.length)){
      applyParsed(parsed,pendingMode.current==='create'?'create':'update')
    }
  }

  const handleLatestReply=text=>{
    const parsed=parseBlueprintReply(text)
    if(parsed&&!detected)setDetected(parsed)
  }

  const importPasted=mode=>{
    const parsed=parseBlueprintReply(pasteText)
    if(!parsed){tell('未识别到合法的项目 JSON、实验计划或 `- [ ]` 列表，请检查格式。','warn');return}
    if(parsed.lessonRaw){verifyLessonRaw(parsed.lessonRaw);setPasteOpen(false);setPasteText('');return}
    applyParsed(parsed,mode)
    setPasteText('');setPasteOpen(false)
  }

  const context=useMemo(()=>buildBlueprintContext(bp),[bp])
  const markdown=useMemo(()=>buildBlueprintMarkdown(bp),[bp])
  const doneCount=bp.plan.filter(p=>p.done).length
  const pct=bp.plan.length?Math.round(doneCount*100/bp.plan.length):0

  const launchTask=task=>{
    openMentor(bp.id)
    pendingMode.current=task.applyMode||'update'
    setPreset(p=>({seq:(p?.seq||0)+1,text:task.prompt(bp),attach:true}))
    setTab('mentor')
    if(!autoApply)return tell('已载入指令。发送前请核对附加材料，收到回复后可自行决定是否应用。')
    tell(`已载入「${task.label}」指令，点击发送后将自动${task.applyMode==='create'?'新建项目并同步全站':task.applyMode==='lesson'?'本地编译核验并加入实训台':'更新当前项目全套内容'}。`)
  }

  const hasApplyable=Boolean(detected&&(detected.project||detected.plan?.length||detected.experiments?.length||detected.sources?.length||detected.interviews?.length))

  const filteredPlan=bp.plan.filter(x=>!q||[x.phase,x.title,x.deliverable].join(' ').toLowerCase().includes(q))
  const filteredExps=experiments.filter(x=>!q||[x.name,x.objective,x.cmd,x.metrics].join(' ').toLowerCase().includes(q))
  const filteredSources=sources.filter(x=>!q||[x.filename,x.title,x.summary,x.code].join(' ').toLowerCase().includes(q))
  const filteredInterviews=interviews.filter(x=>!q||[x.title,x.q,...(x.points||[])].join(' ').toLowerCase().includes(q))

  return <Modal width="1260px" title="多项目研究方向与全站联动工作台" icon={Compass} onClose={close} foot={<>
    <Btn icon={FlaskConical} look="soft" onClick={()=>{close();goLab('bench')}}>进入实验台</Btn>
    <Btn icon={BookOpen} look="outline" onClick={()=>{close();go('source')}}>去源码精读</Btn>
    <Btn icon={MessageSquare} look="outline" onClick={()=>{close();go('interview')}}>去面试训练</Btn>
    <Btn icon={Download} look="outline" onClick={()=>{saveDownload('EdgeLab-研究蓝图-'+(bp.templateId||'custom')+'.md',markdown,'text/markdown');tell('已导出当前研究蓝图 Markdown。')}}>导出 .md</Btn>
    <CopyButton look="outline" text={markdown} label="复制蓝图"/>
    <div className="push"/>
    <Btn look="primary" onClick={close}>完成</Btn>
  </>}>
    {/* Clear 4-Step Workflow Order + Collapsible Generation Rules */}
    <div className="bpGuideBar" data-testid="bp-guide-bar">
      {training?<span>调序后笔记会跟着任务移动。修改每日时长请打开「方向画像」。勾选表示自评完成。</span>:<div className="bpSteps">
        <span className="bpStep"><i>1</i>选 / 建项目</span>
        <em>→</em>
        <span className="bpStep"><i>2</i>右侧 AI 生成全套四件套</span>
        <em>→</em>
        <span className="bpStep"><i>3</i>中间 6 栏增删改查微调</span>
        <em>→</em>
        <span className="bpStep"><i>4</i>实训 / 源码 / 实验 / 面试全站联动</span>
      </div>}
      <div className="push"/>
      <Btn data-testid="bp-toggle-rules" size={12} className="mini" look={showRules?'soft':'outline'} icon={HelpCircle} onClick={()=>setShowRules(v=>!v)}>
        {showRules?'收起规则说明':'查看生成规则与顺序'}
      </Btn>
    </div>

    {showRules&&<div className="bpRulesPanel" data-testid="bp-rules-panel">
      <div>
        <b>如何从零进入一个新研究方向（推荐顺序）</b>
        <ol>
          <li><b>步骤 1 · 创建新方向：</b>点左侧「<b>新建项目</b>」填方向名称（或直接点右侧「<b>AI 建新项目全套</b>」让模型自动建项）。每个项目完全独立，互不覆盖。</li>
          <li><b>步骤 2 · 自动生成四件套：</b>在右侧勾选「<b>回复后自动写入页面</b>」，发送后模型返回的 <code>edgelab-project</code> JSON 会一次性填充：<b>阶段计划 + 完整实验计划 + 源码精读文件 + 面试题库</b>。</li>
          <li><b>步骤 3 · 生成可编译实训题：</b>点「<b>生成并添加实训题</b>」，系统自动用本地 WASM Clang 编译核验 6–24 组用例，通过后一键加入「实训台」课程目录与本项目题单。</li>
          <li><b>步骤 4 · 随时增删改查与联动：</b>中间 6 个标签页均支持<b>新增、编辑、删除、搜索与上下调序</b>；切到任意项目后，全站的<b>实训台、源码精读、实验台、面试训练</b>都会同步切换为当前项目内容（内置默认课程/源码随时可切回）。</li>
        </ol>
      </div>
      <div className="bpRulesMeta">
        <b>自动写入格式规则</b>
        <small>• <code>```edgelab-project</code>：自动解析 <code>name / field / focus / plan[] / experiments[] / sources[] / interviews[]</code>。</small>
        <small>• <code>```edgelab-lesson</code>：C++17 单题（1–6 个 int/double 标量参数、5 段原理、6–24 组用例），本地 Clang 核验通过才允许入库。</small>
        <small>• 安全隔离：只修改个人本地项目与自建拓展题，内置默认课程与源码受保护，所有 AI 自动应用均支持一键「撤销」。</small>
      </div>
    </div>}

    <div data-testid="blueprint-studio" className={cx('bpStudio withProjects',tab==='mentor'?'showMentor':'showSetup')}>
      <div className="bpMobileTabs" role="tablist" aria-label="视图切换">
        <button type="button" role="tab" aria-selected={tab==='setup'} onClick={()=>setTab('setup')}>项目内容与增删改查</button>
        <button type="button" role="tab" aria-selected={tab==='mentor'} onClick={()=>{setTab('mentor');openMentor(bp.id)}}>AI 直连建项与重构</button>
      </div>

      {/* Column 1: Multi-Project Rail */}
      <aside className="bpProjectRail" data-testid="bp-project-rail">
        <div className="bpRailHead">
          <b>全部项目（{projects.length}）</b>
          <Btn data-testid="bp-new-project" icon={FolderPlus} className="mini" look="primary" onClick={()=>setCreating(v=>!v)}>新建项目</Btn>
        </div>

        {view==='learn'&&!projects.some(p=>p.id===trainingId)&&
          <Btn data-testid="training-restore-project" icon={RotateCcw} className="mini" look="soft"
            title={'重新添加「'+trainingName+'」的默认日程。本机记录保留，任务改动和勾选无法恢复。'}
            onClick={restoreProject}>{bp.projectHome?'添加 30 天端侧示例':'重新添加 30 天实战'}</Btn>}

        {creating&&<form className="bpNewBox" data-testid="bp-create-form" onSubmit={handleCreate}>
          <select aria-label="新项目工科模板" value={draftTpl} onChange={e=>setDraftTpl(e.target.value)}>
            <option value="blank">空白项目 · 不添加示例</option>
            <option value="custom">通用工科示例 · 4 项任务与 2 个实验</option>
            {DOMAIN_TEMPLATES.filter(t=>t.id!=='custom').map(t=><option key={t.id} value={t.id}>{t.short} · {t.field}</option>)}
          </select>
          <input data-testid="bp-new-name" type="text" placeholder="新项目 / 新研究方向名称" value={draftName} onChange={e=>setDraftName(e.target.value)}/>
          <input data-testid="bp-new-focus" type="text" placeholder="一句话核心研究痛点（可选）" value={draftFocus} onChange={e=>setDraftFocus(e.target.value)}/>
          <div className="row">
            <Btn className="mini" onClick={()=>setCreating(false)}>取消</Btn>
            <div className="push"/>
            <Btn type="submit" className="mini" look="primary">立即创建并进入</Btn>
          </div>
        </form>}

        <div className="bpProjectList scroll">
          {projects.map(p=>{
            const done=p.plan.filter(x=>x.done).length
            const active=p.id===bp.id
            return <div key={p.id} className={cx('bpProjItem',active&&'active')}>
              <button type="button" className="bpProjSelect" onClick={()=>{selectProject(p.id);setPreset(null);setAppliedInfo(null)}}>
                <b>{p.name||'未命名项目'}</b>
                <small>{done}/{p.plan.length} 任务 · {(p.experiments||[]).length} 实验 · {(p.sources||[]).length} 源码 · {(p.interviews||[]).length} 面试</small>
                <span className="bpEnvPill">{p.runner?.mode==='ssh'?'SSH: '+(p.runner.sshHost||'工作站'):'本机环境'}</span>
              </button>
              {projects.length>1&&<button type="button" className="bpDel" title="删除此项目" aria-label={'删除项目 '+p.name} onClick={()=>deleteProject(p.id)}>
                <Trash2 size={13}/>
              </button>}
            </div>
          })}
        </div>
      </aside>

      {/* Column 2: 6-Module Tabbed Full CRUD Workspace */}
      <section className="bpLeft">
        {appliedInfo&&<div className="bpAppliedBanner" data-testid="bp-applied-banner" role="status">
          <CheckCircle2 size={15}/>
          <span>{appliedInfo.msg}</span>
          <div className="push"/>
          {appliedInfo.undo&&<Btn size={12} className="mini" look="outline" icon={Undo2} onClick={appliedInfo.undo}>撤销</Btn>}
          <Btn size={12} className="mini" look="primary" icon={FlaskConical} onClick={()=>{close();goLab('bench')}}>去实验台</Btn>
        </div>}

        <div className="bpModBar">
          <div className="bpModTabs" role="tablist" aria-label="项目内容分栏">
            {[
              ['profile','方向画像'],
              ['experiments',`实验计划 (${experiments.length})`],
              ['plan',`阶段任务 (${bp.plan.length})`],
              ['sources',`源码精读 (${sources.length})`],
              ['interviews',`面试题库 (${interviews.length})`],
              ['lessons',`实训题 (${projectLessons.length})`]
            ].map(([id,label])=><button key={id} type="button" role="tab" data-testid={'bp-mod-'+id}
              aria-selected={modTab===id} className={cx(modTab===id&&'active')}
              onClick={()=>{setModTab(id);setSearchQ('')}}>{label}</button>)}
          </div>
          <Btn data-testid="bp-open-paste" size={12} icon={ListPlus} className="mini" look="outline" onClick={()=>setPasteOpen(v=>!v)}>导入 JSON</Btn>
        </div>

        {pasteOpen&&<div className="bpPasteBox" data-testid="bp-paste-box">
          <textarea data-testid="bp-paste-input" rows={4} placeholder="粘贴 edgelab-project JSON（含 plan / experiments / sources / interviews）、edgelab-lesson JSON 或 Markdown 清单…"
            value={pasteText} onChange={e=>setPasteText(e.target.value)}/>
          <div className="row">
            <small>自动识别四件套 JSON / 实训题 JSON / 清单</small>
            <div className="push"/>
            <Btn className="mini" onClick={()=>setPasteOpen(false)}>取消</Btn>
            <Btn data-testid="bp-import-new" className="mini" look="outline" onClick={()=>importPasted('create')}>建为新项目</Btn>
            <Btn data-testid="bp-import-update" className="mini" look="primary" onClick={()=>importPasted('update')}>写入当前项目</Btn>
          </div>
        </div>}

        <div className="bpModBody scroll">
          {/* TAB 1: Profile */}
          {modTab==='profile'&&<>
            {training?<div className="bpSection">
              <div className="bpSecHead"><b>项目日程</b><small>修改每日投入时长会同步分配四段练习时间。可在「阶段任务」中调整顺序或补回缺少的练习。</small></div>
            </div>:<div className="bpSection">
              <div className="bpSecHead">
                <b>快速套用工科模板</b>
                <small>会同步加载该方向的默认计划、实验、源码与面试题</small>
              </div>
              <div className="bpTemplates" role="group" aria-label="工科方向模板">
                {DOMAIN_TEMPLATES.map(t=><button key={t.id} type="button" data-testid={'bp-tpl-'+t.id}
                  className={cx(bp.templateId===t.id&&'active')} aria-pressed={bp.templateId===t.id}
                  onClick={()=>applyTemplate(t.id)}>{t.short}</button>)}
              </div>
            </div>}

            <div className="bpSection bpFormGrid">
              <label className="bpField span2">
                <span>研究方向 / 项目名称</span>
                <input data-testid="bp-name" type="text" placeholder="例如：云边协同与端侧推理加速 / 视觉 SLAM / 嵌入式 RTOS"
                  value={bp.name} onChange={e=>patch({name:e.target.value})}/>
              </label>
              <label className="bpField">
                <span>所属工科领域</span>
                <input type="text" placeholder="例如：控制工程 / 电子信息 / 计算机"
                  value={bp.field} onChange={e=>patch({field:e.target.value})}/>
              </label>
              <label className="bpField">
                <span>目标导向（可自选或自由输入）</span>
                <input data-testid="bp-goal" type="text" list="bp-goal-presets" aria-label="目标导向"
                  placeholder="如：TMC 投稿 + 研一下实习 / 毕业论文"
                  value={GOALS.find(g=>g.id===bp.goal)?.label||bp.goal||''}
                  onChange={e=>patch({goal:e.target.value})}/>
                <datalist id="bp-goal-presets">
                  {GOALS.map(g=><option key={g.id} value={g.label}/>)}
                </datalist>
              </label>
              <label className="bpField span2">
                <span>细分课题 / 论文或工程痛点</span>
                <textarea rows={2} placeholder="写下你想攻克的算法、算子、系统瓶颈或论文复现点…"
                  value={bp.focus} onChange={e=>patch({focus:e.target.value})}/>
              </label>
              <label className="bpField">
                <span>技术栈与工具链</span>
                <input type="text" placeholder="C++17, CUDA, ROS2, MATLAB, FPGA..."
                  value={bp.stack} onChange={e=>patch({stack:e.target.value})}/>
              </label>
              <label className="bpField">
                <span>可用硬件环境</span>
                <input type="text" placeholder="RTX 4090 / L20 / Jetson / 仅 CPU"
                  value={bp.hardware} onChange={e=>patch({hardware:e.target.value})}/>
              </label>
              <label className="bpField span2">
                <span>当前基础与薄弱项</span>
                <input type="text" placeholder="例如：C++ 模板和指针生疏、缺少实测性能分析经验"
                  value={bp.background} onChange={e=>patch({background:e.target.value})}/>
              </label>
              <div className="bpField">
                <span>计划周期（可自定义周数）</span>
                <div className="bpNumRow">
                  <input data-testid="bp-weeks" type="number" min="1" max="200" aria-label="计划周期（周）"
                    value={bp.weeks} onChange={e=>patch({weeks:Math.max(1,Math.min(200,Number(e.target.value)||1))})}/>
                  <em>周</em>
                  <div className="bpQuickNums">
                    {WEEKS_OPTIONS.map(w=><button key={w} type="button" className={cx(bp.weeks===w&&'active')} onClick={()=>patch({weeks:w})}>{w}</button>)}
                  </div>
                </div>
              </div>
              <div className="bpField">
                <span>每日投入时长（可自定义分钟）</span>
                <div className="bpNumRow">
                  <input data-testid="bp-daily-mins" type="number" min="5" max="960" step="5" aria-label="每日投入时长（分钟）"
                    value={bp.dailyMins} onChange={e=>patch({dailyMins:Math.max(5,Math.min(960,Number(e.target.value)||30))})}/>
                  <em>分钟</em>
                  <div className="bpQuickNums">
                    {DAILY_OPTIONS.map(m=><button key={m} type="button" className={cx(bp.dailyMins===m&&'active')} onClick={()=>patch({dailyMins:m})}>{m}</button>)}
                  </div>
                </div>
              </div>
            </div>
          </>}

          {/* TAB 2: Complete Experiment Plan (Full CRUD + Reorder + Search) */}
          {modTab==='experiments'&&<div className="bpSection">
            <div className="bpCrudHead">
              <label className="bpSearchIn"><Search size={13}/><input data-testid="bp-exp-search" type="search" placeholder="搜索实验名称、命令或指标…" value={searchQ} onChange={e=>setSearchQ(e.target.value)}/></label>
              <Btn size={12} className="mini" icon={FlaskConical} look="soft" onClick={()=>{close();goLab('bench')}}>进入实验台</Btn>
            </div>
            <div className="bpExpList" data-testid="bp-exp-list">
              {filteredExps.length?filteredExps.map((exp,idx)=><div key={exp.id} className={cx('bpExpCard',exp.status==='done'&&'done')}>
                {editExpId===exp.id?<form className="bpInlineEdit" onSubmit={saveEditExp}>
                  <input data-testid="bp-edit-exp-name" value={editExpForm.name} onChange={e=>setEditExpForm(f=>({...f,name:e.target.value}))} placeholder="实验名称"/>
                  <input value={editExpForm.metrics} onChange={e=>setEditExpForm(f=>({...f,metrics:e.target.value}))} placeholder="指标"/>
                  <input className="span2" value={editExpForm.objective} onChange={e=>setEditExpForm(f=>({...f,objective:e.target.value}))} placeholder="验证目标"/>
                  <input className="span2" value={editExpForm.cmd} onChange={e=>setEditExpForm(f=>({...f,cmd:e.target.value}))} placeholder="运行命令"/>
                  <div className="row span2"><div className="push"/><Btn className="mini" onClick={()=>setEditExpId('')}>取消</Btn><Btn data-testid="bp-save-exp-edit" type="submit" className="mini" look="primary">保存修改</Btn></div>
                </form>:<>
                  <button type="button" className="bpCheck" aria-pressed={exp.status==='done'} onClick={()=>toggleExp(exp.id)}>{exp.status==='done'&&<Check size={12}/>}</button>
                  <div className="bpExpBody">
                    <div className="bpExpHead"><b>{exp.name}</b>{exp.metrics&&<span className="bpMetricPill">{exp.metrics}</span>}</div>
                    {exp.objective&&<small>{exp.objective}</small>}
                    {exp.cmd&&<code className="bpExpCmd">$ {exp.cmd}</code>}
                  </div>
                  <div className="bpExpActions">
                    {!q&&<>
                      <button type="button" className="bpIconAct" title="上移" disabled={idx===0} onClick={()=>moveExp(idx,-1)}><ArrowUp size={12}/></button>
                      <button type="button" className="bpIconAct" title="下移" disabled={idx===experiments.length-1} onClick={()=>moveExp(idx,1)}><ArrowDown size={12}/></button>
                    </>}
                    <button type="button" data-testid={'bp-edit-exp-'+idx} className="bpIconAct" title="编辑此实验" onClick={()=>startEditExp(exp)}><Pencil size={12}/></button>
                    <Btn size={12} className="mini" look="soft" icon={Play} title="在实验台运行" onClick={()=>runExpInBench(exp)}>运行</Btn>
                    <button type="button" className="bpDel" title="删除此实验" onClick={()=>removeExp(exp.id)}><Trash2 size={13}/></button>
                  </div>
                </>}
              </div>):<div className="bpEmptyMini">{q?'未搜到匹配的实验。':'暂无实验项：可在下方新增，或点右侧「重构当前项目全套」由 AI 生成。'}</div>}
            </div>
            <form className="bpExpAddForm" onSubmit={addExperiment}>
              <input data-testid="bp-exp-name" type="text" placeholder="新增实验名称，如：CUDA Graph 延迟消融" value={expName} onChange={e=>setExpName(e.target.value)}/>
              <input data-testid="bp-exp-metrics" type="text" placeholder="核心指标，如：P50_ms, VRAM_MB" value={expMetrics} onChange={e=>setExpMetrics(e.target.value)}/>
              <input data-testid="bp-exp-obj" className="span2" type="text" placeholder="验证目标 / 对照假设（选填）" value={expObj} onChange={e=>setExpObj(e.target.value)}/>
              <input data-testid="bp-exp-cmd" className="span2" type="text" placeholder="实验终端命令（选填），如：python eval.py --use-graph 1" value={expCmd} onChange={e=>setExpCmd(e.target.value)}/>
              <div className="row span2"><div className="push"/><Btn data-testid="bp-exp-add" type="submit" icon={Plus} look="primary" className="mini" disabled={!expName.trim()}>添加实验项</Btn></div>
            </form>
          </div>}

          {/* TAB 3: Phase Study Plan (Full CRUD + Reorder + Search) */}
          {modTab==='plan'&&<div className="bpSection">
            <div className="bpCrudHead">
              <label className="bpSearchIn"><Search size={13}/><input type="search" placeholder="搜索阶段任务或交付物…" value={searchQ} onChange={e=>setSearchQ(e.target.value)}/></label>
              <span className="bpProgressBadge">{doneCount}/{bp.plan.length} · {pct}%</span>
              {training?(missing>0&&<Btn size={12} data-testid="training-restore-days" icon={RotateCcw} className="mini"
                title="找回移除的练习，保留现有任务的改动和相对顺序" onClick={restoreDays}>补回 {missing} 个练习</Btn>)
                :<Btn size={12} icon={RotateCcw} className="mini" title="恢复当前模板默认" onClick={()=>applyTemplate(bp.templateId)}>重置模板</Btn>}
            </div>
            <div className="progress"><span style={{width:pct+'%'}}/></div>
            <div className="bpPlanList" data-testid="bp-plan-list">
              {filteredPlan.map((item,idx)=><div key={item.id} className={cx('bpPlanItem',item.done&&'done')}>
                {editPlanId===item.id?<form className="bpInlineEdit" onSubmit={saveEditPlan}>
                  <input value={editPlanForm.phase} onChange={e=>setEditPlanForm(f=>({...f,phase:e.target.value}))} placeholder="阶段"/>
                  <input value={editPlanForm.title} onChange={e=>setEditPlanForm(f=>({...f,title:e.target.value}))} placeholder="任务标题"/>
                  <input className="span2" value={editPlanForm.deliverable} onChange={e=>setEditPlanForm(f=>({...f,deliverable:e.target.value}))} placeholder="可核验交付物"/>
                  <div className="row span2"><div className="push"/><Btn className="mini" onClick={()=>setEditPlanId('')}>取消</Btn><Btn type="submit" className="mini" look="primary">保存</Btn></div>
                </form>:<>
                  <button type="button" className="bpCheck" aria-pressed={item.done} onClick={()=>toggleTask(item.id)}>{item.done&&<Check size={12}/>}</button>
                  <div className="bpPlanBody">
                    <div className="bpPlanMeta"><em>{item.phase}</em><b>{item.title}</b></div>
                    {item.deliverable&&<small>交付：{item.deliverable}</small>}
                  </div>
                  <div className="bpExpActions">
                    {!q&&<>
                      <button type="button" className="bpIconAct" title="上移" disabled={idx===0} onClick={()=>moveTask(idx,-1)}><ArrowUp size={12}/></button>
                      <button type="button" className="bpIconAct" title="下移" disabled={idx===bp.plan.length-1} onClick={()=>moveTask(idx,1)}><ArrowDown size={12}/></button>
                    </>}
                    <button type="button" className="bpIconAct" title="编辑" onClick={()=>startEditPlan(item)}><Pencil size={12}/></button>
                    <button type="button" className="bpDel" title="删除" onClick={()=>removeTask(item.id)}><Trash2 size={13}/></button>
                  </div>
                </>}
              </div>)}
            </div>
            <form className="bpAddForm" onSubmit={addTask}>
              <input className="bpPhaseIn" type="text" placeholder="阶段" value={newPhase} onChange={e=>setNewPhase(e.target.value)}/>
              <input className="bpTitleIn" type="text" placeholder="添加新任务，如：实现卡尔曼增益一维标量核验" value={newTitle} onChange={e=>setNewTitle(e.target.value)}/>
              <input className="bpDelivIn" type="text" placeholder="可核验交付（选填）" value={newDeliv} onChange={e=>setNewDeliv(e.target.value)}/>
              <Btn type="submit" icon={Plus} look="primary" className="mini" disabled={!newTitle.trim()||bp.plan.length>=40}>{bp.plan.length>=40?'已满 40 条':'添加'}</Btn>
            </form>
          </div>}

          {/* TAB 4: Project Source Code Walkthroughs (Full CRUD -> Syncs live to Source.jsx!) */}
          {modTab==='sources'&&<div className="bpSection">
            <div className="bpCrudHead">
              <label className="bpSearchIn"><Search size={13}/><input type="search" placeholder="搜索项目源码文件或导读…" value={searchQ} onChange={e=>setSearchQ(e.target.value)}/></label>
              <Btn data-testid="bp-src-new" size={12} className="mini" look="primary" icon={Plus} onClick={openNewSource}>新增源码</Btn>
              <Btn size={12} className="mini" look="soft" icon={BookOpen} onClick={()=>{close();go('source')}}>去源码精读</Btn>
            </div>

            {srcEditorOpen&&<form className="bpCrudForm" data-testid="bp-src-form" onSubmit={saveSourceDoc}>
              <div className="row"><b>{editSrcId?'编辑源码精读文档':'新增项目源码精读'}</b><div className="push"/><Btn size={12} className="mini square" icon={X} onClick={()=>setSrcEditorOpen(false)}/></div>
              <div className="bpFormGrid">
                <input data-testid="bp-src-filename" placeholder="文件名，如 ekf_update.hpp" value={srcForm.filename} onChange={e=>setSrcForm(f=>({...f,filename:e.target.value}))}/>
                <input data-testid="bp-src-title" placeholder="源码模块标题 *" value={srcForm.title} onChange={e=>setSrcForm(f=>({...f,title:e.target.value}))}/>
                <input className="span2" placeholder="一句话概括本模块解决什么工程问题" value={srcForm.summary} onChange={e=>setSrcForm(f=>({...f,summary:e.target.value}))}/>
                <textarea data-testid="bp-src-code" className="span2 mono" rows={6} placeholder="粘贴或编写核心源码（C++ / Python / CUDA）…" value={srcForm.code} onChange={e=>setSrcForm(f=>({...f,code:e.target.value}))}/>
                <input placeholder="导读小节标题（可选）" value={srcForm.secTitle} onChange={e=>setSrcForm(f=>({...f,secTitle:e.target.value}))}/>
                <input placeholder="自测思考题（可选）" value={srcForm.secQ} onChange={e=>setSrcForm(f=>({...f,secQ:e.target.value}))}/>
                <textarea className="span2" rows={2} placeholder="核心原理解析与边界条件" value={srcForm.secDetail} onChange={e=>setSrcForm(f=>({...f,secDetail:e.target.value}))}/>
              </div>
              <div className="row"><div className="push"/><Btn className="mini" onClick={()=>setSrcEditorOpen(false)}>取消</Btn><Btn data-testid="bp-src-save" type="submit" className="mini" look="primary" disabled={!srcForm.title.trim()&&!srcForm.code.trim()}>保存并同步到源码精读</Btn></div>
            </form>}

            <div className="bpExpList" data-testid="bp-src-list">
              {filteredSources.length?filteredSources.map(doc=><div key={doc.id} className="bpExpCard">
                <Code2 size={15} className="bpAccentIcon"/>
                <div className="bpExpBody">
                  <div className="bpExpHead"><b>{doc.title}</b><span className="bpMetricPill">{doc.filename} · {(doc.sections||[]).length} 节</span></div>
                  {doc.summary&&<small>{doc.summary}</small>}
                </div>
                <div className="bpExpActions">
                  <button type="button" className="bpIconAct" title="编辑源码" onClick={()=>openEditSource(doc)}><Pencil size={12}/></button>
                  <button type="button" className="bpDel" title="删除源码" onClick={()=>removeSourceDoc(doc.id)}><Trash2 size={13}/></button>
                </div>
              </div>):<div className="bpEmptyMini">当前项目尚未添加专属源码。点击右上「新增源码」或右侧「AI 建新项目全套」即可同步生成！</div>}
            </div>
          </div>}

          {/* TAB 5: Project Interview Bank (Full CRUD -> Syncs live to Interview.jsx!) */}
          {modTab==='interviews'&&<div className="bpSection">
            <div className="bpCrudHead">
              <label className="bpSearchIn"><Search size={13}/><input type="search" placeholder="搜索项目面试题或要点…" value={searchQ} onChange={e=>setSearchQ(e.target.value)}/></label>
              <Btn data-testid="bp-iv-new" size={12} className="mini" look="primary" icon={Plus} onClick={openNewInterview}>新增面试题</Btn>
              <Btn size={12} className="mini" look="soft" icon={MessageSquare} onClick={()=>{close();go('interview')}}>去面试训练</Btn>
            </div>

            {ivEditorOpen&&<form className="bpCrudForm" data-testid="bp-iv-form" onSubmit={saveInterviewCard}>
              <div className="row"><b>{editIvId?'编辑项目面试题':'新增项目专属面试题'}</b><div className="push"/><Btn size={12} className="mini square" icon={X} onClick={()=>setIvEditorOpen(false)}/></div>
              <div className="bpFormGrid">
                <input data-testid="bp-iv-title" className="span2" placeholder="题目标题 *，如：触觉闭环力控稳定性" value={ivForm.title} onChange={e=>setIvForm(f=>({...f,title:e.target.value}))}/>
                <textarea data-testid="bp-iv-q" className="span2" rows={2} placeholder="90 秒模拟面试提问内容 *" value={ivForm.q} onChange={e=>setIvForm(f=>({...f,q:e.target.value}))}/>
                <input placeholder="自查要点 1" value={ivForm.p1} onChange={e=>setIvForm(f=>({...f,p1:e.target.value}))}/>
                <input placeholder="自查要点 2" value={ivForm.p2} onChange={e=>setIvForm(f=>({...f,p2:e.target.value}))}/>
                <input placeholder="自查要点 3" value={ivForm.p3} onChange={e=>setIvForm(f=>({...f,p3:e.target.value}))}/>
                <input placeholder="进一步追问" value={ivForm.followup} onChange={e=>setIvForm(f=>({...f,followup:e.target.value}))}/>
                <input className="span2" placeholder="考察意图与回答建议" value={ivForm.why} onChange={e=>setIvForm(f=>({...f,why:e.target.value}))}/>
              </div>
              <div className="row"><div className="push"/><Btn className="mini" onClick={()=>setIvEditorOpen(false)}>取消</Btn><Btn data-testid="bp-iv-save" type="submit" className="mini" look="primary" disabled={!ivForm.title.trim()&&!ivForm.q.trim()}>保存并同步到面试训练</Btn></div>
            </form>}

            <div className="bpExpList" data-testid="bp-iv-list">
              {filteredInterviews.length?filteredInterviews.map(card=><div key={card.id} className="bpExpCard">
                <MessageSquare size={15} className="bpAccentIcon"/>
                <div className="bpExpBody">
                  <div className="bpExpHead"><b>{card.title}</b><span className="bpMetricPill">{(card.points||[]).length} 条自查要点</span></div>
                  <small>{card.q}</small>
                </div>
                <div className="bpExpActions">
                  <button type="button" className="bpIconAct" title="编辑此题" onClick={()=>openEditInterview(card)}><Pencil size={12}/></button>
                  <button type="button" className="bpDel" title="删除此题" onClick={()=>removeInterviewCard(card.id)}><Trash2 size={13}/></button>
                </div>
              </div>):<div className="bpEmptyMini">当前项目尚未添加专属面试题。点右上「新增面试题」或让右侧 AI 生成即可同步！</div>}
            </div>
          </div>}

          {/* TAB 6: Project Workbench Lessons (Link / Generate & Verify / Open / Remove / Delete) */}
          {modTab==='lessons'&&<div className="bpSection">
            <div className="bpCrudHead">
              <select aria-label="从现有课程关联到本项目" value={linkLessonId} onChange={e=>setLinkLessonId(e.target.value)}>
                <option value="">从实训台课程库挑选并关联到本项目…</option>
                {availableToLink.map(l=><option key={l.id} value={l.id}>{l.title} ({l.id})</option>)}
              </select>
              <Btn size={12} className="mini" look="outline" icon={Plus} disabled={!linkLessonId} onClick={()=>{
                patch({lessonIds:[...new Set([...lessonIds,linkLessonId])]})
                setLinkLessonId('')
                tell('已关联到当前项目实训题单！')
              }}>关联</Btn>
              <Btn size={12} className="mini" look="primary" icon={FileCode2} onClick={()=>launchTask(BUILD_TASKS[2])}>AI 生成新题</Btn>
            </div>
            <div className="bpExpList" data-testid="bp-lesson-list">
              {projectLessons.length?projectLessons.map(l=><div key={l.id} className="bpExpCard">
                <FileCode2 size={15} className="bpAccentIcon"/>
                <div className="bpExpBody">
                  <div className="bpExpHead"><b>{l.title}</b><span className="bpMetricPill">{l.id}</span></div>
                  <small>{l.objective}</small>
                </div>
                <div className="bpExpActions">
                  <Btn size={12} className="mini" look="soft" icon={Play} onClick={()=>{close();goLesson(l.id)}}>做题</Btn>
                  <button type="button" className="bpIconAct" title="从本项目移除" onClick={()=>unlinkLesson(l.id)}><X size={12}/></button>
                  {l.tag==='拓展训练'&&<button type="button" className="bpDel" title="彻底删除该自建实训题" onClick={()=>deletePersonalLesson(l.id)}><Trash2 size={13}/></button>}
                </div>
              </div>):<div className="bpEmptyMini">当前项目暂未关联专属 C++17 实训题：可从上方下拉框挑选已有课程关联，或点「AI 生成新题」让模型生成并自动本地编译加入实训台！</div>}
            </div>
          </div>}
        </div>
      </section>

      {/* Column 3: Built-in Codex / Gemini Direct-Apply Studio */}
      <section className="bpRight">
        <div className="bpLaunchBar">
          <div className="bpLaunchHead">
            <Sparkles size={14}/>
            <b>AI 直连建项与全套重构</b>
            <label className="bpAutoToggle" title="开启后，Codex / Gemini 回复完成时会自动把新项目或四件套内容写入左侧并同步全站">
              <input data-testid="bp-auto-apply" type="checkbox" checked={autoApply} onChange={e=>setAutoApply(e.target.checked)}/>
              <span>自动写入页面</span>
            </label>
          </div>
          <div className="bpTaskBtns">
            {BUILD_TASKS.map(t=><button key={t.id} type="button" data-testid={'bp-task-'+t.id}
              title={t.hint} onClick={()=>launchTask(t)}>
              {t.id==='lesson'?<FileCode2 size={13}/>:t.id==='new-project'?<FolderPlus size={13}/>:<Wand2 size={13}/>}
              <span>{t.label}</span>
            </button>)}
          </div>
        </div>

        {hasApplyable&&<div className="bpDetectBar" data-testid="bp-apply-bar">
          <div className="row">
            <Wand2 size={13}/>
            <b>已识别 AI 生成四件套</b>
            <small>
              {detected.project?.name?`「${detected.project.name}」`:''}
              {detected.plan?.length?` · ${detected.plan.length}任务`:''}
              {detected.experiments?.length?` · ${detected.experiments.length}实验`:''}
              {detected.sources?.length?` · ${detected.sources.length}源码`:''}
              {detected.interviews?.length?` · ${detected.interviews.length}面试`:''}
            </small>
          </div>
          <div className="row bpDetectBtns">
            <Btn data-testid="bp-apply-create" size={12} className="mini" look="primary" icon={FolderPlus} onClick={()=>applyParsed(detected,'create')}>新建为独立项目</Btn>
            <Btn data-testid="bp-apply-update" size={12} className="mini" look="soft" icon={Check} onClick={()=>applyParsed(detected,'update')}>更新当前项目</Btn>
            <Btn data-testid="bp-apply-append" size={12} className="mini" look="outline" onClick={()=>applyParsed(detected,'append')}>仅追加</Btn>
          </div>
        </div>}

        {lessonState&&<div className={cx('bpLessonBar',lessonState.status)} data-testid="bp-lesson-bar">
          {lessonState.status==='checking'&&<span>正在用本地 Clang 编译核验 AI 生成的 C++17 实训题…</span>}
          {lessonState.status==='ready'&&<>
            <div className="row"><CheckCircle2 size={14}/><b>实训题「{lessonState.draft.title}」核验通过（{lessonState.draft.passed}/{lessonState.draft.total}）</b></div>
            <div className="row">
              <Btn data-testid="bp-install-lesson" size={12} className="mini" look="primary" busy={installingLesson} onClick={installVerifiedLesson}>加入实训台与本项目并做题</Btn>
              <Btn size={12} className="mini" onClick={()=>setLessonState(null)}>暂不加入</Btn>
            </div>
          </>}
          {lessonState.status==='error'&&<>
            <small>实训题核验未通过：{lessonState.err}</small>
            <div className="row">
              <Btn size={12} className="mini" look="soft" onClick={()=>{
                setPreset(p=>({seq:(p?.seq||0)+1,text:`刚才生成的 C++17 实训题本地编译核验报错：\n${lessonState.err}\n\n请直接修正并重新输出完整合法的 \`\`\`edgelab-lesson JSON 代码块。`,attach:false}))
              }}>让 AI 自动修复</Btn>
              <Btn size={12} className="mini" onClick={()=>setLessonState(null)}>关闭</Btn>
            </div>
          </>}
        </div>}

        <div className="bpCoachHost">
          {bp.projectHome&&mentorProject!==bp.id?<div className="manualProject">
            <h3>先自己写，也可以请导师帮忙</h3>
            <p>添加任务、实验和源码无需登录。打开导师后，会查询本机模型状态并准备这个项目的对话。</p>
            <Btn icon={MessageSquare} look="outline" data-testid="bp-connect-mentor" onClick={()=>openMentor(bp.id)}>打开导师</Btn>
          </div>:<Coach
            role="refactor"
            scope={'blueprint-'+bp.id}
            context={context}
            defaultAttach
            preset={preset}
            onReply={handleAiReply}
            onLatestReply={handleLatestReply}
            lead="在这里直接用本机 Codex / Gemini 设计新项目或重构当前项目：开启上方「自动写入页面」后，模型生成的阶段计划、实验计划、源码精读与面试题会自动同步到全站对应工作区。"
            suggestions={[
              '帮我设计一个「具身智能灵巧手抓取」新项目（含计划、实验、核心源码与面试题）',
              '重构当前项目的实验计划、源码精读与高频面试题',
              '围绕当前方向生成 1 道 C++17 核心实训题并编译加入实训台'
            ]}
          />}
        </div>
      </section>
    </div>
  </Modal>
}
