import {useMemo,useState} from 'react'
import {Check,Compass,Download,FileCode2,FlaskConical,FolderPlus,ListPlus,Plus,RotateCcw,Sparkles,Trash2,Upload} from 'lucide-react'
import {useNavigation} from './contexts'
import {Btn,CopyButton,cx,Modal,saveDownload} from './shared'
import Coach from './Coach'
import {
  BUILD_TASKS,DAILY_OPTIONS,DOMAIN_TEMPLATES,GOALS,WEEKS_OPTIONS,
  buildBlueprintContext,buildBlueprintMarkdown,makeDefaultBlueprint,parseChecklistLines
} from './blueprintData'
import {useProjects} from './projectsStore'

export default function DomainBlueprint({close}){
  const {openModal,goLab,tell}=useNavigation()
  const {projects,active:bp,selectProject,createProject,updateActive,deleteProject}=useProjects()
  const [tab,setTab]=useState('setup') // mobile switcher: setup | mentor
  const [creating,setCreating]=useState(false)
  const [draftTpl,setDraftTpl]=useState('robotics-slam')
  const [draftName,setDraftName]=useState('')
  const [newPhase,setNewPhase]=useState('阶段 1')
  const [newTitle,setNewTitle]=useState('')
  const [newDeliv,setNewDeliv]=useState('')
  const [pasteOpen,setPasteOpen]=useState(false)
  const [pasteText,setPasteText]=useState('')
  const [preset,setPreset]=useState(null)

  const patch=part=>updateActive(part)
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
      plan:base.plan
    })
    setPreset(null)
    const t=DOMAIN_TEMPLATES.find(d=>d.id===id)
    tell('已切换当前项目为「'+(t?.short||id)+'」工科模板。')
  }
  const handleCreate=e=>{
    e.preventDefault()
    const created=createProject(draftTpl,draftName)
    setDraftName('')
    setCreating(false)
    setPreset(null)
    tell('已新建项目与研究方向「'+created.name+'」。')
  }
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
  const importTasks=()=>{
    const parsed=parseChecklistLines(pasteText)
    if(!parsed.length){
      tell('未识别到 `- [ ] 任务` 或编号列表行，请先粘贴模型输出的计划清单。','warn')
      return
    }
    patch({plan:[...bp.plan,...parsed]})
    setPasteText('')
    setPasteOpen(false)
    tell('已导入 '+parsed.length+' 条阶段计划项。')
  }

  const context=useMemo(()=>buildBlueprintContext(bp),[bp])
  const markdown=useMemo(()=>buildBlueprintMarkdown(bp),[bp])
  const doneCount=bp.plan.filter(p=>p.done).length
  const pct=bp.plan.length?Math.round(doneCount*100/bp.plan.length):0

  const launchTask=task=>{
    setPreset(p=>({seq:(p?.seq||0)+1,text:task.prompt(bp),attach:true}))
    setTab('mentor')
    tell('已载入「'+task.label+'」指令并附上当前项目蓝图，请在右侧核对后发送。')
  }

  return <Modal width="1180px" title="多项目研究方向与重构工作台" icon={Compass} onClose={close} foot={<>
    <Btn icon={FlaskConical} look="soft" onClick={()=>{close();goLab('bench')}}>进入项目实验台</Btn>
    <Btn icon={Download} look="outline" onClick={()=>{saveDownload('EdgeLab-研究蓝图-'+(bp.templateId||'custom')+'.md',markdown,'text/markdown');tell('已导出研究蓝图 Markdown，可直接发给任意 Codex / Gemini。')}}>导出蓝图 .md</Btn>
    <CopyButton look="outline" text={markdown} label="复制完整蓝图"/>
    <Btn icon={Upload} look="outline" onClick={()=>openModal('workshop-import')}>导入生成的题目 JSON</Btn>
    <div className="push"/>
    <Btn look="primary" onClick={close}>完成</Btn>
  </>}>
    <div data-testid="blueprint-studio" className={cx('bpStudio withProjects',tab==='mentor'?'showMentor':'showSetup')}>
      <div className="bpMobileTabs" role="tablist" aria-label="视图切换">
        <button type="button" role="tab" aria-selected={tab==='setup'} onClick={()=>setTab('setup')}>项目与阶段计划</button>
        <button type="button" role="tab" aria-selected={tab==='mentor'} onClick={()=>setTab('mentor')}>本机 Codex / Gemini 重构</button>
      </div>

      <aside className="bpProjectRail" data-testid="bp-project-rail">
        <div className="bpRailHead">
          <b>全部项目（{projects.length}）</b>
          <Btn data-testid="bp-new-project" icon={FolderPlus} className="mini" look="soft" onClick={()=>setCreating(v=>!v)}>新建</Btn>
        </div>

        {creating&&<form className="bpNewBox" onSubmit={handleCreate}>
          <select aria-label="新项目工科模板" value={draftTpl} onChange={e=>setDraftTpl(e.target.value)}>
            {DOMAIN_TEMPLATES.map(t=><option key={t.id} value={t.id}>{t.short} · {t.field||'自定义'}</option>)}
          </select>
          <input data-testid="bp-new-name" type="text" placeholder="项目名称（留空则用模板名）" value={draftName} onChange={e=>setDraftName(e.target.value)}/>
          <div className="row">
            <Btn className="mini" onClick={()=>setCreating(false)}>取消</Btn>
            <div className="push"/>
            <Btn type="submit" className="mini" look="primary">创建项目</Btn>
          </div>
        </form>}

        <div className="bpProjectList scroll">
          {projects.map(p=>{
            const done=p.plan.filter(x=>x.done).length
            const active=p.id===bp.id
            return <div key={p.id} className={cx('bpProjItem',active&&'active')}>
              <button type="button" className="bpProjSelect" onClick={()=>{selectProject(p.id);setPreset(null)}}>
                <b>{p.name||'未命名项目'}</b>
                <small>{p.field||'工科方向'} · {done}/{p.plan.length}</small>
                <span className="bpEnvPill">{p.runner?.mode==='ssh'?'SSH: '+(p.runner.sshHost||'未填'):'本机环境'}</span>
              </button>
              {projects.length>1&&<button type="button" className="bpDel" title="删除此项目" aria-label={'删除项目 '+p.name} onClick={()=>deleteProject(p.id)}>
                <Trash2 size={13}/>
              </button>}
            </div>
          })}
        </div>
      </aside>

      <section className="bpLeft scroll">
        <div className="bpSection">
          <div className="bpSecHead">
            <b>当前项目工科模板</b>
            <small>支持多项目并行，不同项目可指向不同学科与服务器</small>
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
            <input type="text" placeholder="RTX 4090 / Jetson / STM32 / 仅 CPU"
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

        <div className="bpSection">
          <div className="bpSecHead">
            <b>阶段构建计划</b>
            <span className="bpProgressBadge">{doneCount} / {bp.plan.length} · {pct}%</span>
            <div className="push"/>
            <Btn icon={ListPlus} className="mini" onClick={()=>setPasteOpen(v=>!v)}>批量导入</Btn>
            <Btn icon={RotateCcw} className="mini" title="恢复当前模板默认阶段" onClick={()=>applyTemplate(bp.templateId)}>重置阶段</Btn>
          </div>
          <div className="progress"><span style={{width:pct+'%'}}/></div>

          {pasteOpen&&<div className="bpPasteBox">
            <textarea rows={4} placeholder="粘贴 Codex / Gemini 回复中的 Markdown 列表，例如：\n- [ ] 实现定点数 Q15 乘加 | 交付：通过 8 组边界用例"
              value={pasteText} onChange={e=>setPasteText(e.target.value)}/>
            <div className="row">
              <small>自动识别 `- [ ]` 与编号清单，追加到当前计划</small>
              <div className="push"/>
              <Btn className="mini" onClick={()=>setPasteOpen(false)}>取消</Btn>
              <Btn className="mini" look="primary" onClick={importTasks}>导入清单</Btn>
            </div>
          </div>}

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

      <section className="bpRight">
        <div className="bpLaunchBar">
          <div className="bpLaunchHead">
            <Sparkles size={14}/>
            <b>用本机 Codex / Gemini 重构本项目</b>
            <small>默认使用设置中的「重构」模型，可在下方随时切换</small>
          </div>
          <div className="bpTaskBtns">
            {BUILD_TASKS.map(t=><button key={t.id} type="button" data-testid={'bp-task-'+t.id}
              title={t.hint} onClick={()=>launchTask(t)}>
              {t.id==='lesson'?<FileCode2 size={13}/>:<Sparkles size={13}/>}
              <span>{t.label}</span>
            </button>)}
          </div>
        </div>
        <div className="bpCoachHost">
          <Coach
            role="refactor"
            scope={'blueprint-'+bp.id}
            context={context}
            defaultAttach
            preset={preset}
            lead="这里直接连接你本机的 Codex 与 Gemini。可为左侧选中的工科项目重构阶段学习计划、生成 C++17 核验实训题 JSON，或整仓定制改造方案。"
            suggestions={BUILD_TASKS.map(t=>t.label+'：按我左侧的「'+(bp.name||'当前方向')+'」蓝图开始')}
          />
        </div>
      </section>
    </div>
  </Modal>
}
