import {useEffect,useRef,useState} from 'react'
import {ArrowRight,BookOpen,CheckCircle2,ChevronRight,FileCode2,Lightbulb,MessageSquare,Play,Save,Terminal} from 'lucide-react'
import {Btn,Busy,cx,fmt,Inline} from '../../shared'
import {useCatalog,useNavigation,usePracticeState} from '../../contexts'
import {Decision,Trace} from '../../CppLesson'
import {briefs,recallBriefs} from '../../data/engineering'
import {predictions} from '../../../content/cpp-predictions.mjs'
import Editor from '../../Editor'
import StudyHeader from './StudyHeader'
import {useStudyStep} from './useStudyStep'
import {askTutor} from './askTutor'

function Example({l,step,seen,remember}){
  const [answer,set]=useState(''),[wrong,retry]=useState(false)
  const example=l.tests[0],q=predictions[l.id]
  const [revealed,show]=useState(false)
  const submit=e=>{
    e.preventDefault()
    const text=answer.trim().normalize('NFKC').replaceAll('−','-')
    if(text&&Number.isFinite(Number(text))&&Math.abs(Number(text)-example.expected)<=0.001){
      remember()
      retry(false)
    }else retry(true)
  }
  return <div className="studyPair studyCppPair" data-testid="cpp-preview">
    <section className="studyScene">
      <div className="studySmall">点一行，看看执行后发生了什么</div>
      <Trace l={l} active guided/>
      <details className="scWords"><summary>这个问题在什么地方会遇到？</summary><p><Inline>{l.scene}</Inline></p><p><Inline>{l.why}</Inline></p></details>
    </section>
    <section className="studyDecision">
      <div className="studySmall">换成这组输入</div>
      <h2 data-testid="cpp-question">{q.ask}</h2>
      <p className="cppParams">{l.params.map((name,i)=><code key={name}>{name} = {example.args[i]}</code>)}</p>
      {seen?<p className="studyWhy correct" data-testid="cpp-seen">{q.why}</p>:
        <form onSubmit={submit}>
          <label>写下你预测的数字<input value={answer} data-testid="cpp-predict" maxLength={32} inputMode="decimal"
            onChange={e=>{set(e.target.value);retry(false);show(false)}} autoComplete="off"/></label>
          {wrong&&<div role="status">
            <p className="studyWhy retry">{q.clue}</p>
            {revealed?<p data-testid="cpp-prediction-why">{q.why}</p>:
              <Btn type="button" icon={Lightbulb} onClick={()=>show(true)} data-testid="cpp-prediction-help">看推导</Btn>}
          </div>}
          <div className="studyBottom"><Btn type="submit" look="primary" disabled={!answer.trim()} data-testid="cpp-compare">核对预测</Btn>
            <Btn onClick={()=>step('write')} data-testid="cpp-skip">直接写代码</Btn></div>
        </form>}
      {seen&&<div className="studyBottom"><Btn icon={ArrowRight} look="primary" data-testid="cpp-write" onClick={()=>step('write')}>动手写代码</Btn></div>}
    </section>
  </div>
}

