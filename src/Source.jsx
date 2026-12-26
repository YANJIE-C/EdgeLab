import {useCatalog,usePracticeState,useJournalState,useNavigation} from './contexts'
import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,BookOpen,ChevronLeft,ChevronRight,Code2,Compass,Layers,Lightbulb,Link2,Maximize2,MessageSquareText,Minimize2,NotebookPen,Pencil,Plus,Search,Sparkles,Trash2,WrapText,X,Zap} from 'lucide-react'
import {Btn,clamp,CopyButton,CppIcon,cx,Drag,Inline,Label,Modal,Note,Switcher,two,useStored,Vs} from './shared'
import Editor from './Editor'
import Coach from './Coach'
import {isBuiltinProject,useProjects} from './projectsStore'
import {normalizeSourceDoc} from './blueprintData'
import {fuzzyLookupSyntax,useCustomSyntax} from './syntaxCatalog'

const CONCISE_EXPLAIN_PROMPT='请用简短精炼的中文直接解释我选中的代码（总字数控制在 120–180 字，不要长篇铺垫）：\n1. 是什么意思（一句话核心作用）；\n2. 基本语法与关键参数；\n3. 怎么用（给 1 个 2–3 行的最小使用示例）。'
const CONCISE_SYNTAX_PROMPT='请精炼拆解选中代码的基本语法与用法要点（控制在 150 字以内）：\n1. 关键语法结构与参数；\n2. 适用场景；\n3. 初学者最易踩的 1–2 个坑。'

export const guide=[
  ["入口与调度","launch",121,128,"三个核如何串起来","多路输入 → 48 个输出","先读最后八行的主机调用示意。三次发射使用同一个流，先完成分路汇总，再更新缓存，最后从缓存计算输出。这份文件单独编译只生成设备端核。","有 7 路输入时，第一步会启动多少线程？","每块 32 个线程，7 个块共 224 个。缺失的路整块提前返回。","grid_size"],
  ["基础函数","clip",1,10,"形状与截断函数","5 帧 × 14 个通道","常量集中声明数据布局。clip 只将单个输入限制在固定范围，后面的特征和状态都复用它。","输入为 2 和 −0.5 时，返回值分别是什么？","分别是 1 和 −0.5。本例假定输入有限且量级正常。","bounds"],
  ["传感器编码","routes",11,16,"分配传感器，判断缺失","每路 5 × 14 → 18 项","一个线程块对应一路。先写安装位与可见位。不可见时，前 16 个线程分别把一项置零，整块返回。","为什么第二块的 3 号线程没有覆盖第一块的第 3 项？","每个块按 18 项定位自己的输出段。这个跨度和块内的 32 个线程是两个概念。","thread_index"],
  ["传感器编码","routes",17,25,"协作加载一块输入","每块 32 个线程读取 70 个数","每个线程从自己的编号开始，每次跨过整个块，填充共享数组。同步后，其他线程才能使用装入的数据。","0 号线程读哪些位置？","相对本路输入起点的 0、32、64。","layout"],
  ["传感器编码","routes",26,35,"求出 14 个通道均值","5 帧 × 14 → 14","前 14 个线程各负责一列，所有留下来的线程都到达同一个同步点。","其余线程为何没有直接退出？","后面还会访问共享结果。让所有参与者执行相同的块内同步协议，方便检查依赖。","segments"],
  ["传感器编码","routes",36,55,"观察波动与首尾变化","14 个均值 → 14 个特征","对每列求平均绝对离差与首尾差，再用平均绝对离差衰减波动大的均值。这里只用了显式统计公式。","所有帧都等于 0.5 会怎样？","离差与首尾差都是 0，输出保持 0.5。","fusion"],
  ["传感器编码","routes",56,75,"补齐两个汇总特征","14 项 + 2 项 = 16 项","两个额外线程分别统计平均首尾差和最大平均绝对离差。状态位早在第 15 行就已写入。","14 到 17 这四项都表示特征吗？","14、15 是特征，16、17 是状态。索引从零开始。","sensor_mask"],
  ["投影和缓存","project",76,88,"融合可见输入","每路 16 维 → 汇总 48 维","依次计算均值、平方均值和绝对值均值，各占 16 项。跳过无效路，计数只包含可见输入。","第 16 个零基输出在算什么？","16 对 16 取余得到 0，位于第二段，取所有可见路第 0 项的平方均值。","dot_product"],
  ["投影和缓存","project",89,93,"缓存什么，移动什么","6 个槽 × 48 项","每次只写一个位置。槽号由调用方维护，全缺失时本窗写零。完整缓冲含 288 个 FP32，容量为 1,152 B。","和三门输入投影那道题的容量相同吗？","那道题每窗 3 × 48 项。这里每窗只有一份 48 维特征，所需空间为其三分之一。","ring"],
  ["跨窗递推","recurrent",94,101,"从最老的有效窗开始","1 到 6 个有效位置","先算出逻辑上最老的位置，按时间顺序访问。状态在每次调用前重置为 0，旧记录要由调用方清除有效计数。","最新槽号 0、有效窗数 3 时，访问顺序是什么？","容量为 6，从 4 开始，依次读取 4、5、0。","reuse"],
  ["跨窗递推","recurrent",102,110,"四个线程合做点积","48 维 ÷ 4 = 每线程 12 项","组内按编号跨步取元素。当前线程块为 192 个线程，每个 warp 都完整参与，用宽度 4 的两次 shuffle 归约。","哪一个线程拿到全组求和结果？","每个四线程组的 0 号线程。先跨 2 项，再跨 1 项。","reduction"],
  ["跨窗递推","recurrent",111,120,"写回平滑状态","48 个独立输出","每组的第一个线程保存上一时刻的状态，用 0.75 和 0.25 做固定权重平滑。这里没有学习得到的门控参数。","旧值 0，当前项 0.8，更新后是多少？","得到 0.2。其他线程还要参加下一轮计算。","gru_gate"]
].map(([group,kernel,a,b,title,shape,detail,q,answer,lesson])=>({group,kernel,a,b,title,shape,detail,q,answer,lesson}))
const builtinGroups=[...new Set(guide.map(g=>g.group))]
function findStep(start){return Math.max(0,guide.findIndex(s=>start>=s.a&&start<=s.b))}

