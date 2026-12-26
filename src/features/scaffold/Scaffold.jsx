import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,BookOpen,CircleCheck,FileCode2,FilePlus2,HelpCircle,Lightbulb,MessageSquare,Play,RotateCcw,Save,Square,Undo2} from 'lucide-react'
import {Btn,Busy,CopyButton,cx} from '../../shared'
import {useCatalog,useNavigation,useJournalState,usePracticeState} from '../../contexts'
import Editor from '../../Editor'
import {units} from '../../../content/scaffold.mjs'
import {checks,transferClue} from '../../../content/scaffold-checks.mjs'
import {Sensors,TensorTrace,originalPair} from './PackLab'
import {useScaffold} from './useScaffold'
import Path from './Path'
import See from './See'
import Project from './Project'
import Feedback from './Feedback'
import Navigation from './Navigation'
import StudyHeader from './StudyHeader'
import {useStudyStep} from './useStudyStep'
import {askTutor} from './askTutor'
import CppSession from './CppSession'
import '../../styles/scaffold.css'
import '../../styles/pack.css'
import '../../styles/edge-plan.css'

function Preview({state,step}){
  const {unit:u,row,action,busy}=state
  const q=checks[u.id]
  const [pick,set]=useState(row.quiz?q.correct:null)
  const [pair,setPair]=useState(originalPair)
  const sensor=u.id==='pack',trace=sensor&&row.quiz
  return <div className="studyPair" data-testid="study-preview">
    <section className="studyScene">
      <div className="studySmall">手动试一试</div>
      <p>{q.action}</p>{sensor?<Sensors pair={pair} setPair={setPair}/>:<See id={u.id}/>}
      <details className="scWords"><summary><HelpCircle size={15}/>这一步解决什么问题？</summary><p>{u.why}</p></details>
    </section>
    <section className="studyDecision">
      {trace?<><div className="studySmall" data-testid="study-reason"><span className="correct"><CircleCheck size={15}/> {q.reason}</span></div>
        <h2>怎样把两张表交给模型？</h2><TensorTrace pair={pair}/></>:<>
      <div className="studySmall">先判断，再动手</div>
      <h2>{q.question}</h2>
      {q.choices.map((text,i)=><button key={text} type="button" data-testid={'study-pick-'+i} aria-pressed={pick===i}
        className={cx('studyPick',pick===i&&(i===q.correct?'yes':'again'))} disabled={Boolean(busy)||row.quiz}
        onClick={async()=>{const ok=await action('quiz',i);if(ok!==undefined)set(i)}}>
        <span>{'AB'[i]}</span><b>{text}</b>{pick===i&&i===q.correct&&<CircleCheck size={17}/>}
      </button>)}
      <div aria-live="polite" data-testid="study-reason">
        {pick!==null&&<p className={cx('studyWhy',row.quiz?'correct':'retry')}>{row.quiz?q.reason:q.clue}</p>}
      </div></>}
      <div className="studyBottom">
        <Btn icon={ArrowRight} data-testid="study-write" disabled={!!busy} look={row.quiz?'primary':''} onClick={()=>step('write')}>
          {row.quiz?'动手写代码':'我会了，直接写代码'}</Btn>
      </div>
    </section>
  </div>
}

