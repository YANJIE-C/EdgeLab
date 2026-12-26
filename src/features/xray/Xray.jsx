import {useEffect,useRef,useState} from 'react'
import {ArrowRight,BookOpenCheck,Check,ChevronDown,FileSearch,GraduationCap,History,LoaderCircle,MessagesSquare,RefreshCw,ScanText,Send,Square,X} from 'lucide-react'
import {api,Btn,Busy,CopyButton,useStored} from '../../shared'
import {ModelPicker} from '../mentor/Account'
import {draft} from '../mentor/session'
import {extractSource} from './source'
import {usePaperMentor} from './usePaperMentor'
import {Report} from './Report'

const focus={
  codex:'从原理到复现，逐步解释关键选择。给一组能手算的数，说明在不同资源条件下何时值得用、何时会失效。',
  gemini:'从原文证据独立复核结论。检查基线口径、消融和例外，找出最可能改变结论的一项条件，并设计验证。'
}
const prompts=[
  ['手算一步','把这里最关键的式子用一组小数字从头算到尾，注明形状、单位和假设。'],
  ['复述纠错','请检查我的复述，指出误解，再给一个反例让我重试。我的理解是'],
  ['设计复现','能否把论文的关键对照缩成一个设备实验？请说明自变量、对照组、计时边界，以及出现什么结果需要改变判断。']
]

function Composer({tutor,source,meta,item,selection,mode,close}){
  const {provider,label,model,effort,chat}=tutor
  const initial=mode==='read'
  const key=['xray',meta.scope,provider,initial?'read':chat.id].join('/')
  const [text,edit]=useState(()=>draft(key)||(initial?focus[provider]:''))
  const [prepared,inspect]=useState(null),[busy,wait]=useState(false),[error,fail]=useState('')
  const field=useRef(null),review=useRef(null)
  function write(s){draft(key,s);edit(s);inspect(null);fail('')}
  const current=prepared&&prepared.params.model===model&&prepared.params.effort===effort&&
    (initial||prepared.params.chatId===chat?.id&&prepared.params.version===chat?.version)
  const prepare=async()=>{
    wait(true);fail('')
    try{
      const value=await tutor.preview(mode,source,text)
      inspect(value)
      requestAnimationFrame(()=>review.current?.focus({preventScroll:true}))
    }catch(e){fail(e.message)}
    finally{wait(false)}
  }
  const confirm=()=>{
    if(!current||!tutor.canSend)return
    const value=prepared
    inspect(null)
    tutor.send(value,item.title,key)
    close()
  }
  const suggest=s=>{write(s);field.current?.focus()}
  return <section className="xrComposer">
    <div className="xrTitle"><GraduationCap size={16}/><b>{initial?'这次想读懂什么？':'继续追问 '+label}</b>
      {initial&&chat?.messages.length>0&&<Btn size={14} icon={X} title="取消新精读" onClick={close}/>}</div>
    {!current?<div>
      {!initial&&<div className="xrSuggestions">{prompts.map(([name,t])=>
        <button type="button" key={name} onClick={()=>suggest(t)}>{name}</button>)}
        {selection&&<button type="button" onClick={()=>suggest('请对照原文解释这个选段，说明关键假设和适用条件。\n'+selection.slice(0,3300))}>用选段追问</button>}
      </div>}
      <textarea data-testid="xray-question" aria-label="精读问题" ref={field} value={text} disabled={busy} rows={initial?4:3}
        onChange={e=>write(e.target.value)} placeholder="可以写下你自己的推导，看看哪一步需要修正。" maxLength={3600}/>
      <div className="xrPicker">
        <ModelPicker {...tutor} disabled={busy||tutor.busy}/>
      </div>
      <p className="xrCaption">{initial?'预览在本机生成。确认后仅向所选导师发送提取的文字、精读规则和问题。':'沿用该导师的精读对话，仅追加这次问题和教学指引。'}不附加项目记忆、批注或学习记录。</p>
      <Btn look="primary" data-testid="xray-preview" className="xrWide" icon={FileSearch} busy={busy} disabled={!text.trim()||tutor.invalid}
        onClick={prepare}>预览发给 {label} 的内容</Btn>
    </div>:<div className="xrPreview" ref={review} tabIndex={-1} data-testid="xray-preview-box">
      <b>{label} · {model||'离线预览'}{effort?' / '+effort:''}</b>
      <p>{initial?meta.label:'只追加追问'} · 发送正文共 {(prepared.instructions.length+prepared.prompt.length+2).toLocaleString()} 字符</p>
      <p className="xrQuestionSummary">{text}</p>
      <details><summary>查看完整发送文本</summary><pre className="scroll" data-testid="xray-prompt">{prepared.instructions+'\n\n'+prepared.prompt}</pre></details>
      <p className="xrCaption">会使用 {label} 账号额度，服务商及其桌面端可能保留对话。{initial?'只发送文字，图像和公式请对照原件。':'不会重复发送整篇论文。'}</p>
      <div className="xrButtons"><Btn look="outline" onClick={()=>inspect(null)}>返回修改</Btn>
        <CopyButton size={13} label="全文" text={prepared.instructions+'\n\n'+prepared.prompt}/>
        <Btn look="primary" icon={Send} size={14} data-testid="xray-confirm" onClick={confirm} disabled={!tutor.canSend}>确认发给 {label}</Btn></div>
    </div>}
    {error&&<p role="alert" className="xrError">{error}</p>}
  </section>
}