export default function Source(){
  const {data,lesson:current}=useCatalog()
  const {work}=usePracticeState()
  const {settings}=useJournalState()
  const {sourceRange,showRange,goLesson,go:goView,openModal,addFrom,tell,view}=useNavigation()
  const {projects,active:proj,selectProject,updateActive}=useProjects()

  const projSources=proj.sources||[]
  const isBuiltinProj=isBuiltinProject(proj)
  const [srcMode,setSrcMode]=useState(()=>(!isBuiltinProj||projSources.length)?'project':'builtin')
  const [docIdx,setDocIdx]=useState(0)
  const [pSecIdx,setPSecIdx]=useState(0)

  // CRUD Modal state for project sources
  const [modalOpen,setModalOpen]=useState(false)
  const [editId,setEditId]=useState('')
  const [form,setForm]=useState({filename:'core_kernel.hpp',language:'cpp',title:'',summary:'',code:'',secTitle:'',secDetail:'',secQ:'',secAnswer:''})

  // Built-in state
  const [i,select]=useState(findStep(sourceRange[0])),[visible,show]=useState(false),[selected,choose]=useState(''),[selInfo,setSelInfo]=useState(null),[selDismissed,setSelDismissed]=useState(false),[full,expand]=useState(false)
  const [wrap,toggle]=useState(true),[tab,change]=useState(sourceRange[2]==='notes'?'notes':'guide'),[small,side]=useState('explain')
  const [wide,adjust]=useStored('source-split',35),[quickProv,setQuickProv]=useStored('source-quick-provider','chatgpt')
  const [mentorPreset,setMentorPreset]=useState(null),[pinnedSnippet,setPinnedSnippet]=useState(null),[pickedHitIdx,setPickedHitIdx]=useState(0)
  const [quickAddOpen,setQuickAddOpen]=useState(false)
  const [quickSynForm,setQuickSynForm]=useState({langLabel:'CUDA / C++',symbol:'',meaning:'',example:'',pitfall:''})
  const [jumpLine,setJumpLine]=useState(0)
  const {items:customSyntax,addEntry:addSyntaxEntry}=useCustomSyntax()
  const editor=useRef(null),host=useRef(null),active=useRef(null),codeWrap=useRef(null)

  useEffect(()=>{
    const onAnchorJump=ev=>{
      const anc=ev.detail
      if(!anc)return
      if(anc.sourceId==='__builtin__'){
        setSrcMode('builtin')
        showRange([anc.startLine||1,anc.endLine||anc.startLine||1])
      }else{
        const idx=(proj.sources||[]).findIndex(d=>d.id===anc.sourceId)
        if(idx>=0){
          setSrcMode('project');setDocIdx(idx)
          const secs=proj.sources[idx].sections||[]
          const si=secs.findIndex(x=>(anc.startLine||1)>=x.a&&(anc.startLine||1)<=x.b)
          setPSecIdx(si>=0?si:0)
          setJumpLine(anc.startLine||1)
          change('guide')
        }
      }
    }
    window.addEventListener('edgelab:jump-source-anchor',onAnchorJump)
    return()=>window.removeEventListener('edgelab:jump-source-anchor',onAnchorJump)
  },[proj.sources,showRange])
  useEffect(()=>{
    if(!jumpLine||!editor.current)return
    requestAnimationFrame(()=>{editor.current?.revealLineInCenter(jumpLine);setJumpLine(0)})
  },[jumpLine,docIdx,srcMode])
  const handleSelect=(text,info)=>{
    choose(text)
    setSelInfo(text.trim()?info||null:null)
    setSelDismissed(false)
    setQuickAddOpen(false)
    setPickedHitIdx(0)
  }

  // Sync automatically whenever active project changes: custom projects stay isolated even when empty!
  const prevProjRef=useRef(proj.id+':'+projSources.length)
  useEffect(()=>{
    const sig=proj.id+':'+projSources.length
    if(sig===prevProjRef.current)return
    prevProjRef.current=sig
    if(!isBuiltinProject(proj)||projSources.length>0){
      setSrcMode('project');setDocIdx(0);setPSecIdx(0);show(false);choose('');setSelInfo(null);setPinnedSnippet(null)
    }else{
      setSrcMode('builtin')
    }
  },[proj,projSources.length])

  // Explicit sourceRange jump from built-in lessons switches to built-in view cleanly
  const firstRange=useRef(true)
  useEffect(()=>{
    if(firstRange.current){firstRange.current=false;return}
    setSrcMode('builtin')
    select(findStep(sourceRange[0]));show(false);change(sourceRange[2]==='notes'?'notes':'guide');choose('');side('explain')
    if(sourceRange[2]==='notes')expand(false)
  },[sourceRange])

  const wantProj=srcMode==='project'
  const isProj=wantProj&&projSources.length>0
  const projEmpty=wantProj&&!projSources.length&&!isBuiltinProj
  const activeDoc=isProj?(projSources[Math.min(docIdx,projSources.length-1)]||projSources[0]):null
  const projSections=activeDoc?.sections||[]
  const activePSec=isProj?(projSections[Math.min(pSecIdx,Math.max(0,projSections.length-1))]||projSections[0]):null
  const projGroups=useMemo(()=>[...new Set(projSections.map(x=>x.group||'核心流程'))],[projSections])

  const s=isProj?{
    group:activePSec?.group||'核心流程',
    kernel:activeDoc.filename,
    a:activePSec?.a||1,
    b:activePSec?.b||1,
    title:activePSec?.title||activeDoc.title,
    shape:activePSec?.shape||activeDoc.summary||'',
    detail:activePSec?.detail||activeDoc.summary||'',
    q:activePSec?.q||'',
    answer:activePSec?.answer||'',
    lesson:''
  }:guide[i]

  const codeText=isProj?activeDoc.code:data.source.code
  const curRange=isProj?[s.a,s.b]:sourceRange
  const lesson=!isProj?data.lessons.find(v=>v.id===s.lesson):null
  const exact=codeText.split('\n').slice(Math.max(0,s.a-1),s.b).join('\n')
  const notes=!isProj?data.source.guide.filter(g=>g.line>=s.a&&g.line<=s.b).flatMap(g=>g.notes):[]
  const stepList=isProj?projSections:guide
  const curIdx=isProj?Math.min(pSecIdx,Math.max(0,projSections.length-1)):i

  const go=n=>{
    if(isProj){
      if(projSections[n]){setPSecIdx(n);show(false);choose('');setSelInfo(null);setPinnedSnippet(null)}
    }else if(guide[n]){
      showRange([guide[n].a,guide[n].b])
    }
  }

  useEffect(()=>{if(view==='source')requestAnimationFrame(()=>{
    active.current?.scrollIntoView({block:'nearest'})
    editor.current?.layout()
    editor.current?.revealLineNearTop(curRange[0]||1)
  })},[curIdx,docIdx,srcMode,view,sourceRange,full,small])

  const openNewDoc=()=>{
    setEditId('')
    setForm({filename:'core_kernel.hpp',language:'cpp',title:'',summary:'',code:'',secTitle:'',secDetail:'',secQ:'',secAnswer:''})
    setModalOpen(true)
  }
  const openEditDoc=doc=>{
    const s0=doc.sections?.[0]||{}
    setEditId(doc.id)
    setForm({
      filename:doc.filename||'module.hpp',language:doc.language||'cpp',title:doc.title||'',summary:doc.summary||'',
      code:doc.code||'',secTitle:s0.title||'',secDetail:s0.detail||'',secQ:s0.q||'',secAnswer:s0.answer||''
    })
    setModalOpen(true)
  }
  const saveDoc=e=>{
    e.preventDefault()
    const lines=Math.max(1,(form.code||'').split('\n').length)
    const existing=projSources.find(x=>x.id===editId)
    const sections=existing?.sections?.length>1
      ?existing.sections.map((sec,idx)=>idx===0?{...sec,title:form.secTitle.trim()||sec.title,detail:form.secDetail.trim()||sec.detail,q:form.secQ.trim(),answer:form.secAnswer.trim()}:sec)
      :[{id:'sec_'+Date.now(),group:'核心导读',title:form.secTitle.trim()||form.title.trim()||'核心逻辑',a:1,b:Math.min(lines,40),shape:'',detail:form.secDetail.trim()||form.summary.trim()||'精读本段代码的核心原理与边界。',q:form.secQ.trim(),answer:form.secAnswer.trim()}]
    const doc=normalizeSourceDoc({id:editId||undefined,filename:form.filename,language:form.language,title:form.title||form.filename,summary:form.summary,code:form.code,sections})
    if(!doc)return
    const next=editId?projSources.map(x=>x.id===editId?doc:x):[...projSources,doc]
    updateActive({sources:next})
    setSrcMode('project')
    setDocIdx(editId?Math.max(0,next.findIndex(x=>x.id===editId)):next.length-1)
    setPSecIdx(0)
    setModalOpen(false)
    tell(editId?'已更新项目源码精读。':'已为当前项目新增源码精读。')
  }
  const deleteActiveDoc=()=>{
    if(!activeDoc)return
    const next=projSources.filter(x=>x.id!==activeDoc.id)
    updateActive({sources:next})
    setDocIdx(0);setPSecIdx(0)
    if(!next.length)setSrcMode('builtin')
    tell('已删除源码文档：'+activeDoc.title)
  }

  const activeFile=isProj?activeDoc.filename:'stream.cu'
  const activeLang=isProj?(activeDoc.language||'cpp'):'cpp'
  const fileAnchors=useMemo(()=>{
    const curId=isProj?activeDoc.id:'__builtin__'
    return (proj.paperAnchors||[]).filter(a=>a.sourceId===curId||a.filename===activeFile)
  },[proj.paperAnchors,isProj,activeDoc?.id,activeFile])
  const syntaxMatch=useMemo(()=>selected.trim()?fuzzyLookupSyntax(selected,{langHint:activeLang,customEntries:customSyntax,limit:4}):{best:null,hits:[]},[selected,activeLang,customSyntax])
  const instantEntry=syntaxMatch.best?(syntaxMatch.hits[pickedHitIdx]||syntaxMatch.best):null
  const projectMapSummary=useMemo(()=>{
    if(!isProj)return `当前源码：stream.cu（共 ${guide.length} 节：${guide.map(g=>`${g.title}[L${g.a}-${g.b}]`).join(' → ')}）`
    return `本项目源码全局（共 ${projSources.length} 个文件）：`+projSources.map(d=>`${d.filename}（${d.title}：${(d.sections||[]).map(x=>`${x.title}[L${x.a}-${x.b}]`).join('→')}）`).join('；')
  },[isProj,projSources])
  const activeSnippet=selected.trim()?{
    text:selected.trim(),
    startLine:selInfo?.startLine||s.a,
    endLine:selInfo?.endLine||s.b
  }:pinnedSnippet
  const mentorContext=useMemo(()=>{
    if(activeSnippet){
      const rangeLabel=activeSnippet.startLine===activeSnippet.endLine?'第 '+activeSnippet.startLine+' 行':'第 '+activeSnippet.startLine+'–'+activeSnippet.endLine+' 行'
      return [
        `${isProj?proj.name:'SENSORLAB'} · ${activeFile}（${rangeLabel} · 当前小节：${s.title}）`,
        projectMapSummary,
        '选中的代码：\n```'+activeLang+'\n'+activeSnippet.text.slice(0,2600)+'\n```'
      ].join('\n')
    }
    return [`${isProj?proj.name:'SENSORLAB'} · ${activeFile} 行 ${s.a}–${s.b}`,projectMapSummary,s.title,'当前小节代码：\n```'+activeLang+'\n'+exact.slice(0,3200)+'\n```',s.detail].filter(Boolean).join('\n')
  },[activeSnippet,isProj,proj.name,activeFile,activeLang,s.a,s.b,s.title,s.detail,exact,projectMapSummary])
  const mentorScope='source-'+(isProj?activeDoc.id.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,28)+'-'+s.a:s.a)

  const openSideMentor=({prompt='',autoSend=false,provider='',pinSelection=true}={})=>{
    if(pinSelection&&selected.trim()){
      setPinnedSnippet({text:selected.trim(),startLine:selInfo?.startLine||s.a,endLine:selInfo?.endLine||s.b})
    }else if(!selected.trim()&&!pinSelection){
      setPinnedSnippet(null)
    }
    if(full)expand(false)
    if(wide<34)adjust(38)
    change('mentor')
    side('explain')
    setSelDismissed(true)
    if(prompt||provider){
      setMentorPreset({seq:Date.now(),text:prompt,attach:true,autoSend,provider:provider||undefined})
    }
  }
  const question=()=>openSideMentor({pinSelection:Boolean(selected.trim())})
  const quickAsk=(prompt,autoSend=true)=>openSideMentor({prompt,autoSend,provider:quickProv,pinSelection:true})

  const popoverTop=useMemo(()=>{
    if(!selInfo)return 14
    const hostH=codeWrap.current?.clientHeight||420
    if(instantEntry||quickAddOpen){
      // Place expanded instant-syntax card cleanly below the selection so it never covers selected code
      if(selInfo.bottom+220<=hostH)return clamp(selInfo.bottom+10,8,Math.max(8,hostH-64))
      return clamp(selInfo.top-225,8,Math.max(8,hostH-64))
    }
    if(selInfo.top>=58)return clamp(selInfo.top-48,8,Math.max(8,hostH-58))
    return clamp(selInfo.bottom+8,8,Math.max(8,hostH-58))
  },[selInfo,instantEntry,quickAddOpen])
  const openQuickAddSyntax=()=>{
    const snippet=selected.trim().replace(/\s+/g,' ').slice(0,72)
    const lang=activeLang==='python'?'PyTorch / Python':activeFile.endsWith('.cu')?'CUDA / C++':'C++17'
    setQuickSynForm({langLabel:lang,symbol:snippet,meaning:'',example:selected.trim().slice(0,220),pitfall:''})
    setQuickAddOpen(v=>!v)
  }
  const saveQuickSyntax=e=>{
    e.preventDefault()
    const created=addSyntaxEntry({...quickSynForm,signature:quickSynForm.symbol})
    if(!created)return
    setQuickAddOpen(false)
    tell(`已将「${created.symbol.slice(0,28)}」收录进本地语法表，下次划选自动秒答！`)
  }

  return <div className={cx('sourcePage',full&&'fullSource','src-'+small)}>
    {!full&&<aside className="sourceRail scroll" data-testid="source-rail">
      <div className="projSyncBox">
        <div className="row">
          {projects.length>1?<select className="projSyncSelect" aria-label="切换研究项目" value={proj.id} onChange={e=>selectProject(e.target.value)}>
            {projects.map(p=><option key={p.id} value={p.id}>{p.name||'未命名项目'}</option>)}
          </select>:<b className="projSyncTitle" title={proj.name}>{proj.name||'当前项目'}</b>}
          <Btn size={12} className="mini square" icon={Plus} title="为当前项目新增源码精读" data-testid="src-add-btn" onClick={openNewDoc}/>
          <Btn size={12} className="mini square" icon={Compass} title="管理项目或让 AI 生成源码精读" onClick={()=>openModal('blueprint')}/>
        </div>
        {(!isBuiltinProj||projSources.length>0)&&<div className="projModePills" role="group" aria-label="源码来源">
          <button type="button" data-testid="src-mode-project" className={cx(wantProj&&'active')} onClick={()=>setSrcMode('project')}>本项目 ({projSources.length})</button>
          <button type="button" data-testid="src-mode-builtin" className={cx(!wantProj&&'active')} onClick={()=>setSrcMode('builtin')}>内置参考</button>
        </div>}
      </div>

      {projEmpty?<div className="projEmptyCard" data-testid="source-rail-empty">
        <BookOpen size={18}/>
        <b>尚未添加本项目源码</b>
        <p>新项目保持独立，不展示其他方向的参考源码。</p>
        <button type="button" className="projEmptyPrimary" onClick={()=>openModal('blueprint')}>AI 一键生成本项目四件套</button>
        <button type="button" className="projEmptyGhost" onClick={openNewDoc}>+ 手动新增源码精读</button>
      </div>:isProj?<>
        <header>
          <div className="row">
            <h2>项目源码</h2>
            <span className="push"/>
            <Btn size={12} className="mini square" icon={Pencil} title="编辑当前源码" data-testid="src-edit-btn" onClick={()=>openEditDoc(activeDoc)}/>
            <Btn size={12} className="mini square" icon={Trash2} title="删除当前源码" data-testid="src-del-btn" onClick={deleteActiveDoc}/>
          </div>
          {projSources.length>1?<select className="projDocPick" aria-label="选择项目源码文件" value={docIdx} onChange={e=>{setDocIdx(+e.target.value);setPSecIdx(0)}}>
            {projSources.map((d,idx)=><option key={d.id} value={idx}>{d.filename} · {d.title}</option>)}
          </select>:<small>{activeDoc.filename} · {codeText.split('\n').length} 行</small>}
        </header>
        {projGroups.map((name,j)=><section key={name}>
          <h4><span>{two(j+1)}</span>{name}</h4>
          {projSections.map((g,k)=>(g.group||'核心流程')===name?<button key={g.id||k} ref={k===curIdx?active:null} onClick={()=>go(k)} className={cx(curIdx===k&&'active')}>
            <span>{g.title}</span><small>{g.a}–{g.b}</small>
          </button>:null)}
        </section>)}
      </>:<>
        <header><h2>阅读路线</h2><small>SENSORLAB · 128 行 CUDA</small></header>
        {builtinGroups.map((name,j)=><section key={name}>
          <h4><span>{two(j+1)}</span>{name}</h4>
          {guide.map((g,k)=>g.group===name?<button key={k} ref={k===i?active:null} onClick={()=>go(k)} className={cx(i===k&&'active')}>
            <span>{g.title}</span><small>{g.a}–{g.b}</small>
          </button>:null)}
        </section>)}
      </>}
    </aside>}

    <div className="compactSrcNav"><select aria-label="源码小节" value={curIdx} onChange={e=>go(+e.target.value)}>{stepList.map((g,n)=><option key={n} value={n}>{two(n+1)} · {g.title}</option>)}</select><Switcher items={[[ 'explain','导读'],['text','代码']]} value={small} onChange={side}/></div>
    {projEmpty?<section className="projEmptyStage" data-testid="source-project-empty">
      <div className="projEmptyStageBox">
        <Code2 size={32}/>
        <h2>「{proj.name||'当前项目'}」尚未生成核心源码精读</h2>
        <p>为避免把无关方向的示例混进你的新研究方向，这里保持干净空白。你可以让内置 Codex / Gemini 一键为本项目生成核心源码与分段导读，或手动粘贴论文/工程代码建立精读笔记。</p>
        <div className="row">
          <Btn look="primary" icon={Sparkles} onClick={()=>openModal('blueprint')}>AI 一键生成本项目四件套</Btn>
          <Btn look="outline" icon={Plus} onClick={openNewDoc}>手动新增源码精读</Btn>
          <Btn icon={BookOpen} onClick={()=>setSrcMode('builtin')}>查看内置参考源码</Btn>
        </div>
      </div>
    </section>:<section className="sourceMain" ref={host} style={{'--guide':wide+'%'}}>
      <div className="sourceCode">
        <header data-testid="source-editor-header" className="editorHead">
          <div className="fileTab"><CppIcon/><span>{isProj?activeDoc.filename:'stream.cu'}</span></div>
          <Label color={isProj?'accent':'muted'}>{isProj?'项目专属源码':'只读副本'}</Label><span className="push"/>
          <div className="headActions">
            {isProj?<Btn icon={Pencil} title="编辑当前源码" onClick={()=>openEditDoc(activeDoc)}>编辑</Btn>:
              <Btn icon={Vs} busy={work.opening} title="用 VS Code 打开源码副本" onClick={()=>work.vs(true,sourceRange[0])}>VS Code</Btn>}
            <Btn icon={Search} title="查找" onClick={()=>editor.current?.getAction('actions.find')?.run()}/>
            <Btn icon={WrapText} title="切换自动折行" onClick={()=>toggle(v=>!v)}/>
            <Btn icon={full?Minimize2:Maximize2} title={full?'返回导读':'聚焦阅读'} onClick={()=>expand(!full)}/>
          </div>
        </header>
        <div className="pathLabel"><span>{isProj?proj.name:'SENSORLAB'}</span><ChevronRight size={13}/><span>{isProj?'project':'edge'}</span><ChevronRight size={13}/><span>{isProj?activeDoc.filename:'stream.cu'}</span><ChevronRight size={13}/><b>{s.title}</b><span className="push"/>{curRange[0]} – {curRange[1]}</div>
        <div className="sourceEditorWrap" ref={codeWrap}>
          <Editor filename={isProj?('proj-'+activeDoc.id+'-'+activeDoc.filename):'stream.cu'} language={activeLang} handle={editor} readOnly value={codeText} wrap={wrap} font={settings.font||15} highlight={curRange} onSelection={handleSelect}/>
          {selected.trim()&&!selDismissed&&<div className={cx('srcQuickPop',instantEntry&&'hasInstant')} data-testid="source-selection-popover" style={{top:popoverTop+'px'}}>
            {instantEntry&&<div className="srcInstantCard" data-testid="syntax-instant-card">
              <div className="row srcInstantHead">
                <span className="syntaxLangTag"><Zap size={11}/>语法表秒答 · {instantEntry.langLabel}</span>
                <b>{instantEntry.symbol}</b>
                {syntaxMatch.hits.length>1&&<div className="srcInstantAlts">{syntaxMatch.hits.slice(0,3).map((h,hi)=><button key={h.id} type="button" className={cx(hi===pickedHitIdx&&'active')} onClick={()=>setPickedHitIdx(hi)}>{h.symbol}</button>)}</div>}
                <span className="push"/>
                <button type="button" className="srcQuickClose" aria-label="关闭划选菜单" onClick={()=>setSelDismissed(true)}><X size={13}/></button>
              </div>
              <code className="srcInstantSig">{instantEntry.signature}</code>
              <p className="srcInstantMeaning">{instantEntry.meaning}</p>
              {instantEntry.example&&<pre className="srcInstantEx">{instantEntry.example}</pre>}
              {instantEntry.pitfall&&<small className="srcInstantPit">避坑：{instantEntry.pitfall}</small>}
            </div>}
            <div className="srcQuickBar">
              <span className="srcQuickMeta">{selInfo?(selInfo.startLine===selInfo.endLine?'L'+selInfo.startLine:'L'+selInfo.startLine+'–'+selInfo.endLine):'已选'} · {instantEntry?'已秒答，也可追问项目全局':'未命中本地语法表'}</span>
              <select className="srcQuickEngine" aria-label="选择解读模型引擎" value={quickProv} onChange={e=>setQuickProv(e.target.value)}>
                <option value="chatgpt">ChatGPT 聊天</option>
                <option value="gemini">Gemini 反重力</option>
                <option value="codex">Codex 工程</option>
              </select>
              <button type="button" className="srcQuickPrimary" data-testid="src-quick-explain" onClick={()=>quickAsk(CONCISE_EXPLAIN_PROMPT,true)}><Zap size={13}/>{instantEntry?'结合项目问导师':'什么意思 / 怎么用'}</button>
              <button type="button" className="srcQuickBtn" data-testid="src-quick-syntax" onClick={()=>quickAsk(CONCISE_SYNTAX_PROMPT,true)}>基本语法</button>
              <button type="button" className="srcQuickBtn" data-testid="src-quick-add-syntax" onClick={openQuickAddSyntax}><Plus size={13}/>{quickAddOpen?'收起':'收录语法'}</button>
              <button type="button" className="srcQuickBtn" data-testid="src-quick-draft" onClick={()=>quickAsk('',false)}><MessageSquareText size={13}/>侧栏问</button>
              <button type="button" className="srcQuickBtn" onClick={()=>addFrom('请把下面这段源码涉及的计算，改成一道适合手算的数值题，用新数据检验原理。\n'+selected.slice(0,1500))}>转练习</button>
              {!instantEntry&&<button type="button" className="srcQuickClose" aria-label="关闭划选菜单" onClick={()=>setSelDismissed(true)}><X size={13}/></button>}
            </div>
            {quickAddOpen&&<form className="srcQuickAddForm" data-testid="src-quick-add-form" onSubmit={saveQuickSyntax}>
              <div className="row">
                <input placeholder="分类（如 CUDA / C++17）" value={quickSynForm.langLabel} onChange={e=>setQuickSynForm(f=>({...f,langLabel:e.target.value}))}/>
                <input data-testid="src-quick-add-symbol" placeholder="写法/符号 *" value={quickSynForm.symbol} onChange={e=>setQuickSynForm(f=>({...f,symbol:e.target.value}))}/>
              </div>
              <input data-testid="src-quick-add-meaning" placeholder="一句话记下它的作用与怎么读 *" value={quickSynForm.meaning} onChange={e=>setQuickSynForm(f=>({...f,meaning:e.target.value}))}/>
              <div className="row">
                <input placeholder="避坑/备注（可选）" value={quickSynForm.pitfall} onChange={e=>setQuickSynForm(f=>({...f,pitfall:e.target.value}))}/>
                <Btn data-testid="src-quick-add-save" type="submit" size={12} className="mini" look="primary" disabled={!quickSynForm.symbol.trim()||!quickSynForm.meaning.trim()}>收录到语法表</Btn>
              </div>
            </form>}
          </div>}
        </div>
        <footer><span>{selected?'已选 '+selected.length+' 个字符 · 可直接点击上方划选条精炼解读':'划选任意代码即可在侧栏精炼解释含义、基本语法与用法'}</span><span className="push"/>{selected&&<Btn onClick={()=>addFrom('请把下面这段源码涉及的计算，改成一道适合手算的数值题，用新数据检验原理。\n'+selected.slice(0,1500))}>转成练习</Btn>}{full&&current&&<Btn icon={ArrowLeft} data-testid="source-back-focus" onClick={()=>goView('learn')} title={'返回当前练习：'+current.title}>返回练习</Btn>}<CopyButton label="复制" text={selected||exact}/><Btn look="soft" icon={Sparkles} data-testid="source-ask-btn" onClick={question}>侧栏问导师</Btn></footer>
      </div>
      {!full&&<>
        <Drag onMove={x=>{const r=host.current.getBoundingClientRect();adjust(clamp(100*(r.right-x)/r.width,26,56))}} reset={()=>adjust(35)}/>
        <aside className={cx('walkPanel',tab==='mentor'&&'mentorMode')} data-testid="source-walk-panel">
          {tab==='mentor'?<div className="walkMentorHead">
            <Label color="accent">{activeFile}</Label>
            <span className="walkMentorCtx">{activeSnippet?('已选 L'+activeSnippet.startLine+(activeSnippet.endLine!==activeSnippet.startLine?'–'+activeSnippet.endLine:'')+' · '+activeSnippet.text.length+' 字'):('第 '+s.a+'–'+s.b+' 行 · '+s.title)}</span>
            <span className="push"/>
            {activeSnippet&&!selected.trim()&&<button type="button" className="walkClearPin" onClick={()=>setPinnedSnippet(null)}>改看整节</button>}
          </div>:<div className="walkTitle">
            <div className="row"><Label>{s.kernel}</Label><small>第 {s.a}–{s.b} 行</small><span className="push"/><small>{two(curIdx+1)} / {stepList.length}</small></div>
            <h2>{s.title}</h2>
            <div className="walkProgress">{stepList.map((v,k)=><button key={k} onClick={()=>go(k)} title={v.title} className={cx(k===curIdx&&'active',k<curIdx&&'before')}/>)}</div>
          </div>}
          <div data-testid="tab-strip" className="tabRow">
            <button className={cx(tab==='guide'&&'active')} onClick={()=>change('guide')}><BookOpen size={15}/>分步导读</button>
            <button className={cx(tab==='notes'&&'active')} onClick={()=>change('notes')}><NotebookPen size={15}/>源码笔记</button>
            <button className={cx(tab==='mentor'&&'active')} data-testid="source-mentor-tab" onClick={()=>change('mentor')}><Sparkles size={15}/>导师精讲</button>
          </div>
          {tab!=='mentor'&&<div className="walkBody scroll" key={(isProj?activeDoc.id:'b')+'-'+s.a}>
            {tab==='guide'?<>
              {s.shape&&<div className="shapeBlock"><Layers size={16}/>{s.shape}</div>}
              <p><Inline>{s.detail}</Inline></p>
              {notes.length>0&&<details className="generated"><summary>展开中文注释 · {notes.length} 条</summary>{notes.map((t,j)=><p key={j}>{t}</p>)}</details>}
              {s.q&&<div className="selfTest"><h4><Lightbulb size={16}/>想一想</h4><p>{s.q}</p>
                {visible?<p className="answer">{s.answer}</p>:<Btn onClick={()=>show(true)} look="outline">核对理解</Btn>}</div>}
              {fileAnchors.length>0&&<div className="srcAnchorBox" data-testid="source-paper-anchors">
                <h4><Link2 size={14}/>关联论文公式锚点（{fileAnchors.length}）</h4>
                {fileAnchors.map(a=><div key={a.id} className="srcAnchorRow">
                  <button type="button" className="srcAnchorJump" onClick={()=>{
                    editor.current?.revealLineInCenter(a.startLine||1)
                  }}>
                    <b>L{a.startLine}–{a.endLine} · {a.note}</b>
                    <small>《{a.paperTitle}》第 {a.page} 页</small>
                  </button>
                  <Btn size={12} className="mini" look="outline" onClick={()=>{
                    goView('papers')
                    setTimeout(()=>window.dispatchEvent(new CustomEvent('edgelab:jump-paper',{detail:{paperKey:a.paperKey,page:a.page}})),40)
                  }}>回论文 P.{a.page}</Btn>
                </div>)}
              </div>}
              {current&&current.id!==s.lesson&&<button className="goLink backLink" data-testid="source-return" onClick={()=>goView('learn')}><ArrowLeft size={18}/><span><small>返回刚才的练习（保持原路线）</small><b>{current.title}</b></span><ArrowRight size={16}/></button>}
              {lesson&&<button className="goLink" onClick={()=>goLesson(s.lesson)}><Code2 size={18}/><span><small>{current?.id===s.lesson?'返回当前练习':'本节对应端侧练习'}</small><b>{lesson.title}</b></span><ArrowRight size={16}/></button>}
              <Btn className="askSrc" icon={Sparkles} onClick={question}>在侧栏请导师精讲</Btn>
            </>:<Note id={'source:'+(isProj?activeDoc.id.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,24)+':'+s.a:s.a)} placeholder={'用自己的话解释「'+s.title+'」…'}/>}
          </div>}
          <div className="walkCoachSlot" data-testid="source-mentor-panel" hidden={tab!=='mentor'}>
            <Coach
              role="mentor"
              scope={mentorScope}
              visible={tab==='mentor'&&!full&&view==='source'}
              context={mentorContext}
              defaultAttach
              preset={mentorPreset}
              lead={activeSnippet?'已锁定你选中的代码片段。可在上方切换 ChatGPT（聊天）/ Codex / Gemini（反重力）并在下方选模型。':'对照左侧源码直接提问，或在左侧划选任意代码行一键获取精炼解释。'}
              suggestions={[
                '用 150 字精炼讲清这段代码是什么意思、基本语法和怎么用',
                '拆解这里最关键的参数和 3 行最小使用示例',
                '这段代码在工程里最容易踩什么坑？'
              ]}
            />
          </div>
          {tab!=='mentor'&&<footer><Btn icon={ChevronLeft} disabled={!curIdx} onClick={()=>go(curIdx-1)}>上一节</Btn><span className="push"/>{curIdx===stepList.length-1?<Btn look="primary" onClick={()=>goLesson(isProj&&proj.lessonIds?.[0]?proj.lessonIds[0]:'warp_lane')}>去做练习</Btn>:<Btn look="outline" onClick={()=>go(curIdx+1)}>下一节<ChevronRight size={14}/></Btn>}</footer>}
        </aside>
      </>}
    </section>}

    {modalOpen&&<Modal width="640px" title={editId?'编辑项目源码精读':'新增项目源码精读'} icon={Code2} onClose={()=>setModalOpen(false)} foot={<>
      <Btn onClick={()=>setModalOpen(false)}>取消</Btn>
      <div className="push"/>
      <Btn look="primary" onClick={saveDoc} disabled={!form.title.trim()&&!form.code.trim()}>保存源码精读</Btn>
    </>}>
      <form className="bpCrudForm" onSubmit={saveDoc}>
        <div className="bpFormGrid">
          <input placeholder="文件名，如 ekf_update.hpp" value={form.filename} onChange={e=>setForm(f=>({...f,filename:e.target.value}))}/>
          <input placeholder="源码模块标题 *" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))}/>
          <input className="span2" placeholder="一句话概括本模块解决什么工程问题" value={form.summary} onChange={e=>setForm(f=>({...f,summary:e.target.value}))}/>
          <textarea className="span2 mono" rows={8} placeholder="粘贴或编写核心源码（C++ / Python / CUDA）…" value={form.code} onChange={e=>setForm(f=>({...f,code:e.target.value}))}/>
          <input placeholder="导读小节标题（可选）" value={form.secTitle} onChange={e=>setForm(f=>({...f,secTitle:e.target.value}))}/>
          <input placeholder="自测思考题（可选）" value={form.secQ} onChange={e=>setForm(f=>({...f,secQ:e.target.value}))}/>
          <textarea className="span2" rows={2} placeholder="核心原理解析与边界条件" value={form.secDetail} onChange={e=>setForm(f=>({...f,secDetail:e.target.value}))}/>
          <input className="span2" placeholder="思考题参考解答（可选）" value={form.secAnswer} onChange={e=>setForm(f=>({...f,secAnswer:e.target.value}))}/>
        </div>
      </form>
    </Modal>}
  </div>
}
