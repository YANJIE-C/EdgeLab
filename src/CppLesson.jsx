import Engineering from './features/Engineering'
import Syntax from './features/Syntax'
import TraceVisual from './features/TraceVisual'
import {useNavigation,useCatalog,usePracticeState} from './contexts'
import {useEffect,useState} from 'react'
import {ArrowLeft,ArrowRight,BookOpen,Check,ChevronLeft,ChevronRight,Code2,CornerDownRight,FilePlus2,FlaskConical,Lightbulb,Pause,Play,RotateCcw,ScanLine,TriangleAlert} from 'lucide-react'
import {api,Btn,callText,CopyButton,cx,fmt,Inline} from './shared'
import {principles} from './principles'
import {demoSource,observationSource,standalone} from '../content/cpp-program.mjs'

export function Trace({l,openWhy,active,guided=false}){
  const [i,select]=useState(0),[playing,play]=useState(false)
  const [info,result]=useState(null),[busy,setBusy]=useState(false)
  const {view,goFile}=useNavigation()
  const n=l.steps.length,last=i===n-1,row=l.steps[i],prev=l.steps[i-1]
  const step=j=>{select(j);play(false)}
  const all=demoSource(l)
  useEffect(()=>{
    if(!playing)return
    if(!active||last||(!guided&&view!=='learn')){play(false);return}
    const id=setTimeout(()=>select(i+1),2300)
    return ()=>clearTimeout(id)
  },[i,last,playing,view,active,guided])
  const run=async()=>{
    play(false);setBusy(true);result(null)
    try{const data=await api('cpp-demo',{id:l.id});result(data);select(n-1)}
    catch(e){result({error:e.message})}
    finally{setBusy(false)}
  }
  return <>
    <div className="cppTrace" data-testid="cpp-trace">
      <div data-testid="trace-tools" className="traceTools">
        <span><ScanLine size={15}/>逐行推演 <b>{i+1}</b> / {n}</span>
        <Btn icon={ChevronLeft} title="上一步" size={16} disabled={!i} onClick={()=>step(i-1)}/>
        <Btn icon={playing?Pause:last?RotateCcw:Play} size={14} title={playing?'暂停推演':last?'重播推演':'自动推演'} onClick={()=>{if(last)select(0);play(!playing)}}/>
        <Btn icon={last?RotateCcw:ChevronRight} title={last?'回到第一步':'下一步'} size={15} look="soft" onClick={()=>step(last?0:i+1)}>{last?'重来':'下一步'}</Btn>
      </div>
      <div data-testid="trace-code" className="traceCode" aria-label="点击代码行查看执行后的状态">{l.steps.map(([line],j)=><button key={j} aria-pressed={i===j} title={'第 '+(j+1)+' 步'} onClick={()=>step(j)}><i>{j+1}</i><Syntax text={line}/></button>)}</div>
      <input data-testid="trace-step" className="traceRange" aria-label="推演步骤" type="range" min="1" max={n} value={i+1} onChange={e=>step(+e.target.value-1)}/>
      <div data-testid="trace-board" className="traceBoard" aria-live="polite">
        <TraceVisual l={l} i={i} row={row} prev={prev}/>
        <p><CornerDownRight size={15}/><span><Inline>{row[1]}</Inline></span></p>
      </div>
      {!guided&&<><div className="traceFoot">
        <Btn icon={Play} size={13} busy={busy} onClick={run} title="用本机 Clang 运行这段示例，不改右侧作业，也不计分">编译演示</Btn>
        <Btn icon={FilePlus2} size={14} title="把演示和 main 另存到代码库，独立修改和运行" onClick={()=>goFile(standalone(l))}>改演示</Btn>
        <div className="push"/>
        {info&&!info.error?<span className="traceOK" role="status"><Check size={14}/>实测返回 {fmt(info.value)}</span>:<span>演示不计分</span>}
      </div>
      {info?.error&&<div className="notice warn">{info.error}</div>}
      <details className="traceRaw"><summary>完整演示代码</summary>
        <pre>{all}</pre><CopyButton text={all} label="复制函数"/>
      </details></>}
    </div>
    {!guided&&<button className="traceLearn" onClick={openWhy}><Lightbulb size={17}/><span><b>为什么这样写</b><Inline>{l.why.split('。')[0]+'。'}</Inline></span><ChevronRight size={16}/></button>}
  </>
}