function Code({l,step,passed}){
  const {work}=usePracticeState()
  const {stats}=useCatalog()
  const {ask,goLesson}=useNavigation()
  const d=work.doc,r=d.old?null:d.result
  const brief=briefs[l.id]||l
  const hint=stats.progress[l.id]?.hints||0
  const editor=useRef(null),feedback=useRef(null),hintPanel=useRef(null)
  const fail=r?.cases?.find(t=>!t.pass)
  const problem=r?.markers?.find(m=>m.severity==='error')
  const line=r?.errorLine||problem?.line
  const locked=Boolean(work.pending||work.running||work.conflict)
  const jump=n=>{
    editor.current?.setPosition({lineNumber:n,column:problem?.column||1})
    editor.current?.revealLineInCenter(n)
    editor.current?.focus()
  }
  const request=d.review&&recallBriefs[l.id]||brief.request
  const status=work.status==='error'?'保存失败':work.conflict?'保存冲突':d.dirty?'保存中…':'已保存'
  const saved=()=>work.flush(true)
  const help=async()=>{
    await work.hint(hint+1)
    requestAnimationFrame(()=>hintPanel.current?.scrollIntoView({block:'nearest'}))
  }
  useEffect(()=>{editor.current?.updateOptions({readOnly:locked})},[locked])
  useEffect(()=>{if(r)feedback.current?.scrollIntoView({block:'nearest'})},[r])
  const debug=()=>askTutor(ask,{
    title:'C++ · '+l.title,scope:'guided-'+l.id,suggestions:[l.interview,l.transfer],
    question:['我在复习 C++ 的「'+l.title+'」。',request||l.goal,l.observe].join('\n'),
    code:d.code,feedback:r?.hint||problem?.message,
  })
  return <div className="scExercise studyWrite" data-testid="cpp-guided-write">
    <div className="scGuide">
      <div className="studySmall">现在要写什么</div>
      <p><Inline>{l.goal}</Inline></p>
      <p className="studyContract"><Inline>{l.observe}</Inline></p>
      <details className="scWords" open={!d.review}><summary><BookOpen size={14}/>看懂这几行语法</summary>
        {l.terms.map(([word,detail])=><div key={word}><code>{word}</code><p><Inline>{detail}</Inline></p></div>)}
      </details>
      <details className="scWords"><summary>为什么这样写？</summary><p><Inline>{l.why}</Inline></p><p><Inline>{l.choice}</Inline></p></details>
      <details className="scWords"><summary>什么时候不适用？</summary><p><Inline>{l.limit}</Inline></p></details>
    </div>
    <div className="scLab">
      <div className="scTask"><p><Inline>{request}</Inline></p></div>
      <div className="scEditor">
        <div className="scToolbar"><FileCode2 size={15}/><b>{l.file}</b><span>C++17{d.review?' · 独立默写':''}</span><span className="push"/>
          <button type="button" disabled={locked} onClick={saved} data-testid="cpp-guided-save"><Save size={13}/>{status}</button>
        </div>
        <div className="scMonaco" data-testid="cpp-guided-editor" style={{'--lines':Math.min(12,Math.max(6,l.starter.split('\n').length))}}>
          <Editor handle={editor} value={d.code} filename={'guided/'+l.file} language="cpp" font={15} wrap={true}
            ariaLabel="分步练习 C++ 编辑器" markers={r?.markers||[]} onChange={work.edit} save={saved} run={work.run}/>
        </div>
        <div className="scTools">
          <Btn look={passed?'outline':'primary'} icon={Play} busy={work.running} disabled={locked} onClick={work.run} data-testid="cpp-guided-run">运行测试</Btn>
          <Btn look="soft" icon={Lightbulb} disabled={locked||hint>=3} onClick={help} data-testid="cpp-guided-hint">提示 {hint}/3</Btn>
          <span className="push"/>
          <Btn icon={MessageSquare} onClick={debug} data-testid="cpp-guided-ask">请导师引导</Btn>
        </div>
        <section className={cx('scConsole',passed&&'good',r&&!passed&&'miss')} ref={feedback} aria-live="polite" data-testid="cpp-guided-result">
          <div className="scConsoleHead">{passed?<CheckCircle2 size={16}/>:<Terminal size={16}/>}
            <b>{work.running?'正在编译和运行…':passed?'测试通过':!r?'测试结果':r.status==='compile'?'先修正编译错误':'检查这组输入'}</b>
            {!!line&&<button type="button" onClick={()=>jump(line)}>定位第 {line} 行</button>}
            {passed&&<Btn look="primary" icon={ArrowRight} onClick={()=>step('recall')} data-testid="cpp-guided-next">换个例子试试</Btn>}
          </div>
          {!work.running&&(!r?<p>{d.old?'代码已修改，请重新运行。':'按 Ctrl + Enter 运行。先看看起始代码在哪组测试上出错。'}</p>:<>
            {fail&&<><p>输入 {l.params.map((name,i)=>name+' = '+fail.args[i]).join('，')}</p>
              <div className="scDiff"><span>实际 <code>{fmt(fail.actual,6)}</code></span><span>预期 <code>{fmt(fail.expected,6)}</code></span></div></>}
            {r.hint&&!passed&&<p><Inline>{r.hint}</Inline></p>}
            {problem&&<p>{problem.message}</p>}
            {r.raw&&!passed&&<details className="scWords"><summary>编译器原文</summary><pre>{r.raw}</pre></details>}
            {passed&&<p>你的代码通过了本课测试。接下来判断换个使用场景，写法是否还合适。</p>}
          </>)}
        </section>
      </div>
      {hint>0&&<div className="scHints" ref={hintPanel}>{l.tips.slice(0,hint).map((t,i)=><p key={i}><b>L{i+1}</b><Inline>{t}</Inline></p>)}<p>本次使用了提示，会沿用实训台的复习规则。</p></div>}
      <details className="scWords studyExtra"><summary>更多练习工具</summary>
        <p>这里与完整实训台共用代码、提示和测试记录。打开实训台后可查看调用代码、修改输入、独立默写或使用 VS Code。</p>
        <Btn icon={ChevronRight} disabled={locked} onClick={async()=>{if(await work.flush())await goLesson(l.id)}} data-testid="cpp-advanced">在完整实训台打开这道题</Btn>
      </details>
    </div>
  </div>
}