function Recall({state,step,open,finish}){
  const {unit:u,row,busy,action,index,choose,desk}=state
  const q=checks[u.id]
  const [answer,type]=useState(''),[tried,set]=useState(''),[reveal,see]=useState(false)
  const left=desk.units.findIndex(r=>!r.passed)
  const nextIndex=index<units.length-1?index+1:left
  const submit=async e=>{
    e.preventDefault()
    if(busy||!answer.trim()||row.transfer)return
    const ok=await action('transfer',answer)
    if(ok!==undefined)set(answer)
  }
  return <div className="studyPair" data-testid="study-recall">
    <section className="studyScene">
      <div className="studySmall"><CircleCheck size={16}/>你的代码已通过测试</div>
      <p>{u.boundary}</p>
      <details className="scWords"><summary>回看我刚才的写法</summary><pre>{row.code}</pre></details>
      <details className="scWords"><summary>想一想面试官会怎么问</summary><p>{u.transfer}</p></details>
    </section>
    <section className="studyDecision">
      <div className="studySmall">换一个例子</div>
      <h2>{q.change}</h2>
      {row.transfer?<div role="status" data-testid="study-proof"><p className="studyWhy correct">{q.learn}</p></div>:
        <form onSubmit={submit}>
          <label>{q.input}<input autoComplete="off" value={answer} onChange={e=>type(e.target.value)} maxLength={80} data-testid="study-input"/></label>
          {tried===answer&&tried&&<div role="status"><p className="studyWhy retry" data-testid="study-clue">{transferClue(u.id,tried)}</p>
            {!reveal&&<Btn icon={Lightbulb} data-testid="study-explain" onClick={()=>see(true)}>看推导</Btn>}
            {reveal&&<p>{q.learn}</p>}
          </div>}
          <div className="studyBottom"><Btn type="submit" look="primary" busy={busy==='transfer'} disabled={!answer.trim()} data-testid="study-check">核对答案</Btn>
            <Btn onClick={()=>step('write')} icon={ArrowLeft}>返回代码</Btn></div>
        </form>}
      {row.transfer&&<div className="studyBottom">
        <Btn icon={ArrowRight} look="primary" data-testid="study-continue"
          onClick={()=>finish?finish():nextIndex<0?open('project'):choose(nextIndex)}>
          {finish?'记录今天的结果':nextIndex<0?'运行整个工程':'下一节 · '+units[nextIndex].title}</Btn></div>}
    </section>
  </div>
}
function Write({state,step}){
  const {unit:u,row,desk,busy,edit,action,saving,result,solution,hideSolution,flush,conflict}=state
  const {ask}=useNavigation()
  const [undo,keep]=useState(null),[reference,confirm]=useState(false)
  const editor=useRef(null),feedback=useRef(null),hint=useRef(null)
  const blocked=Boolean(conflict||busy)
  const next=()=>step('recall')
  const diagnose=result&&!result.ok&&result.line
  const signature=u.starter.split('\n')[0]
  const hasSignature=row.code.split('\n')[0].replace(/\s/g,'')===signature.replace(/\s/g,'')
  const markers=diagnose?[{line:Math.min(result.line,row.code.split('\n').length),column:result.column||1,message:result.message,severity:'error'}]:[]
  const gotoLine=(n,c=1)=>{
    editor.current?.setPosition({lineNumber:n,column:c})
    editor.current?.revealLineInCenter(n)
    editor.current?.focus()
  }
  useEffect(()=>{editor.current?.updateOptions({readOnly:blocked})},[blocked])
  useEffect(()=>{
    if(result)feedback.current?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[result])
  const changeCode=code=>{
    if(edit({code})===false){
      const e=editor.current
      queueMicrotask(()=>{if(e&&e===editor.current&&e.getValue()===code)e.setValue(row.code)})
    }
  }
  const changeBase=code=>{keep(row.code);edit({code});gotoLine(1)}
  const revealHint=()=>{
    edit({hint:row.hint+1})
    requestAnimationFrame(()=>hint.current?.scrollIntoView({block:'nearest'}))
  }
  const tutor=()=>askTutor(ask,{
    title:u.title+' · PyTorch 练习',scope:'torch-starter-'+u.id,
    question:['我在学用 PyTorch 搭一个两路传感器的工程。',u.question,u.contract,u.task].join('\n'),
    suggestions:[u.transfer,'这个函数为什么放在 '+u.file+' 里？','请给我换一个输入，让我自己推导。'],
    code:row.code,feedback:result?.message,
  })
  return <div className="scExercise studyWrite" data-testid="sc-exercise">
    <div className="scGuide">
      <div className="studySmall">现在要写什么</div>
      <p>{checks[u.id].next}</p>
      <p className="studyContract">{u.contract}</p>
      <details className="scWords"><summary><FileCode2 size={15}/>这个函数在工程里怎么用？</summary><p>{u.context}</p><pre><b>{u.caller}</b>{'\n'+u.call}</pre></details>
      <details className="scWords" open><summary><HelpCircle size={15}/>看懂这几行语法</summary>
        {u.terms.map(([word,detail])=><div key={word}><code>{word}</code><p>{detail}</p></div>)}
      </details>
      <details className="scWords"><summary>{u.id==='pack'?'用图解对照张量和拼接方向':'回看图解'}</summary><See id={u.id}/></details>
      <details className="scWords"><summary>为什么这样写？</summary><p>{u.why}</p><p>{u.boundary}</p></details>
    </div>
    <div className="scLab">
      <div className="scTask"><p>{!row.code.trim()?'从函数头开始，下一行缩进四个空格。':u.id==='pack'&&row.code!==u.starter?'把失联那一路的数值变为零，保留在线读数。再把两个标记拼在每一行的末尾。':u.task}</p>
        {!hasSignature&&<code data-testid="study-signature">{signature}</code>}
        {u.id==='pack'&&<small className="packImport">本页已导入 torch，直接写函数。单独建文件时先写 <code>import torch</code>。</small>}</div>
      <div className="scEditor">
        <div className="scToolbar"><FileCode2 size={15}/><b>{u.file}</b><span>Python</span><span className="push"/>
          <button type="button" title="立即保存草稿" onClick={()=>{flush()}} disabled={blocked} data-testid="sc-save"><Save size={13}/>{saving}</button>
        </div>
        <div className="scMonaco" data-testid="sc-editor" style={{'--lines':Math.max(6,u.starter.split('\n').length)}}>
          <Editor handle={editor} filename={'guided/'+u.file} language="python" wrap={true} font={15} value={row.code}
            markers={markers} ariaLabel="脚手架 Python 编辑器" onChange={changeCode}
            save={()=>{flush()}} run={()=>{if(desk.available)action('check')}}/>
        </div>
        <div className="scTools">
          {busy==='check'?<Btn icon={Square} look="outline" onClick={state.cancel} data-testid="sc-stop">停止</Btn>
            :<Btn look={row.passed?'outline':'primary'} icon={Play} onClick={()=>action('check')} disabled={!desk.available||blocked} data-testid="sc-run">运行测试</Btn>}
          <Btn look="soft" disabled={blocked||row.hint===3} icon={Lightbulb} onClick={revealHint} data-testid="sc-hint">提示 {row.hint}/3</Btn>
          <span className="push"/>
          <Btn disabled={blocked} icon={row.code===u.starter?FilePlus2:RotateCcw} size={14} data-testid="sc-start-over"
            onClick={()=>changeBase(row.code===u.starter?'':u.starter)}>{row.code===u.starter?'从空白写':'恢复起始代码'}</Btn>
          {undo!==null&&<Btn disabled={blocked} icon={Undo2} title="撤回上次重置" data-testid="sc-undo" onClick={()=>{edit({code:undo});keep(null)}}/>}
        </div>
        <Feedback state={state} anchor={feedback} next={next} gotoLine={gotoLine}/>
      </div>
      {diagnose&&<p className="studyDebug">{checks[u.id].debug}</p>}
      {row.hint>0&&<div ref={hint} className="scHints" data-testid="sc-hints">
        {u.hints.slice(0,row.hint).map((s,i)=><p key={s}><b>L{i+1}</b>{s}</p>)}
      </div>}
      <details className="scWords studyExtra"><summary>更多帮助和参考写法</summary><div className="scAfter">
        <Btn icon={BookOpen} disabled={blocked} data-testid="sc-answer" onClick={()=>solution?hideSolution():confirm(!reference)}>{solution?'收起参考':'对照参考实现'}</Btn>
        <Btn icon={MessageSquare} onClick={tutor} data-testid="sc-ask">请导师引导</Btn><span>{row.attempts} 次测试</span>
      </div>
      {reference&&!solution&&<div className="scReveal"><p>先试着写一次更容易发现盲点。打开参考会留下查看记录，不会替换你的代码。</p>
        <Btn look="outline" busy={busy==='solution'} data-testid="sc-confirm" onClick={async()=>{await action('solution');confirm(false)}}>查看参考</Btn>
        <Btn onClick={()=>confirm(false)}>自己再试</Btn></div>}
      {solution&&<div className="scReveal" data-testid="sc-solution"><div className="scToolbar"><b>一种写法</b><span className="push"/><CopyButton text={solution}/></div><pre>{solution}</pre></div>}
      </details>
    </div>
  </div>
}


export function Session({state,open,finish}){
  const {unit:u,row,index,busy,conflict}=state
  const start=row.passed?'recall':row.quiz||row.attempts||row.hint||row.code!==u.starter?'write':'see'
  const [phase,set]=useStudyStep(state.project?state.project+'-'+u.id:u.id,start,row.passed)
  const step=next=>{
    if(busy||conflict)return
    if(next!=='write')state.flush()
    set(next)
  }
  const screen=phase==='recall'&&!row.passed?'write':phase
  return <article className="studyLesson">
    <StudyHeader course="PyTorch · 双传感器分类器" total={units.length} minutes={u.minutes} index={index}
      title={screen==='see'?u.question:screen==='write'?u.title:'换个条件，还能做对吗？'} screen={screen}
      locked={busy||conflict} step={step} seen={row.quiz} passed={row.passed} applied={row.transfer}/>
    {screen==='see'?<Preview state={state} step={step}/>:screen==='write'?<Write state={state} step={step}/>:<Recall state={state} step={step} open={open} finish={finish}/>}
  </article>
}

function restore(key){
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
function route(fallback){
  const sub=location.hash.match(/^#(?:lab\/scaffold|study)\/(map|project|cpp|python)$/)?.[1]
  if(sub==='python'||location.hash==='#lab/scaffold')return 'code'
  return sub||fallback
}

export default function Scaffold(){
  const {data}=useCatalog()
  const {work}=usePracticeState(),{settings}=useJournalState()
  const {labNote}=useNavigation()
  const space=data.spaceId||'default'
  const key='edgelab:focus:v1:'+space
  const [saved]=useState(()=>restore(key))
  const [cppId,cppLesson]=useState(()=>[saved.cppId,settings.lastCpp,settings.last].find(id=>data.cpp.some(l=>l.id===id))||data.cpp[0]?.id)
  const [track,changeTrack]=useState(()=>saved.track==='cpp'&&cppId&&labNote?.id!=='torch'?'cpp':'code')
  const [mode,setMode]=useState(()=>route(track))
  const state=useScaffold(space)
  const {desk,busy,unit,choose,conflict,error,recover}=state
  const root=useRef(null)
  const locked=Boolean(busy||conflict||(mode==='cpp'&&(work.running||work.pending||work.conflict)))
  const open=async value=>{
    if(locked)return
    const cpp=data.cpp.some(l=>l.id===value)
    const dest=typeof value==='number'?'code':cpp?'cpp':value
    if(mode==='cpp'&&work.doc?.dirty&&!(await work.flush()))return
    if(dest!==mode&&!(await state.flush()))return
    if(typeof value==='number')choose(value)
    if(cpp)cppLesson(value)
    if(dest!==mode)setMode(dest)
    const hash='#study'+(dest==='code'?'':'/'+dest)
    if(location.hash!==hash)history.replaceState(null,'',hash)
    root.current?.scrollTo(0,0)
  }
  useEffect(()=>{
    if(mode!=='cpp'&&mode!=='code')return
    changeTrack(mode)
    try{localStorage.setItem(key,JSON.stringify({track:mode,cppId}))}catch{/* Continue without local history. */}
  },[key,cppId,mode])
  useEffect(()=>{
    const linked=()=>{
      if(!location.hash||location.hash.startsWith('#study')||location.hash.startsWith('#lab/scaffold'))setMode(route(track))
    }
    window.addEventListener('hashchange',linked)
    return ()=>window.removeEventListener('hashchange',linked)
  },[track])
  if(!desk)return error?<div className="notice warn" role="alert">{error}<a href="#learn">打开实训台</a></div>:<Busy>读取练习…</Busy>
  const main=mode==='code'||mode==='cpp'
  return <div className="labPage pageScroll scroll studyPage" data-testid="lab-page" ref={root}>
    <Navigation state={state} open={open} mode={mode} track={track} cppId={cppId} locked={locked}/>
    <div className={cx('scSchool',main&&'studyCourse')} data-testid="sc-school">
      {error&&<div className="scAlert" role="alert">{error}{state.saving==='未保存'&&<Btn onClick={()=>state.flush()}>重试保存</Btn>}</div>}
      {conflict&&<div className="scAlert" role="alert">另一个窗口改过本节，当前草稿已暂停保存。<Btn onClick={recover}>下载草稿并载入最新版本</Btn></div>}
      {mode==='code'&&!desk.available&&<div className="scAlert">{desk.disabled?'协作预览里可阅读、答题和编写代码。实际运行请用个人版。':'可以先看例子和保存代码。运行前请配置本机 PyTorch。'}<Btn onClick={()=>open('project')}>查看运行环境</Btn></div>}
      {mode==='cpp'?<CppSession id={cppId} open={open}/>:mode==='code'?<Session key={unit.id} state={state} open={open}/>:mode==='map'?<Path open={open}/>:<Project state={state} open={open}/>}
    </div>
  </div>
}
