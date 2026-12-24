import {useCatalog,usePracticeState,useNavigation} from '../../contexts'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,BookmarkPlus,Check,CheckCircle2,ChevronDown,CircleAlert,CircleDashed,FlaskConical,Lightbulb,ListChecks,NotebookPen,RotateCcw,Sparkles,Terminal,X} from 'lucide-react'
import {api,Btn,callText,cx,display,fmt,Inline,Note,two,whenDue} from '../../shared'
import {observationLabel} from '../../data/sentinelLabels'
import {walkCase} from '../../explain'
import {RelatedNotes} from './LinkedMaterial'
import Examples from '../../Examples'
import {useProjects} from '../../projectsStore'

function Feedback({onJump}){
  const {lesson:l,stats,rec,track}=useCatalog()
  const {work}=usePracticeState()
  const {goLesson,openModal,showAssist,addFrom,tell}=useNavigation()
  const {active:proj}=useProjects()
  const d=work.doc,r=d.old?null:d.result,free=l.id==='playground'
  const archivePitfall=async(summary)=>{
    if(!proj?.id)return
    try{
      await api('project-memory',{op:'append',projectId:proj.id,heading:'实训台易错坑点 · '+l.title,note:summary.slice(0,520)})
      tell('已将该易错点归档到当前项目记忆 (MEMORY.md)！')
    }catch(e){tell(e.message,'warn')}
  }
  const drillFromError=summary=>addFrom(`我刚才在练习「${l.title}」时触发了以下真实错误，请围绕这个薄弱点设计一道 3 分钟针对性微练习（换一组新场景数据，帮我彻底巩固该底层机制）：\n${summary.slice(0,1200)}`)
  const own=stats.progress[l.id]?.examples||[]
  const cases=r?.cases||[...l.tests,...own.filter(t=>!l.tests.some(v=>JSON.stringify(t.args)===JSON.stringify(v.args)))],passed=r?.status==='pass',failed=r?.status==='fail'
  const [more,expand]=useState(false)
  const [picked,pick]=useState(null),details=useRef(null)
  useEffect(()=>{if(picked)details.current?.scrollIntoView({block:'nearest'})},[picked])
  useEffect(()=>{expand(false);pick(null)},[r])
  const firstFail=failed&&cases.find(t=>!t.pass)
  const replayed=r?.cases?.filter(t=>t.replay)||[]
  const pos=track.indexOf(l),next=rec.next?.id!==l.id?rec.next:track[pos+1]
  if(work.running)return <div className="running"><span className="spinnerRing"/><strong>正在编译和运行</strong><p>Clang · C++17 · 本地隔离环境</p></div>
  if(free||r&&['compile','runtime','timeout'].includes(r.status))return <div className="terminal scroll">
    {!r?<><div className="terminalLine"><b>›</b> {d.old?'代码或输入已改变，请重新运行':'等待运行 '+l.file}</div><p>按 Ctrl + Enter 运行。支持标准输入、输出。</p></>:<>
      {r.status==='ok'?<div className="termOk">✓ 运行结束 · 退出码 0</div>:<div className="errorHead"><CircleAlert size={16}/>{r.status==='compile'?'编译未通过':r.status==='timeout'?'已中止':'运行异常'}{r.errorLine&&<button onClick={()=>work.goto(r.errorLine)}>定位第 {r.errorLine} 行</button>}</div>}
      {r.hint&&<p className="errTip">{r.hint}</p>}
      {r.output&&<pre>{r.output}</pre>}
      {!!r.markers?.length&&<div className="diagnosticList" data-testid="diagnostics">
        <p>先看第一处报错，后面的提示可能由同一处引起。</p>
        {r.markers.map(({line,column,severity,message},i)=><button key={i} className={severity==='error'?'error':'warning'} onClick={()=>work.goto(line,column)}>
          <b>行 {line} · 列 {column}</b><span>{message}</span>
        </button>)}
      </div>}
      {r.raw&&(r.status==='ok'?<pre>{r.raw}</pre>:<details className="consoleDetails"><summary>查看编译器原始输出</summary><pre className="termError">{r.raw}</pre></details>)}
      {r.status!=='ok'&&<div className="row errLoopBar">
        <Btn look="outline" icon={Sparkles} onClick={()=>showAssist('coach')}>让导师解释</Btn>
        <Btn data-testid="error-archive-memory" look="outline" icon={BookmarkPlus} onClick={()=>archivePitfall(`状态：${r.status}\n提示：${r.hint||''}\n报错：\n${(r.raw||r.output||'').slice(0,320)}`)}>归档坑点到记忆</Btn>
        <Btn data-testid="error-to-drill" look="soft" icon={FlaskConical} onClick={()=>drillFromError(`错误状态：${r.status}\n诊断：${r.hint||''}\n原始输出：${(r.raw||r.output||'').slice(0,600)}`)}>生成 3 分钟微练习</Btn>
      </div>}
    </>}
  </div>
  const visible=more?cases:cases.filter((t,i)=>i<3||t.personal||(t===firstFail&&i>=3))
  return <div className="results scroll" data-testid="results">
    {d.old&&<div className="stale"><RotateCcw size={13}/>代码已修改，请再次运行测试。</div>}
    {r?<div className={cx('verdict',passed?'survived':'tryAgain')}>
      <div className="verdictTitle">{passed?<CheckCircle2 size={17}/>:<CircleAlert size={17}/>}<b>{passed?'全部通过':'再试一次'}</b><span>{r.passed} / {cases.length} 通过</span><div className="push"/>
        {passed&&next&&<Btn look="soft" onClick={()=>goLesson(next.id)}>{stats.progress[next.id]?.cleared?'复习建议':'下一题'}<ArrowRight size={14}/></Btn>}
        {passed&&!next&&<Btn look="soft" onClick={()=>openModal('growth')}>查看进度</Btn>}
        {!passed&&<Btn title="打开提示" icon={Lightbulb} size={15} onClick={()=>work.setTab('hints')}/>}
      </div>
      {failed?<p>{r.hint}</p>:<p data-testid="result-credit">{stats.progress[l.id]?.lastIndependent?'独立通过。':stats.progress[l.id]?.lastSoftHint?'轻引导通过。':'已记下这次练习。'}{whenDue(stats.progress[l.id]?.next)}再默写一次。{l.gpu?' 也可以在真卡上验证。':''}</p>}
      {failed&&firstFail&&<div className="row errLoopBar">
        <Btn data-testid="error-archive-memory" size={12} className="mini" look="outline" icon={BookmarkPlus} onClick={()=>archivePitfall(`未通过用例：${callText(l,firstFail)}\n预期：${fmt(firstFail.expected)}，实际：${fmt(firstFail.actual)}\n原因提示：${r.hint||''}`)}>错题归档记忆</Btn>
        <Btn data-testid="error-to-drill" size={12} className="mini" look="soft" icon={FlaskConical} onClick={()=>drillFromError(`未通过用例：${callText(l,firstFail)}，预期 ${fmt(firstFail.expected)}，实际返回 ${fmt(firstFail.actual)}。提示：${r.hint||''}`)}>错题转 3 分钟微练习</Btn>
      </div>}
      {passed&&<div className="reinforce" data-testid="pass-practice">
        <b>趁热巩固</b>
        <button data-testid="compare-minute" onClick={()=>goLesson(l.id,false,'case')}><FlaskConical size={14}/>1 分钟踩坑对照</button>
        <button data-testid="start-recall" disabled={work.pending} title="打开独立默写区，保留原答案" onClick={()=>goLesson(l.id,true)}><RotateCcw size={14}/>{d.review?'再默写一次':'趁热默写'}</button>
      </div>}
    </div>:null}
    {!!replayed.length&&<details key={r?.compileMs} className="caseReplay">
      <summary>错例回放<span>曾错的 {replayed.length} 组中，这次通过了 {replayed.filter(t=>t.pass).length} 组</span></summary>
      {replayed.map((t,i)=><div key={i}><code>{callText(l,t)}</code>
        <div>曾返回 <b>{fmt(t.replay.actual)}</b> → 本次 <b className={t.pass?'mint':'dangerText'}>{fmt(t.actual)}</b><span>预期 {fmt(t.expected)}</span></div></div>)}
    </details>}
    <table data-testid="case-table" className="caseTable"><thead><tr><th>输入参数</th><th title="题目要求的结果">{l.cpp?'预期观察值':'预期'}</th><th title={l.cpp?'由测试程序读出的结果，可能包含表示未满足条件的标记值':'你的程序返回的结果'}>{l.cpp?'实际观察值':'实际'}</th><th>状态</th></tr></thead>
      <tbody>{visible.map((c,i)=><tr key={i} tabIndex={0} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.click()}} onClick={()=>{pick(c===picked?null:c);if(l.id==='thread_index'&&[4,8].includes(c.args[1])&&c.args[0]<3)onJump(c)}} className={cx('jumpable',c.pass===false&&'caseBad',c===picked&&'selectedCase')} title={callText(l,c)}>
        <td><span className={cx('caseNo',c.personal&&'mint')}>{c.personal?'自测':two(cases.indexOf(c)+1)}</span><code>{c.args.map(display).join(', ')}</code></td>
        <td><code>{fmt(c.expected)}</code></td>
        <td className={c.pass===false?'dangerText':''}><code>{c.pass==null?'—':fmt(c.actual)}</code>{observationLabel(l.id,c)&&<small className="observationLabel">{observationLabel(l.id,c)}</small>}</td>
        <td>{c.pass==null?<span className="awaiting"><CircleDashed size={14}/>待运行</span>:c.pass?<span className="mint"><Check size={14}/>通过</span>:<span className="dangerText"><X size={14}/>未通过</span>}</td>
      </tr>)}</tbody>
    </table>
    {picked&&<div className="detailCase" ref={details}><div className="argsList">{picked.args.map((x,i)=><span key={i}>{l.params[i]} <code>{display(x)}</code></span>)}</div>
      {observationLabel(l.id,picked)&&<p className="codeMeaning"><b>{fmt(picked.actual)}</b> · {observationLabel(l.id,picked)}。这是测试程序的观察值。</p>}{l.cpp&&<p>{l.observe}</p>}<p>{l.cpp?'预期观察值':'预期返回'} <code>{fmt(picked.expected,8)}</code>{picked.pass!=null&&<> · 实际返回 <code>{fmt(picked.actual,8)}</code></>}</p>{l.canTest&&<details className="mathWalk" key={JSON.stringify(picked.args)}><summary>查看这组输入的手算过程</summary><ol>{walkCase(l.id,picked).map((v,i)=><li key={i}>{v}</li>)}</ol></details>}</div>}
    {!r&&<div className="testInfo"><ShieldHint/>{l.total>3?'另有 '+(l.total-3)+' 组边界用例。':''}{(l.cpp||l.unit<6)&&l.id!=='sensor_mask'?'运行时还会尝试生成变式。':'点击任意行查看参数。'}</div>}
    {r?.trace?.length>0&&<div className="testInfo"><ShieldHint/>已实算图解中的全部 {r.trace.length} 个位置。切换块大小或点选线程，查看自己的返回值。</div>}
    {r&&cases.length>3&&<button className="showMore" onClick={()=>expand(!more)}>{more?'收起更多用例':'查看全部 '+cases.length+' 组用例'}<ChevronDown size={14} style={{transform:more?'rotate(180deg)':''}}/></button>}
    {r&&(r.raw||r.output)&&<details className="consoleDetails"><summary>编译信息与输出</summary><pre>{r.raw}{r.output}</pre></details>}
  </div>
}
function ShieldHint(){return <ListChecks size={15}/>}
function Hints(){
  const {lesson:l,stats}=useCatalog()
  const {work}=usePracticeState()
  const {showAssist}=useNavigation(),count=stats.progress[l.id]?.hints||0
  return <div data-testid="hint-list" className="hintList scroll">
    {!count&&<p>先看错误用例。点下面的按钮才记录提示。复习时只看 L1 且一次通过，会保留原间隔，单独标记为轻引导通过。</p>}
    {l.tips.slice(0,count).map((s,i)=><div key={i}><b><Lightbulb size={14}/>{['L1 · 轻引导','L2 · 拆解思路','L3 · 关键写法'][i]}</b><p><Inline>{s}</Inline></p></div>)}
    {count>0&&<p data-testid="hint-policy">{count===1?'只看 L1 后通过不计独立完成。若本轮已经失败，纠正后从 1 天开始复习。':'看过 L2 或 L3，本轮通过后的复习间隔为 1 天。'}</p>}
    {count<3?<Btn icon={Lightbulb} look="outline" onClick={()=>work.hint(count+1)}>查看第 {count+1} 条提示</Btn>:<Btn look="outline" icon={Sparkles} onClick={()=>showAssist('coach')}>继续问导师</Btn>}
  </div>
}
export default function Output({onJump}){
  const {lesson:l,stats}=useCatalog()
  const {work}=usePracticeState()
  const free=l.id==='playground',p=stats.progress[l.id]||{}
  const tabs=[['tests',free?Terminal:ListChecks,free?'控制台':'测试用例'],...free?[]:[['hints',Lightbulb,'分步提示']],
    ...l.canTest?[['examples',FlaskConical,'自测沙盒']]:[],['notes',NotebookPen,'本课笔记']]
  const [visited,show]=useState(false)
  useEffect(()=>{if(work.tab==='examples')show(true)},[work.tab])
  return <section className="output" data-testid="feedback">
    <div data-testid="tab-strip" className="tabRow" role="tablist" aria-label="代码反馈">
      {tabs.map(([id,I,t])=><button role="tab" data-testid={'output-'+id} aria-selected={work.tab===id} key={id}
        title={id==='examples'?'自定义用例':t} className={cx(work.tab===id&&'active')} onClick={()=>work.setTab(id)}>
        <I size={14}/>{t}{id==='hints'&&<i>{p.hints||0}/3</i>}{id==='examples'&&!!p.examples?.length&&<i>{p.examples.length}</i>}
      </button>)}
    </div>
    <div className="outPane" role="tabpanel">
      {work.tab==='tests'&&<Feedback onJump={onJump}/>}
      {work.tab==='hints'&&!free&&<Hints/>}
      {l.canTest&&(visited||work.tab==='examples')&&<div className="inlineSandbox scroll" hidden={work.tab!=='examples'}><Examples close={()=>work.setTab('tests')}/></div>}
      {work.tab==='notes'&&<div className="notesPane scroll" data-testid="lesson-notes"><RelatedNotes/><Note id={'code:'+l.id} placeholder={'记下「'+l.title+'」里你最容易忘的一步…'}/></div>}
    </div>
  </section>
}
