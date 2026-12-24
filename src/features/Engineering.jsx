import {useEffect,useRef,useState} from 'react'
import {ArrowUp,Check,FileCode,FilePlus2,FlaskConical,Lightbulb,Play,RotateCcw,TriangleAlert} from 'lucide-react'
import {api,Btn,cx,Inline} from '../shared'
import {useNavigation} from '../contexts'
import {guides} from '../data/engineering'
import {engineeringDemos} from '../../content/engineering-demos.mjs'
import Syntax from './Syntax'

function Experiment({l,demo}){
  const {goFile}=useNavigation()
  const [pick,choose]=useState(null),[busy,run]=useState(false)
  const [result,show]=useState(null),[failure,warn]=useState('')
  const response=useRef(null),firstPick=useRef(null),retryFocus=useRef(false)
  useEffect(()=>{
    if(result&&response.current){
      if(response.current.getClientRects().length)response.current.scrollIntoView({block:'nearest',inline:'nearest'})
      response.current.focus({preventScroll:true})
    }else if(!result&&retryFocus.current){
      retryFocus.current=false
      firstPick.current?.focus({preventScroll:true})
    }
  },[result])
  const test=async()=>{
    if(!pick||busy)return
    run(true)
    warn('')
    try{show(await api('engineering-run',{id:l.id}))}
    catch(e){warn(e.message)}
    finally{run(false)}
  }
  const correct=result?.matched&&pick===result.output
  const save=()=>goFile({standalone:true,name:l.id+'-compare.cpp',from:l.title+' · 工程对照',code:demo.code})
  return <section className="guideExperiment" data-testid="guide-demo" data-point="demo" tabIndex={-1}>
    <div className="guideTag"><FlaskConical size={15}/>先预测，再编译<span>{l.cpp?'C++17':'CPU 算术验证'} · 不计成绩</span></div>
    <h3>{demo.title}</h3>
    <pre tabIndex={0} aria-label="独立示例源码"><Syntax text={demo.code.trimEnd()}/></pre>
    <fieldset disabled={busy||!!result}><legend>{demo.question}</legend>
      <div className="predictOptions">{demo.options.map((s,i)=><button key={s} ref={i===0?firstPick:null} type="button" data-testid="guide-pick" aria-pressed={pick===s} onClick={()=>choose(s)}>
        <span>{'ABC'[i]}</span><code>{s}</code></button>)}</div>
    </fieldset>
    {failure&&<p role="alert">{failure}</p>}
    {result&&<div className={cx('guideOutcome',correct&&'match')} data-testid="guide-output" role="status" tabIndex={-1} ref={response}>
      <b>{correct?<Check size={15}/>:<Lightbulb size={15}/>}{!result.matched?'输出与课程预期不符':correct?'预测一致':'对照一下实际输出'}</b>
      <div>本地输出 <code>{result.output}</code></div>
      {result.matched&&<p><Inline>{demo.explain}</Inline></p>}
    </div>}
    <div className="guideActions">
      {result?<Btn icon={RotateCcw} size={14} data-testid="guide-retry" onClick={()=>{retryFocus.current=true;show(null);choose(null)}}>再试一次</Btn>:
        <Btn icon={Play} look="soft" size={14} data-testid="guide-run" disabled={!pick} busy={busy} onClick={test}>{busy?'编译中…':'本地编译运行'}</Btn>}
      <Btn icon={FilePlus2} size={14} data-testid="guide-edit" onClick={save}>另存到代码库</Btn>
    </div>
  </section>
}

const topics=['它是什么','为什么需要它','解决哪个工程问题','背后的原理','什么时候适合','什么时候换一种写法','在项目里怎么用','对照表','两个常见误区']
function Topic({n,text,children}){
  return <section data-testid="guide-question" data-point={n} className="guideTopic" tabIndex={-1}>
    <h3><span aria-hidden="true">{String(n).padStart(2,'0')}</span>{topics[n-1]}</h3>
    {text&&<p><Inline>{text}</Inline></p>}{children}
  </section>
}

function Cell({value}){
  const permission=value==='允许'||value==='拒绝'
  return <td>{permission?<span className={value==='允许'?'guideYes':'guideNo'}>
    {value==='允许'?<Check size={13}/>:<TriangleAlert size={13}/>}{value}
  </span>:value}</td>
}

function Comparison({g}){
  return <>
    <table className="choiceTable" data-testid="choice-table">
      <caption>{g.title}</caption>
      <thead><tr>{g.head.map(t=><th scope="col" key={t}>{t}</th>)}</tr></thead>
      <tbody>{g.rows.map(([label,a,b])=><tr key={label}>
        <th scope="row">{label}</th><Cell value={a}/><Cell value={b}/>
      </tr>)}</tbody>
    </table>
    {g.foot&&<p className="tableNote"><Inline>{g.foot}</Inline></p>}
  </>
}

export default function Engineering({l,why,choice,limit,scene,verify}){
  const {goSource}=useNavigation()
  const root=useRef(null)
  const g=guides[l.id],demo=engineeringDemos[l.id]
  const rationale=[g?.mechanism||why,g?.fit||choice,g?.limit||limit]
  if(!g)return <>
    <h3 className="edgeQuestion">{scene}</h3>
    <div data-testid="rationale" className="rationale">
      {rationale.map((s,i)=><div key={i}><h3>{topics[i+3]}</h3><p><Inline>{s}</Inline></p></div>)}
    </div>
    <p><b>怎么验证</b><Inline>{verify}</Inline></p>
  </>
  const jump=n=>{
    const item=root.current.querySelector('[data-point="'+n+'"]')
    item.focus({preventScroll:true})
    item.scrollIntoView({block:'start',inline:'nearest'})
  }
  const shortcuts=[[4,'原理'],[7,'项目'],[8,'对照'],[9,'易错']]
  if(demo)shortcuts.push(['demo','编译验证'])
  return <div className="engineering" ref={root} data-testid="guide" data-lesson={l.id}>
    <header className="guideIntro" data-point="start" tabIndex={-1}>
      <h3>{g.question}</h3>
      <nav aria-label="讲解目录" data-testid="guide-nav">
        {shortcuts.map(([n,t])=><button key={n} type="button" onClick={()=>jump(n)}>{n==='demo'?<Play size={12}/>:<span>0{n}</span>}{t}</button>)}
      </nav>
    </header>
    <Topic n={1} text={g.intro}/>
    <Topic n={2} text={g.motive}/>
    <Topic n={3} text={g.problem}/>
    <div data-testid="rationale" className="rationale">
      {rationale.map((s,i)=><Topic key={i} n={i+4} text={s}/>)}
    </div>
    <Topic n={7} text={g.example}>
      {g.source&&<Btn icon={FileCode} size={15} look="outline" data-testid="guide-source" onClick={()=>goSource(g.source)}>查看 stream.cu · 第 {g.source.join('–')} 行</Btn>}
    </Topic>
    <Topic n={8}><Comparison g={g}/></Topic>
    <Topic n={9}>{g.traps.map(([wrong,fix])=><div className="commonTrap" data-testid="guide-trap" key={wrong}>
      <b><TriangleAlert size={14}/><span><Inline>{wrong}</Inline></span></b><p><Inline>{fix}</Inline></p>
    </div>)}</Topic>
    {demo&&<Experiment key={l.id} l={l} demo={demo}/>}
    <div className="guideCheck" data-testid="guide-check"><b><FlaskConical size={15}/>怎么验证</b><p><Inline>{g.check}</Inline></p></div>
    <button type="button" className="guideBack" onClick={()=>jump('start')}><ArrowUp size={14}/>回到讲解开头</button>
  </div>
}
