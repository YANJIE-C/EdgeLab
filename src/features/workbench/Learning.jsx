import {briefs,recallBriefs} from '../../data/engineering'
import {useCatalog,usePracticeState,useNavigation} from '../../contexts'
import {useEffect,useRef,useState} from 'react'
import {ArrowDownToLine,BookOpen,Check,ChevronRight,Clock3,Cpu,FileCode,FlaskConical,MessageCircle,RefreshCw,Repeat2,Shuffle,SquareTerminal,Target,Terminal,TextCursorInput} from 'lucide-react'
import {api,Btn,callText,cx,fmt,Inline,Label,saveDownload} from '../../shared'
import {Trace,Observation,Principle,CppWhy,Decision} from '../../CppLesson'
import {Stepper} from '../../shell/Top'
import Sandbox from '../../Sandbox'
import Visuals from '../../Visuals'
import Primer from '../../Primer'

function Variant({l}){
  const [quiz,question]=useState(null),[answer,write]=useState(''),[show,check]=useState(false)
  const quizStart=async()=>{
    try{const next=await api('quiz',{id:l.id});question(next);write('');check(false)}
    catch{question(l.tests[0])}
  }
  const right=quiz&&answer.trim()&&Math.abs(Number(answer)-quiz.expected)<=.001
  return (
    <div className="extension">
      <h3><Shuffle size={16}/>换一组输入</h3>
      <p>{l.cpp?'预测测试程序的观察值，再用“自测沙盒”验证。':'先预测返回值，再写程序验证。'}小数允许误差 0.001。</p>
      {quiz?<>{quiz.relatedTo&&<div className="quizMemory"><span>从错例再出发</span><code>{callText(l,quiz.relatedTo)} → {fmt(quiz.relatedTo.expected,6)}</code><p>这次换了 {quiz.relatedTo.changed.map(i=>l.params[i]).join('、')}。试着预测下面这组输入。</p></div>}<code className="sampleCall">{callText(l,quiz)}</code><form className="row" onSubmit={e=>{e.preventDefault();check(true)}}><input aria-label="预测结果" type="number" step="any" required placeholder="你的预测" value={answer} onChange={e=>{write(e.target.value);check(false)}}/><Btn look="outline" onClick={()=>{if(answer.trim())check(true)}}>核对</Btn><Btn icon={RefreshCw} title="再换一组" onClick={quizStart}/></form>
        {show&&<div className={cx('notice',right?'ok':'warn')}>{right?'答对了。现在试着解释为什么。':'参考值为 '+fmt(quiz.expected,6)+'。'+l.tips[0]}</div>}</>:<Btn icon={Shuffle} look="outline" onClick={quizStart}>生成一道变式</Btn>}
    </div>
  )
}

const sections=[
  ['trace','任务与推演','任务',Target],['why','原理与边界','原理',BookOpen],
  ['case','对照与判断','对照',FlaskConical],['transfer','迁移与面试','面试',MessageCircle]
]
function FreePractice(){
  const {lesson:l}=useCatalog()
  const {work}=usePracticeState()
  const {goFile}=useNavigation()
  return <div data-testid="learning-pane" className="theory scroll freeTheory">
    <div data-testid="practice-location" className="crumb"><SquareTerminal size={15}/>C++17<span>/</span>本地练习</div>
    <h1>自由练习</h1>
    <p>写一个完整的 C++ 程序，用 <code>std::cin</code> 读取输入。右侧控制台会显示标准输出和编译错误。</p>
    <h3 className="minorHead"><Terminal size={17}/>标准输入</h3>
    <textarea className="stdio" aria-label="标准输入" placeholder="如 3 8 5，用空格或换行分隔" value={work.stdin} onChange={e=>work.setStdin(e.target.value)} maxLength={12000}/>
    <div className="guideBlock"><h3><Cpu size={17}/>运行环境</h3><p>本地 Clang 编译为 WebAssembly，在独立的 WASI 环境执行。支持常用标准库，无本机文件与网络权限。运行限制为 2 秒、64 MiB 内存和 32 KB 输出。这里没有 CUDA 设备或 C++ 异常支持。</p></div>
    <Btn look="soft" icon={FileCode} onClick={()=>goFile({name:l.file,code:work.doc.code,from:l.title})}>另存到代码库</Btn>
    <Btn look="outline" icon={ArrowDownToLine} onClick={()=>saveDownload(l.file,work.doc.code)}>下载代码</Btn>
  </div>
}