function Summary({meta,source,changeRange}){
  const [selected,show]=useState(0)
  return <div className="xrSummary" data-testid="xray-summary">
    <div className="xrTitle"><ScanText size={15}/><b>{meta.label}</b>
      {meta.kind==='pdf'&&<Btn className="mini" data-testid="xray-range" onClick={changeRange}>选页</Btn>}</div>
    <div className="xrStats">{meta.chars.toLocaleString()} 字符{meta.kind==='pdf'?' · '+(source.pages.length-meta.missing.length)+' 页有文字':' · 无可靠页码'} · 仅提取文字</div>
    {!!meta.missing.length&&<p className="xrError">第 {meta.missing.join('、')} 页未提取到文字，请看原图。</p>}
    <details className="xrSource">
      <summary>检查本地原文与范围</summary>
      <p className="xrCaption">只读取本次选定附件。图像、分栏、上下标或表格可能缺失，引用页码按 PDF 实际页序。</p>
      {meta.kind==='pdf'&&<select value={selected} aria-label="核对原文页" onChange={e=>show(Number(e.target.value))}>
        {source.pages.map((s,i)=><option key={i} value={i}>第 {meta.from+i} 页 · {s.length} 字符</option>)}</select>}
      <pre className="scroll" data-testid="xray-source-text">{source.pages[selected]||'本页没有文字'}</pre>
    </details>
  </div>
}