function Lesson({l,open,finish}){
  const {data,stats}=useCatalog(),{work}=usePracticeState()
  const d=work.doc,p=stats.progress[l.id],index=data.cpp.findIndex(k=>k.id===l.id)
  const passed=Boolean(!d.old&&d.result?.status==='pass')
  const applied=passed&&p?.decision?.correct
  const [phase,set,seen,mark]=useStudyStep(l.id+(d.review?'-review':''),passed?'recall':d.review||d.result||d.code!==l.starter?'write':'see',passed)
  const screen=phase==='recall'&&!passed?'write':phase
  const next=data.cpp[index+1]||data.cpp.find(v=>!stats.progress[v.id]?.cleared)
  const why=useRef(null)
  const step=async next=>{
    if(work.running||work.pending||work.conflict)return
    if(screen==='write'&&next!=='write'&&!(await work.flush()))return
    set(next)
  }
  const openWhy=()=>{
    if(!why.current)return
    why.current.open=true
    why.current.scrollIntoView({block:'nearest'})
    why.current.querySelector('summary')?.focus()
  }
  return <article className="studyLesson studyCpp" data-testid="study-cpp">
    <StudyHeader course={'C++ · '+data.cppUnits[l.stage]} index={index} total={data.cpp.length} minutes={l.mins}
      title={screen==='recall'?'换个场景，怎么选？':l.title} screen={screen} step={step}
      locked={work.running||work.pending||work.conflict} seen={seen} passed={passed} applied={applied}/>
    {screen==='see'?<Example l={l} step={step} seen={seen} remember={()=>mark(true)}/>:
      screen==='write'?<Code l={l} step={step} passed={passed}/>:
      <div className="studyPair" data-testid="cpp-guided-recall">
        <section className="studyScene">
          <div className="studySmall"><CheckCircle2 size={16}/>代码已通过测试</div>
          {applied?<p><Inline>{l.choice}</Inline></p>:<><p>刚才的目标是「<Inline>{l.goal}</Inline>」。现在条件变了，先想想什么结果才算正确。</p>
            <details className="scWords"><summary>回看我的代码</summary><pre>{d.code}</pre></details></>}
          <details ref={why} className="scWords"><summary>再看原理与使用边界</summary><p><Inline>{l.why}</Inline></p><p><Inline>{l.choice}</Inline></p><p><Inline>{l.limit}</Inline></p></details>
          <details className="scWords"><summary>面试官会怎么问？</summary><p><Inline>{l.interview}</Inline></p></details>
        </section>
        <section className="studyDecision">
          <Decision l={l} openWhy={openWhy}/>
          {applied&&<div className="studyBottom"><Btn icon={ArrowRight} look="primary" data-testid="cpp-continue"
            onClick={()=>finish?finish():open(next?next.id:'code')}>{finish?'回到今日任务':next?'下一节 · '+next.title:'回到 PyTorch 工程'}</Btn></div>}
        </section>
      </div>}
  </article>
}

export default function CppSession({id,open,finish}){
  const {lesson}=useCatalog(),{work}=usePracticeState()
  const attempted=useRef(null)
  const [failed,retry]=useState(false)
  const ready=work.doc?.id===id&&lesson.id===id
  useEffect(()=>{
    if(ready){attempted.current=null;return}
    if(work.pending||work.running||attempted.current===id)return
    attempted.current=id
    retry(false)
    work.load(id,'lesson',true).then(ok=>{if(!ok)retry(true)})
  },[id,ready,work])
  if(!ready)return failed?<div className="scAlert" role="alert">无法读取练习，原草稿还在。<Btn onClick={()=>{attempted.current=null;retry(false)}}>重试</Btn></div>:<Busy>加载 C++ 练习…</Busy>
  return <Lesson l={lesson} open={open} finish={finish} key={id+String(work.doc.review)}/>
}