export default function Learning({jump,editCode,active,openExamples,original,review,todo}){
  const {data,lesson:l,stats}=useCatalog()
  const {goLesson,goSource,goInterview,focusLesson}=useNavigation()
  const [guide,showGuide]=useState(!review),[page,setPage]=useState('trace')
  const [compact,shrink]=useState(false),scroll=useRef(null),p=stats.progress[l.id]||{}
  const choose=tab=>{
    setPage(tab)
    if(tab!=='trace')showGuide(true)
    if(scroll.current)scroll.current.scrollTop=0
  }
  useEffect(()=>{
    if(focusLesson?.id===l.id&&sections.some(([k])=>k===focusLesson.part)){
      showGuide(true);choose(focusLesson.part)
      if(focusLesson.part==='case')shrink(true)
    }
  },[focusLesson,l.id])
  useEffect(()=>{if(jump)choose('trace')},[jump])
  if(l.id==='playground')return <FreePractice/>
  const brief=briefs[l.id]||l
  const requestText=(review&&recallBriefs[l.id])||brief.request
  return <article className={cx('theory lessonPanel',l.cpp&&'cppTheory')} data-testid="learning-pane">
    <div className="compactSteps"><Stepper/></div>
    {review&&<div className="reviewMini"><Repeat2 size={15}/>独立默写 · 已保留原答案<Btn onClick={original}>回原题</Btn></div>}
    <div className="lessonTitle"><h1>{l.title}</h1>{p.cleared?<Label icon={Check}>已通过</Label>:<Label>{l.tag}</Label>}<span><Clock3 size={14}/>{l.mins} 分钟</span></div>
      <section className={cx('task',compact&&'briefCollapsed')} data-testid="task-brief">
        <div className="briefHead"><button className="briefToggle" data-testid="brief-toggle" aria-expanded={!compact} onClick={()=>shrink(!compact)}><Target size={15}/>编程任务 <small>{compact?'展开':'收起'}</small></button>
          <button className="editCTA" onClick={editCode} title={l.cta}><TextCursorInput size={14}/>{todo>=0?'定位第 '+(todo+1)+' 行 TODO':'去写代码'}<ChevronRight size={13}/></button>
        </div>
        <p hidden={compact} className="concept"><Inline>{brief.concept}</Inline></p>
        <p hidden={compact} className="request"><b>{review?'独立默写':'动手试试'}</b><Inline>{requestText}</Inline></p>
      </section>
    <div className="cppTabs" role="group" aria-label="本课内容" data-testid="learning-tabs">
      {sections.map(([k,label,short,Icon])=><button key={k} data-testid={'lesson-'+k} data-section={k} data-decision={k==='case'?'':undefined}
        aria-label={label} aria-pressed={page===k} onClick={()=>choose(k)}><Icon size={14}/><span>{label}</span><em>{short}</em>
        {k==='case'&&p.decision&&<i className={p.decision.correct?'good':'wrong'}/>}</button>)}
    </div>
    <div className="lessonContent scroll" data-testid="lesson-content" ref={scroll}>
    <div hidden={page!=='trace'}>
      {l.cpp&&<Observation/>}
      {guide?<>{l.cpp?<Trace l={l} active={active&&page==='trace'} openWhy={()=>choose('why')}/>:
        <Visuals lesson={l} jump={jump} active={active&&page==='trace'}/>}
        <div className="lessonLinks">{!l.cpp&&<Btn icon={BookOpen} onClick={()=>choose('why')}>查看原理与边界</Btn>}
          <Btn icon={FlaskConical} onClick={()=>choose('case')}>{l.cpp?'做对照与判断':'换一组输入'}</Btn></div>
      </>:<div className="independentGuide">
        <div className="independentRow"><span>先不看示例独立重写。原答案保留在练习版里，随时可点「回原题」。</span><Btn look="outline" onClick={()=>showGuide(true)}>展开讲解</Btn></div>
        {l.transfer&&<p className="recallCheck"><b>写完后自查边界</b><Inline>{l.transfer}</Inline></p>}
      </div>}
    </div>
    {page==='why'&&(l.cpp?<CppWhy l={l} openCase={()=>choose('case')}/>:<>
      <Principle/><Primer lesson={l}/>
      {!!l.terms.length&&<dl className="terms">{l.terms.map(([term,text])=><div key={term}><dt><code>{term}</code></dt><dd>{text}</dd></div>)}</dl>}
      <Btn icon={FlaskConical} look="soft" onClick={()=>choose('case')}>试一组不同的输入</Btn>
    </>)}
    <div hidden={page!=='case'}>
      {guide&&l.cpp&&<><Sandbox lesson={l} autoOpen={focusLesson?.id===l.id&&focusLesson.part==='case'}/><Decision l={l} key={JSON.stringify(focusLesson)||'lesson'} openWhy={()=>choose('why')}/></>}
      <Variant l={l}/>
      {l.canTest&&<Btn icon={FlaskConical} look="soft" onClick={openExamples}>打开自测沙盒</Btn>}
    </div>
    {page==='transfer'&&<section data-testid="transfer-page" className="transferPage">
      <h3>用 90 秒讲清楚</h3>
      <p><Inline>{l.interview}</Inline></p>
      <ol><li>用自己的话说清输入、要改变的对象和结果。</li><li>选一个最小的例子，说明为什么这样写。</li><li>再说一个不适用的场景，以及你会怎么验证。</li></ol>
    <div className="further">
      {l.cpp&&<button onClick={()=>goLesson(l.link)}><Cpu size={18}/><span><b>用到端侧实战里 · {data.edge.find(v=>v.id===l.link)?.title}</b><small>{l.transfer}</small></span><ChevronRight size={15}/></button>}
      {l.lines&&<button onClick={()=>goSource(l.lines)}><FileCode size={18}/><span><b>回到 SENSORLAB 源码</b><small>stream.cu · 第 {l.lines[0]}–{l.lines[1]} 行</small></span><ChevronRight size={15}/></button>}
      <button onClick={()=>goInterview(l.id)}><MessageCircle size={18}/><span><b>面试官会怎么问</b><small>{l.interview}</small></span><ChevronRight size={15}/></button>
    </div>
    </section>}
    </div>
  </article>
}
