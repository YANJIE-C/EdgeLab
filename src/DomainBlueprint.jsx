import {useMemo,useRef,useState} from 'react'
import {
  Check,CheckCircle2,Compass,Download,FileCode2,FlaskConical,FolderPlus,
  ListPlus,Play,Plus,RotateCcw,Sparkles,Trash2,Undo2,Wand2
} from 'lucide-react'
import {useCatalog,useNavigation} from './contexts'
import {api,Btn,CopyButton,cx,Modal,saveDownload} from './shared'
import Coach from './Coach'
import {
  BUILD_TASKS,DAILY_OPTIONS,DOMAIN_TEMPLATES,GOALS,WEEKS_OPTIONS,
  buildBlueprintContext,buildBlueprintMarkdown,makeDefaultBlueprint,
  normalizeExperiment,parseBlueprintReply
} from './blueprintData'
import {useProjects} from './projectsStore'

export default function DomainBlueprint({close}){
  const {goLab,goLesson,tell}=useNavigation()
  const {refresh}=useCatalog()
  const {projects,active:bp,selectProject,createProject,updateActive,deleteProject}=useProjects()

  const [tab,setTab]=useState('setup') // mobile switcher: setup | mentor
  const [creating,setCreating]=useState(false)
  const [draftTpl,setDraftTpl]=useState('custom')
  const [draftName,setDraftName]=useState('')
  const [draftFocus,setDraftFocus]=useState('')

  // Manual learning task add
  const [newPhase,setNewPhase]=useState('阶段 1')
  const [newTitle,setNewTitle]=useState('')
  const [newDeliv,setNewDeliv]=useState('')

  // Manual experiment plan add
  const [expName,setExpName]=useState('')
  const [expObj,setExpObj]=useState('')
  const [expCmd,setExpCmd]=useState('')
  const [expMetrics,setExpMetrics]=useState('')

  // Paste / direct JSON or checklist import
  const [pasteOpen,setPasteOpen]=useState(false)
  const [pasteText,setPasteText]=useState('')

  // Direct AI apply pipeline (no copy-paste to Codex required!)
  const [preset,setPreset]=useState(null)
  const [autoApply,setAutoApply]=useState(true)
  const pendingMode=useRef('update') // 'create' | 'update' | 'lesson'
  const [detected,setDetected]=useState(null) // parsed AI result available for 1-click apply
  const [appliedInfo,setAppliedInfo]=useState(null) // { msg, undo }
  const [lessonState,setLessonState]=useState(null) // { status: 'checking'|'ready'|'error', draft, err, raw }
  const [installingLesson,setInstallingLesson]=useState(false)

  const patch=part=>updateActive(part)
  const experiments=bp.experiments||[]

  const applyTemplate=id=>{
    const base=makeDefaultBlueprint(id)
    updateActive({
      templateId:base.templateId,
      name:base.name,
      field:base.field,
      focus:base.focus,
      stack:base.stack,
      hardware:base.hardware,
      background:base.background,
      goal:base.goal,
      weeks:base.weeks,
      dailyMins:base.dailyMins,
      plan:base.plan,
      experiments:base.experiments
    })
    setPreset(null)
    const t=DOMAIN_TEMPLATES.find(d=>d.id===id)
    tell('已切换当前项目为「'+(t?.short||id)+'」工科模板。')
  }

  const handleCreate=e=>{
    e.preventDefault()
    const created=createProject(draftTpl,draftName,draftFocus.trim()?{focus:draftFocus.trim()}:{})
    setDraftName('')
    setDraftFocus('')
    setCreating(false)
    setPreset(null)
    setDetected(null)
    setAppliedInfo(null)
    tell('已新建并切换到研究项目「'+created.name+'」。')
  }

  // Learning plan handlers
  const toggleTask=id=>patch({plan:bp.plan.map(item=>item.id===id?{...item,done:!item.done}:item)})
  const removeTask=id=>patch({plan:bp.plan.filter(item=>item.id!==id)})
  const addTask=e=>{
    e.preventDefault()
    if(!newTitle.trim())return
    patch({
      plan:[...bp.plan,{
        id:'m_'+Date.now(),
        phase:newPhase.trim()||'自定义',
        title:newTitle.trim(),
        deliverable:newDeliv.trim(),
        done:false
      }]
    })
    setNewTitle('')
    setNewDeliv('')
  }

  // Complete experiment plan handlers
  const toggleExp=id=>patch({experiments:experiments.map(item=>item.id===id?{...item,status:item.status==='done'?'todo':'done'}:item)})
  const removeExp=id=>patch({experiments:experiments.filter(item=>item.id!==id)})
  const addExperiment=e=>{
    e.preventDefault()
    const item=normalizeExperiment({name:expName,objective:expObj,cmd:expCmd,metrics:expMetrics})
    if(!item)return
    patch({experiments:[...experiments,item]})
    setExpName('');setExpObj('');setExpCmd('');setExpMetrics('')
    tell('已添加到完整实验计划：'+item.name)
  }
  const runExpInBench=exp=>{
    if(exp.cmd){
      updateActive({runner:{...bp.runner,runCmd:exp.cmd}})
    }
    close()
    goLab('bench')
    tell(exp.cmd?'已进入项目实验台并载入命令：'+exp.cmd:'已进入项目实验台。')
  }

  // Apply parsed AI/pasted result directly into EdgeLab state
  const applyParsed=(parsed,mode='update')=>{
    if(!parsed)return false
    const projSpec=parsed.project||{}
    const nextPlan=parsed.plan?.length?parsed.plan:(projSpec.plan||[])
    const nextExps=parsed.experiments?.length?parsed.experiments:(projSpec.experiments||[])

    if(mode==='create'){
      const prevId=bp.id
      const created=createProject('custom',projSpec.name||'AI 新研究项目',{
        ...projSpec,
        ...(nextPlan.length?{plan:nextPlan}:{}),
        ...(nextExps.length?{experiments:nextExps}:{})
      })
      const msg=`已直接新建项目「${created.name}」（${created.plan.length} 条阶段任务 · ${(created.experiments||[]).length} 组实验计划）并自动切换进入！`
      setAppliedInfo({
        msg,
        undo:()=>{deleteProject(created.id);selectProject(prevId);setAppliedInfo(null);tell('已撤销新建项目。')}
      })
      tell(msg)
      return true
    }

    const prevSnapshot={
      name:bp.name,field:bp.field,focus:bp.focus,stack:bp.stack,hardware:bp.hardware,
      background:bp.background,goal:bp.goal,weeks:bp.weeks,dailyMins:bp.dailyMins,
      plan:bp.plan,experiments:bp.experiments||[]
    }
    if(mode==='append'){
      updateActive({
        ...(nextPlan.length?{plan:[...bp.plan,...nextPlan]}:{}),
        ...(nextExps.length?{experiments:[...experiments,...nextExps]}:{})
      })
      const msg=`已向当前项目追加 ${nextPlan.length} 条阶段任务与 ${nextExps.length} 组实验计划！`
      setAppliedInfo({
        msg,
        undo:()=>{updateActive(prevSnapshot);setAppliedInfo(null);tell('已恢复更新前的计划。')}
      })
      tell(msg)
      return true
    }

    // Replace/update current project directly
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
      ...(nextExps.length?{experiments:nextExps}:{})
    })
    const msg=`已直接更新当前项目页面（${nextPlan.length||bp.plan.length} 条阶段任务 · ${nextExps.length||experiments.length} 组实验计划）！`
    setAppliedInfo({
      msg,
      undo:()=>{updateActive(prevSnapshot);setAppliedInfo(null);tell('已撤销并恢复原项目内容。')}
    })
    tell(msg)
    return true
  }

  // Compile-verify AI generated C++17 lesson via local WASM Clang automatically
  const verifyLessonRaw=async raw=>{
    if(!raw)return
    setLessonState({status:'checking',draft:null,err:'',raw})
    try{
      const checked=await api('draft',{mode:'import',raw})
      setLessonState({status:'ready',draft:checked,err:'',raw})
      tell(`新实训题「${checked.title}」已通过本地编译核验（${checked.passed}/${checked.total}），可一键加入实训台！`)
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
      setLessonState(null)
      close()
      await goLesson(r.id)
      tell(`已将「${lessonState.draft.title}」加入实训台课程列表并为你打开！`)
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
    if(parsed.lessonRaw){
      verifyLessonRaw(parsed.lessonRaw)
    }
    if(autoApply&&(parsed.project||parsed.plan?.length||parsed.experiments?.length)){
      applyParsed(parsed,pendingMode.current==='create'?'create':'update')
    }
  }

  const handleLatestReply=text=>{
    const parsed=parseBlueprintReply(text)
    if(parsed&&!detected)setDetected(parsed)
  }

  const importPasted=mode=>{
    const parsed=parseBlueprintReply(pasteText)
    if(!parsed){
      tell('未识别到合法的项目 JSON、实验计划或 `- [ ]` 列表，请检查内容。','warn')
      return
    }
    if(parsed.lessonRaw){
      verifyLessonRaw(parsed.lessonRaw)
      setPasteOpen(false);setPasteText('')
      return
    }
    applyParsed(parsed,mode)
    setPasteText('')
    setPasteOpen(false)
  }

  const context=useMemo(()=>buildBlueprintContext(bp),[bp])
  const markdown=useMemo(()=>buildBlueprintMarkdown(bp),[bp])
  const doneCount=bp.plan.filter(p=>p.done).length
  const pct=bp.plan.length?Math.round(doneCount*100/bp.plan.length):0
  const expDoneCount=experiments.filter(e=>e.status==='done').length

  const launchTask=task=>{
    pendingMode.current=task.applyMode||'update'
    setPreset(p=>({seq:(p?.seq||0)+1,text:task.prompt(bp),attach:true}))
    setTab('mentor')
    tell(`已载入「${task.label}」指令，点击发送后将自动${task.applyMode==='create'?'在页面新建项目':task.applyMode==='lesson'?'编译核验并加入课程':'直接更新左侧页面'}。`)
  }

  const hasApplyable=Boolean(detected&&(detected.project||detected.plan?.length||detected.experiments?.length))

  return <Modal width="1220px" title="多项目研究方向与实验规划工作台" icon={Compass} onClose={close} foot={<>
    <Btn icon={FlaskConical} look="soft" onClick={()=>{close();goLab('bench')}}>进入此项目实验台</Btn>
    <Btn icon={Download} look="outline" onClick={()=>{saveDownload('EdgeLab-研究蓝图-'+(bp.templateId||'custom')+'.md',markdown,'text/markdown');tell('已导出当前研究蓝图 Markdown。')}}>导出 .md</Btn>
    <CopyButton look="outline" text={markdown} label="复制蓝图"/>
    <div className="push"/>
    <Btn look="primary" onClick={close}>完成</Btn>
  </>}>
    <div data-testid="blueprint-studio" className={cx('bpStudio withProjects',tab==='mentor'?'showMentor':'showSetup')}>
      <div className="bpMobileTabs" role="tablist" aria-label="视图切换">
        <button type="button" role="tab" aria-selected={tab==='setup'} onClick={()=>setTab('setup')}>项目与完整实验计划</button>
        <button type="button" role="tab" aria-selected={tab==='mentor'} onClick={()=>setTab('mentor')}>AI 直连建项与生成</button>
      </div>

      {/* Column 1: Multi-Project & Research Direction Switcher */}
      <aside className="bpProjectRail" data-testid="bp-project-rail">
        <div className="bpRailHead">
          <b>全部项目（{projects.length}）</b>
          <Btn data-testid="bp-new-project" icon={FolderPlus} className="mini" look="primary" onClick={()=>setCreating(v=>!v)}>新建项目</Btn>
        </div>

        {creating&&<form className="bpNewBox" data-testid="bp-create-form" onSubmit={handleCreate}>
          <select aria-label="新项目工科模板" value={draftTpl} onChange={e=>setDraftTpl(e.target.value)}>
            <option value="custom">空白自定义研究方向</option>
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
            const expN=(p.experiments||[]).length
            const active=p.id===bp.id
            return <div key={p.id} className={cx('bpProjItem',active&&'active')}>
              <button type="button" className="bpProjSelect" onClick={()=>{selectProject(p.id);setPreset(null);setAppliedInfo(null)}}>
                <b>{p.name||'未命名项目'}</b>
                <small>{p.field||'工科方向'} · {done}/{p.plan.length} 任务 · {expN} 实验</small>
                <span className="bpEnvPill">{p.runner?.mode==='ssh'?'SSH: '+(p.runner.sshHost||'工作站'):'本机环境'}</span>
              </button>
              {projects.length>1&&<button type="button" className="bpDel" title="删除此项目" aria-label={'删除项目 '+p.name} onClick={()=>deleteProject(p.id)}>
                <Trash2 size={13}/>
              </button>}
            </div>
          })}
        </div>
      </aside>

      {/* Column 2: Active Project Profile + Study Plan + Complete Experiment Plan */}
      <section className="bpLeft scroll">
        {appliedInfo&&<div className="bpAppliedBanner" data-testid="bp-applied-banner" role="status">
          <CheckCircle2 size={15}/>
          <span>{appliedInfo.msg}</span>
          <div className="push"/>
          {appliedInfo.undo&&<Btn size={12} className="mini" look="outline" icon={Undo2} onClick={appliedInfo.undo}>撤销</Btn>}
          <Btn size={12} className="mini" look="primary" icon={FlaskConical} onClick={()=>{close();goLab('bench')}}>去实验台</Btn>
        </div>}

        <div className="bpSection">
          <div className="bpSecHead">
            <b>当前项目方向模板</b>
            <small>点左侧「新建项目」可随时开启全新研究方向，互不覆盖</small>
          </div>
          <div className="bpTemplates" role="group" aria-label="工科方向模板">
            {DOMAIN_TEMPLATES.map(t=><button key={t.id} type="button" data-testid={'bp-tpl-'+t.id}
              className={cx(bp.templateId===t.id&&'active')} aria-pressed={bp.templateId===t.id}
              onClick={()=>applyTemplate(t.id)}>{t.short}</button>)}
          </div>
        </div>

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

        {/* Complete Experiment Plan Section (directly editable + synced to Experiment Bench!) */}
        <div className="bpSection">
          <div className="bpSecHead">
            <b>完整实验计划</b>
            <span className="bpProgressBadge">{expDoneCount} / {experiments.length} 组</span>
            <div className="push"/>
            <Btn size={12} icon={ListPlus} className="mini" onClick={()=>setPasteOpen(v=>!v)}>导入 JSON / 清单</Btn>
          </div>

          {pasteOpen&&<div className="bpPasteBox" data-testid="bp-paste-box">
            <textarea data-testid="bp-paste-input" rows={4} placeholder="直接粘贴 edgelab-project JSON、实训题 JSON 或 Markdown `- [ ]` 计划清单，一键直接建新项目或更新当前页面…"
              value={pasteText} onChange={e=>setPasteText(e.target.value)}/>
            <div className="row">
              <small>自动识别项目 JSON / 实验计划 / 实训题 JSON</small>
              <div className="push"/>
              <Btn className="mini" onClick={()=>setPasteOpen(false)}>取消</Btn>
              <Btn data-testid="bp-import-new" className="mini" look="outline" onClick={()=>importPasted('create')}>建为新项目</Btn>
              <Btn data-testid="bp-import-update" className="mini" look="primary" onClick={()=>importPasted('update')}>写入当前项目</Btn>
            </div>
          </div>}

          <div className="bpExpList" data-testid="bp-exp-list">
            {experiments.length?experiments.map(exp=><div key={exp.id} className={cx('bpExpCard',exp.status==='done'&&'done')}>
              <button type="button" className="bpCheck" aria-pressed={exp.status==='done'} aria-label={'切换实验状态：'+exp.name} onClick={()=>toggleExp(exp.id)}>
                {exp.status==='done'&&<Check size={12}/>}
              </button>
              <div className="bpExpBody">
                <div className="bpExpHead">
                  <b>{exp.name}</b>
                  {exp.metrics&&<span className="bpMetricPill">{exp.metrics}</span>}
                </div>
                {exp.objective&&<small>{exp.objective}</small>}
                {exp.cmd&&<code className="bpExpCmd">$ {exp.cmd}</code>}
              </div>
              <div className="bpExpActions">
                <Btn size={12} className="mini" look="soft" icon={Play} title="带着这条实验命令直接进入实验台" onClick={()=>runExpInBench(exp)}>运行</Btn>
                <button type="button" className="bpDel" title="删除此实验" aria-label={'删除实验 '+exp.name} onClick={()=>removeExp(exp.id)}>
                  <Trash2 size={13}/>
                </button>
              </div>
            </div>):<div className="bpEmptyMini">暂无实验项：可在下方手动添加，或点右侧「更新完整实验计划」由 Codex / Gemini 自动写入。</div>}
          </div>

          <form className="bpExpAddForm" onSubmit={addExperiment}>
            <input data-testid="bp-exp-name" type="text" placeholder="实验名称，如：CUDA Graph 延迟消融" value={expName} onChange={e=>setExpName(e.target.value)}/>
            <input data-testid="bp-exp-metrics" type="text" placeholder="核心指标，如：P50_ms, VRAM_MB" value={expMetrics} onChange={e=>setExpMetrics(e.target.value)}/>
            <input data-testid="bp-exp-obj" className="span2" type="text" placeholder="验证目标 / 对照假设（选填）" value={expObj} onChange={e=>setExpObj(e.target.value)}/>
            <input data-testid="bp-exp-cmd" className="span2" type="text" placeholder="实验终端命令（选填），如：python eval.py --use-graph 1" value={expCmd} onChange={e=>setExpCmd(e.target.value)}/>
            <div className="row span2">
              <div className="push"/>
              <Btn data-testid="bp-exp-add" type="submit" icon={Plus} look="outline" className="mini" disabled={!expName.trim()}>添加实验项</Btn>
            </div>
          </form>
        </div>

        {/* Phase Study Plan Section */}
        <div className="bpSection">
          <div className="bpSecHead">
            <b>分阶段学习与工程任务</b>
            <span className="bpProgressBadge">{doneCount} / {bp.plan.length} · {pct}%</span>
            <div className="push"/>
            <Btn icon={RotateCcw} className="mini" title="恢复当前模板默认阶段与实验" onClick={()=>applyTemplate(bp.templateId)}>重置模板</Btn>
          </div>
          <div className="progress"><span style={{width:pct+'%'}}/></div>

          <div className="bpPlanList" data-testid="bp-plan-list">
            {bp.plan.map(item=><div key={item.id} className={cx('bpPlanItem',item.done&&'done')}>
              <button type="button" className="bpCheck" aria-pressed={item.done} aria-label={'切换完成状态：'+item.title} onClick={()=>toggleTask(item.id)}>
                {item.done&&<Check size={12}/>}
              </button>
              <div className="bpPlanBody">
                <div className="bpPlanMeta"><em>{item.phase}</em><b>{item.title}</b></div>
                {item.deliverable&&<small>交付：{item.deliverable}</small>}
              </div>
              <button type="button" className="bpDel" title="删除此阶段项" aria-label={'删除 '+item.title} onClick={()=>removeTask(item.id)}>
                <Trash2 size={13}/>
              </button>
            </div>)}
          </div>

          <form className="bpAddForm" onSubmit={addTask}>
            <input className="bpPhaseIn" type="text" placeholder="阶段" aria-label="阶段名称" value={newPhase} onChange={e=>setNewPhase(e.target.value)}/>
            <input className="bpTitleIn" type="text" placeholder="添加新任务，如：实现卡尔曼增益一维标量核验" aria-label="新增计划任务" value={newTitle} onChange={e=>setNewTitle(e.target.value)}/>
            <input className="bpDelivIn" type="text" placeholder="可核验交付（选填）" aria-label="交付物" value={newDeliv} onChange={e=>setNewDeliv(e.target.value)}/>
            <Btn type="submit" icon={Plus} look="outline" className="mini" disabled={!newTitle.trim()}>添加</Btn>
          </form>
        </div>
      </section>

      {/* Column 3: Built-in Codex / Gemini Direct-Apply Studio */}
      <section className="bpRight">
        <div className="bpLaunchBar">
          <div className="bpLaunchHead">
            <Sparkles size={14}/>
            <b>AI 直连建项与生成（自动更新页面）</b>
            <label className="bpAutoToggle" title="开启后，Codex / Gemini 回复完成时会自动把新项目或完整实验计划写入左侧页面">
              <input data-testid="bp-auto-apply" type="checkbox" checked={autoApply} onChange={e=>setAutoApply(e.target.checked)}/>
              <span>回复后自动写入页面</span>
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

        {/* Live Action Bar when AI generates a structured project/plan */}
        {hasApplyable&&<div className="bpDetectBar" data-testid="bp-apply-bar">
          <div className="row">
            <Wand2 size={13}/>
            <b>已识别 AI 生成内容</b>
            <small>
              {detected.project?.name?`「${detected.project.name}」 · `:''}
              {detected.plan?.length?`${detected.plan.length} 条任务`:''}
              {detected.plan?.length&&detected.experiments?.length?' · ':''}
              {detected.experiments?.length?`${detected.experiments.length} 组实验`:''}
            </small>
          </div>
          <div className="row bpDetectBtns">
            <Btn data-testid="bp-apply-create" size={12} className="mini" look="primary" icon={FolderPlus} onClick={()=>applyParsed(detected,'create')}>新建为独立项目</Btn>
            <Btn data-testid="bp-apply-update" size={12} className="mini" look="soft" icon={Check} onClick={()=>applyParsed(detected,'update')}>更新当前项目</Btn>
            <Btn data-testid="bp-apply-append" size={12} className="mini" look="outline" onClick={()=>applyParsed(detected,'append')}>仅追加</Btn>
          </div>
        </div>}

        {/* Live Action Bar when AI generates a C++17 lesson -> auto-verified locally via WASM Clang! */}
        {lessonState&&<div className={cx('bpLessonBar',lessonState.status)} data-testid="bp-lesson-bar">
          {lessonState.status==='checking'&&<span>正在用本地 Clang 编译核验 AI 生成的 C++17 实训题…</span>}
          {lessonState.status==='ready'&&<>
            <div className="row">
              <CheckCircle2 size={14}/>
              <b>实训题「{lessonState.draft.title}」本地核验通过（{lessonState.draft.passed}/{lessonState.draft.total}）</b>
            </div>
            <div className="row">
              <Btn data-testid="bp-install-lesson" size={12} className="mini" look="primary" busy={installingLesson} onClick={installVerifiedLesson}>直接加入实训台并打开做题</Btn>
              <Btn size={12} className="mini" onClick={()=>setLessonState(null)}>暂不加入</Btn>
            </div>
          </>}
          {lessonState.status==='error'&&<>
            <small>实训题核验未通过：{lessonState.err}</small>
            <div className="row">
              <Btn size={12} className="mini" look="soft" onClick={()=>{
                setPreset(p=>({seq:(p?.seq||0)+1,text:`刚才生成的 C++17 实训题在 EdgeLab 本地编译核验时报错：\n${lessonState.err}\n\n请直接修正并重新输出一个完整合法的 \`\`\`edgelab-lesson JSON 代码块。`,attach:false}))
              }}>让 AI 按报错自动修复</Btn>
              <Btn size={12} className="mini" onClick={()=>setLessonState(null)}>关闭</Btn>
            </div>
          </>}
        </div>}

        <div className="bpCoachHost">
          <Coach
            role="refactor"
            scope={'blueprint-'+bp.id}
            context={context}
            defaultAttach
            preset={preset}
            onReply={handleAiReply}
            onLatestReply={handleLatestReply}
            lead="在这里直接用本机 Codex / Gemini 设计新项目或完整实验计划：模型回复完成后会自动解析并直接写入左侧页面（支持一键新建项目、更新实验计划或编译加入实训台课程），无需手动复制。"
            suggestions={[
              '帮我设计一个「机器人激光 SLAM」全新研究项目和完整实验计划',
              '为当前项目升级 4 组完整消融实验与阶段学习任务',
              '围绕当前方向生成 1 道 C++17 核心实训题并核验加入课程'
            ]}
          />
        </div>
      </section>
    </div>
  </Modal>
}