function Reading({source,meta,active,changeRange,request,...props}){
  const {item,selection}=props
  const [last,remember]=useStored('xray-provider','codex')
  const [screen,show]=useState(request.mentor||(last==='gemini'?last:'codex'))
  const [index,choose]=useState((request.part||1)-1)
  const codex=usePaperMentor('codex',meta,active&&screen==='codex',request.mentor==='codex'?request.chat:'')
  const gemini=usePaperMentor('gemini',meta,active&&screen==='gemini',request.mentor==='gemini'?request.chat:'')
  const [fresh,newReading]=useState(false)
  const tutors=[codex,gemini]
  const tutor=screen==='gemini'?gemini:codex
  const {provider,chat,warning,run,rows}=tutor
  const complete=t=>!!t.chat?.messages?.[1]&&t.chat.messages[0]?.xray?.scope===meta.scope
  const comparable=tutors.every(complete)
  const compare=screen==='both'&&comparable
  const hasReport=complete(tutor)
  const mode=!hasReport||fresh?'read':'ask'
  const scroll=useRef(null)
  const select=v=>{show(v);if(v!=='both')remember(v);newReading(false);if(scroll.current)scroll.current.scrollTop=0}
  useEffect(()=>{
    if(screen!=='both'||comparable)return
    if(gemini.loadFailed)show('gemini')
    else if(codex.loadFailed||codex.ready&&gemini.ready)show('codex')
  },[comparable,screen,codex.ready,gemini.ready,codex.loadFailed,gemini.loadFailed])
  // Offline account status does not prevent comparing two saved local reports.
  if(screen==='both'&&!comparable)return <Busy>读取两位导师的精读记录…</Busy>
  return <>
    <div className="xrMentors" role="group" aria-label="选择精读导师">
      {tutors.map(t=><button type="button" key={t.provider} data-testid={'xray-'+t.provider}
        aria-pressed={screen===t.provider} onClick={()=>select(t.provider)}>
        <span className={'xrDot '+t.provider}/>{t.label}
        {t.busy?<LoaderCircle size={13} className="spin"/>:complete(t)?<Check size={13}/>:null}</button>)}
      <button type="button" title={comparable?'对照同一章节':'两位导师分别读完后可对照'} disabled={!comparable}
        data-testid="xray-compare" aria-pressed={compare} onClick={()=>select('both')}><MessagesSquare size={14}/>对读</button>
    </div>
    <div className="xrBody scroll" ref={scroll}>
      <Summary {...{meta,source,changeRange}}/>
      {!compare&&<>
        {!!rows.length&&<div className="xrHistory">
          <History size={14}/>
          <select aria-label="精读历史" data-testid="xray-history" disabled={tutor.busy} value={chat?.id||''}
            onChange={e=>{newReading(false);tutor.reload(e.target.value)}}>
            {rows.map(r=><option key={r.id} value={r.id}>{new Date(r.updated).toLocaleString('zh-CN',{hour12:false})} · {r.interrupted?'未完成':r.model||'新精读'}</option>)}
          </select>
          {hasReport&&!fresh&&<Btn size={13} className="mini" disabled={tutor.busy} onClick={()=>newReading(true)}>重新精读</Btn>}
        </div>}
        {warning&&<div className="xrError" role="status">{warning}<Btn icon={RefreshCw} className="mini" size={12} onClick={tutor.refresh}>刷新</Btn></div>}
        {chat?.interrupted&&!tutor.busy&&<p className="xrError">原会话未完成。请先检查桌面端，确认后再新建精读。</p>}
        {!hasReport&&!tutor.busy&&<section className="xrPlan">
          <h3>{provider==='codex'?'方法为什么有效？':'证据支持到哪一步？'}</h3>
          <p>{provider==='codex'?'从作者遇到的困难出发，拆开关键设计，跟着一个小例子算到底。':'独立检查基线和消融，找出哪些结论换个设备、数据或网络条件就可能改变。'}</p>
          <div className="xrTrack"><span>主张与起点</span><ArrowRight size={12}/><span>设计与手算</span><ArrowRight size={12}/><span>证据与复现</span></div>
        </section>}
      </>}
      {!compare&&tutor.ready&&!tutor.busy&&mode==='read'&&
        <Composer key={provider+':read'} {...{tutor,source,meta,item,selection,mode}} close={()=>newReading(false)}/>}
      {!compare&&!tutor.ready&&!warning&&<Busy>读取精读历史…</Busy>}
      {hasReport&&<Report key={compare?'compare':chat.id} entries={compare?tutors:[tutor]} {...{meta,index,choose,request,...props}}/>}
      {!compare&&tutor.busy&&<section className="xrLive" data-testid="xray-live">
        <div className="xrTitle"><LoaderCircle size={15} className="spin"/><b>{tutor.label} 正在精读</b>
          <Btn icon={Square} className="mini" size={13} disabled={!run?.busy} onClick={tutor.stop}>停止</Btn></div>
        {run?.text&&<div className="xrStats">已收到 {run.text.length.toLocaleString()} 字符 · 显示最新片段</div>}
        <p>{run?.text?.slice(-900)||'正在梳理材料。切换导师不会中断，刷新页面会停止当前请求。'}</p>
      </section>}
      {!compare&&tutor.ready&&!tutor.busy&&mode==='ask'&&
        <Composer key={provider+':'+chat.id+':'+chat.version} {...{tutor,source,meta,item,selection,mode}} close={()=>newReading(false)}/>}
    </div>
  </>
}

