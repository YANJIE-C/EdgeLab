import {usePracticeState,useCatalog,useNavigation} from './contexts'
import {useState} from 'react'
import {observationLabel} from './data/sentinelLabels'
import {walkCase} from './explain'
import {BookmarkCheck,BookmarkPlus,CheckCircle2,CircleAlert,Play,Shuffle,X} from 'lucide-react'
import {api,Btn,callText,cx,fmt} from './shared'
const show=v=>v==null?'无有效数值':v!==0&&Math.abs(v)<1e-7?v.toExponential(4):fmt(v,8)
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const inputText=x=>Array.isArray(x)?JSON.stringify(x):String(x)

export default function Examples({close}){
  const {work}=usePracticeState()
  const {stats,onStats,lesson}=useCatalog()
  const {tell}=useNavigation()
  const d=work.doc,list=stats.progress[lesson.id]?.examples||[]
  const [fields,write]=useState(()=>lesson.tests[0].args.map(inputText))
  const [guess,setGuess]=useState(''),[info,setInfo]=useState(null),[error,warn]=useState('')
  const [busy,wait]=useState(''),[changed,mark]=useState(false)
  const params=lesson.signature.slice(lesson.signature.indexOf('(')+1,-1).split(',').map(x=>x.trim())
  const held=info&&list.some(v=>same(v.args,info.example.args))
  const report=info?.code===d.code?info?.result:null,actual=report?.cases?.[0]
  const predicted=guess.trim()&&Number.isFinite(+guess)
  const right=predicted&&info&&Math.abs(+guess-info.example.expected)<=(lesson.signature.startsWith('int ')?0:1e-6*Math.max(1,Math.abs(info.example.expected)))
  const edit=(i,value)=>{write(v=>v.map((n,k)=>k===i?value:n));setInfo(null);warn('')}
  const choose=args=>{write(args.map(inputText));setGuess('');setInfo(null);warn('')}
  async function sample(){
    if(busy)return
    wait('sample')
    try{choose((await api('quiz',{id:lesson.id})).args)}catch(e){warn(e.message)}finally{wait('')}
  }
  function parse(){
    return fields.map((s,i)=>{
      const text=s.trim()
      const label=lesson.params[i]
      const toNumber=x=>{
        if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(x)||!Number.isFinite(+x))throw Error('请在 '+label+' 中填写有效数字。')
        return Number(x)
      }
      if(!params[i].includes('[]'))return toNumber(text)
      if(text==='[]')return []
      if(!text||text.startsWith('[')!==text.endsWith(']'))throw Error('请用空格或逗号分隔数组元素，空数组写 []。')
      return text.replace(/^\[|\]$/g,'').trim().split(/[,，\s]+/).map(toNumber)
    })
  }
  async function test(){
    if(busy||work.running||work.pending)return
    setInfo(null);warn('');wait('test')
    try{
      const args=parse()
      if(!(await work.flush()))return
      const here=await api('lesson',{id:lesson.id})
      if(here.code!==d.code||here.review!==d.review)throw Error('硬盘上的版本已经更新，请先同步再试。')
      setInfo({...await api('try-example',{id:lesson.id,rev:here.rev,review:d.review,args}),code:d.code})
    }catch(e){warn(e.message)}
    finally{wait('')}
  }
  async function keep(args,add){
    if(busy)return
    warn('');wait('keep')
    try{
      const s=await api('keep-example',{id:lesson.id,review:d.review,args,add})
      onStats(s);mark(true);work.expire(lesson.id,d.review)
      tell(add?'已加入日常测试，完整提交时会一起核对。':'已移除这组个人自测。')
    }catch(e){warn(e.message)}
    finally{wait('')}
  }
  return (
    <section className="ownForm" onKeyDown={e=>{if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();e.stopPropagation();test()}}}>
      <div className="ownActions">
    <Btn icon={Shuffle} disabled={!!busy} onClick={sample}>换一组</Btn>
    <div className="push"/>
    {changed&&<Btn disabled={!!busy} onClick={()=>{close();work.run()}}>返回并完整测试</Btn>}
    <Btn look="primary" icon={Play} disabled={!!busy||work.running||work.pending} busy={busy==='test'} onClick={test}>只测这组</Btn>
      </div>
      <div className="ownFields">
        {params.map((name,i)=><label key={name} className={cx(name.includes('[]')&&'arr')}><code>{name}</code>{lesson.cpp&&<small className="cppDomain"> {lesson.domains[lesson.params[i]].join(' 到 ')}</small>}
          <input aria-label={lesson.params[i]} autoComplete="off" spellCheck={false} value={fields[i]} onChange={e=>edit(i,e.target.value)} placeholder={name.includes('[]')?'如 1, 2, 3':'输入数值'} disabled={!!busy} maxLength={name.includes('[]')?1600:30}/></label>)}
      </div>
      <label className="guessLine">{lesson.cpp?'先猜一个观察值':'先猜一个返回值'} <input type="number" step="any" aria-label="我的预测" placeholder="可选" disabled={!!busy} value={guess} onChange={e=>setGuess(e.target.value)}/></label>
      <p className="sandboxScope">只测这组不会提交。保留的输入会在以后完整测试时一起检查。</p>
      {info&&info.code!==d.code&&<p className="notice warn">代码已修改，请重新测这组输入。</p>}
      {error&&<div role="alert" className="notice warn">{error}</div>}
      {report&&<div className={cx('ownReport',actual?.pass?'ok':'warn')}>
        <div className="row">{actual?.pass?<CheckCircle2 size={17}/>:<CircleAlert size={17}/>}<strong>{actual?actual.pass?'结果一致':'结果有差异':'运行未完成'}</strong>
          {predicted&&<small>{right?'你的预测正确':'你的预测与期望不一致'}</small>}<div className="push"/>
          {actual&&<Btn look="outline" disabled={held||!!busy} icon={held?BookmarkCheck:BookmarkPlus} onClick={()=>keep(info.example.args,true)}>{held?'已保留':'加入常规测试'}</Btn>}
        </div>
        {actual&&<div className="ownAnswer">期望 <code>{show(actual.expected)}</code>实际 <code>{show(actual.actual)}</code></div>}
        {observationLabel(lesson.id,actual)&&<small className="observationLabel">{observationLabel(lesson.id,actual)}</small>}
        {report.hint&&<p>{report.hint}</p>}
        {actual&&<details className="mathWalk"><summary>把这组输入一步步算给我看</summary><ol>{walkCase(lesson.id,actual).map((v,i)=><li key={i}>{v}</li>)}</ol></details>}
        {report.raw&&<pre className="historyCode">{report.raw}</pre>}
      </div>}
      <div className="ownList">
        <div className="row"><strong>我的用例</strong><span>{list.length} / 8</span></div>
        {list.map((t,i)=><div className="row" key={i}>
          <button title="将这组参数填入上方" disabled={!!busy} onClick={()=>choose(t.args)}>{callText(lesson,t)} → {show(t.expected)}</button><span className="push"/>
          <Btn disabled={!!busy} title="移除自测" icon={X} onClick={()=>keep(t.args,false)}/>
        </div>)}
        <p>保留后，实训台与 VS Code 下次检查这道题时都会加入这些输入。本次探索只在本机运行，真卡仍使用固定用例。</p>
      </div>
    </section>
  )
}