export function CppWhy({l,openCase}){
  const {data}=useCatalog()
  const {goLesson}=useNavigation()
  const prev=data.cpp.find(k=>k.id===l.prev)
  return <div data-testid="cpp-rationale" className="cppWhy">
    <Engineering l={l} why={l.why} choice={l.choice} limit={l.limit}/>
    <h3 className="miniCpp"><Code2 size={16}/>拆开读语法</h3>
    <dl data-testid="syntax-list" className="syntaxList">{l.terms.map(([s,text])=><div key={s}><dt><Syntax text={s}/></dt><dd><Inline>{text}</Inline></dd></div>)}</dl>
    <div data-testid="lesson-continue" className="cppContinue">
      {prev&&<Btn icon={ArrowLeft} size={14} onClick={()=>goLesson(prev.id)}>补一课 · {prev.title}</Btn>}
      <Btn look="soft" onClick={openCase}>换个场景判断<ArrowRight size={14}/></Btn>
    </div>
  </div>
}

export function Decision({l,openWhy}){
  const {onStats,stats}=useCatalog()
  const {tell}=useNavigation()
  const [busy,setBusy]=useState(false)
  const [order]=useState(()=>[...l.id].reduce((a,c)=>a+c.charCodeAt(0),0)%2?[1,3]:[3,1])
  const past=stats.progress[l.id]?.decision
  const [choice,pick]=useState(null)
  const decide=async k=>{
    if(busy)return
    setBusy(true)
    try{const data=await api('decision',{id:l.id,pick:k});onStats(data);pick(k)}
    catch(e){tell(e.message,'warn')}
    finally{setBusy(false)}
  }
  return <div data-testid="decision" className="decision">
    <div className="minorDecision">{past?.correct?'上次判断正确':past?'上次选错了，再想一想':'先选一个方案'}<span>独立于代码成绩</span></div>
    <h3>{l.quiz[0]}</h3>
    {order.map((k,i)=><button key={k} data-testid="decision-option" className={cx('decisionItem',k===choice&&(k===1?'good':'wrong'))} disabled={busy||choice===k} onClick={()=>decide(k)}>
      <b>{i?'B':'A'}</b><span><Inline>{l.quiz[k]}</Inline></span>{k===choice&&(k===1?<Check size={16}/>:<TriangleAlert size={16}/>)}
    </button>)}
    {choice&&<div role="status" data-testid="decision-result" className={cx('choiceNote',choice===1?'good':'wrong')}>
      <b>{choice===1?'判断正确':'再考虑一下'}</b>
      <p><Inline>{l.quiz[choice+1]}</Inline></p>
      {choice===3?<Btn size={14} onClick={openWhy} icon={BookOpen}>回看原理</Btn>:<Btn size={14} onClick={()=>pick(null)} icon={RotateCcw}>再答一次</Btn>}
    </div>}
    <div className="transfer"><small>再换一步</small><p><Inline>{l.transfer}</Inline></p></div>
  </div>
}

export function Observation(){
  const {lesson:l}=useCatalog()
  const {goFile}=useNavigation()
  const {work}=usePracticeState()
  const example=l.tests[0]
  return <div data-testid="observation" className="observeBlock">
    <details><summary>查看判题方式与调用代码</summary>
      <p><Inline>{l.observe}</Inline></p>
      <pre>{observationSource(l)}</pre>
      <div className="observeActions"><code>{callText(l,example)} → {fmt(example.expected)}</code><Btn size={14} icon={FlaskConical} onClick={()=>work.setTab('examples')}>改参数自测</Btn></div>
      <Btn icon={FilePlus2} size={14} title="把当前代码、观察函数和第一组输入组合成独立程序" onClick={()=>goFile(standalone(l,work.doc.code))}>带调用者另存到代码库</Btn>
    </details>
  </div>
}

export function Principle(){
  const {lesson:l,data}=useCatalog()
  const {goLesson}=useNavigation()
  const content=principles[l.id]||l.principles
  if(!content)return null
  const [scene,why,choice,limit,verify,bridge]=content
  const prereq=data.cpp.find(k=>k.id===bridge)
  return <section data-testid="edge-principle" className="edgePrinciple">
    <Engineering l={l} why={why} choice={choice} limit={limit} scene={scene} verify={verify}/>
    {prereq&&<Btn icon={ArrowLeft} size={14} onClick={()=>goLesson(bridge)}>先补 C++ · {prereq.title}</Btn>}
  </section>
}