export default function Xray({active,documentState:{doc,error:pdfError},opened,pdf,...props}){
  const index=opened.kind==='text'
  const total=doc?.numPages||0
  const [from,first]=useState('1'),[to,last]=useState('')
  const [state,update]=useState(null),[editing,edit]=useState(false)
  const [progress,setProgress]=useState(null),[error,fail]=useState('')
  const controller=useRef(),started=useRef(false)
  const prepare=async(a,b)=>{
    controller.current?.abort()
    const work=new AbortController()
    controller.current=work
    setProgress(0);fail('')
    try{
      const source=await extractSource({doc,key:pdf.key,opened,from:a,to:b,signal:work.signal,progress:setProgress})
      const meta=await api('paper-xray',{op:'inspect',source},work.signal)
      if(!work.signal.aborted){update({source,meta});edit(false)}
    }catch(e){if(!work.signal.aborted){fail(e.message);edit(true)}}
    finally{if(!work.signal.aborted)setProgress(null)}
  }
  useEffect(()=>()=>controller.current?.abort(),[])
  useEffect(()=>{
    if(!active||started.current||!index&&!doc)return
    started.current=true
    const a=props.request.from||1,b=props.request.to||total
    if(!index){first(String(a));last(String(Math.min(a+79,b)))}
    if(b-a>=80){edit(true);return}
    prepare(a,b)
  },[active,index,doc,total])
  return <section className="xray" data-testid="paper-xray-panel" aria-label="Nature Paper X-Ray" hidden={!active}>
    <header className="xrBrand"><BookOpenCheck size={17}/><span>Nature Paper X-Ray</span>
      <a href="https://github.com/Yuan1z0825/nature-skills/tree/f8896bc3cd762aedb1cd5297174574ea9e36da18/skills/nature-paper-xray" target="_blank" rel="noreferrer">规则 v1.0</a></header>
    {progress!==null?<div className="xrSetup"><Busy>本机提取文字{index?'':' · 已读 '+progress+' 页'}</Busy>
      <Btn onClick={()=>{controller.current?.abort();setProgress(null);edit(true)}}>取消</Btn></div>:
      (editing||!state)?<div className="xrSetup scroll">
        {pdfError&&<p className="xrError">{pdfError}</p>}
        {error&&<p className="xrError" role="alert">{error}</p>}
        {!index&&doc&&<form onSubmit={e=>{e.preventDefault();prepare(Number(from),Number(to))}}>
          <h3>选择精读范围</h3>
          <p>共 {total} 页。每次最多 80 页或 11 万字符。选读只会分析所选范围。</p>
          <div className="xrPages">{[['起始页',from,first],['结束页',to,last]].map(([name,v,set])=>
            <label key={name}>{name}<input aria-label={name} type="number" min="1" max={total} required value={v} onChange={e=>set(e.target.value)}/></label>)}</div>
          <div className="xrButtons"><Btn type="submit" look="primary" icon={ChevronDown} data-testid="xray-extract">本机读取</Btn>
            {state&&<Btn onClick={()=>{first(String(state.meta.from));last(String(state.meta.to));edit(false);fail('')}}>返回原范围</Btn>}</div>
        </form>}
        {!doc&&!index&&!pdfError&&<Busy>正在打开 PDF…</Busy>}
        {index&&error&&<Btn onClick={()=>prepare(0,0)}>重试</Btn>}
      </div>:<Reading key={state.meta.scope} {...state} {...{active,pdf,...props}} changeRange={()=>edit(true)}/>}
  </section>
}
