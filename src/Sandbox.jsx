import {useState} from 'react'
import {Check,ChevronDown,FlaskConical,Play,X} from 'lucide-react'
import {labs,labSample} from '../content/cpp-labs.mjs'
import {api,Btn,cx,fmt,Inline} from './shared'

function Trial({l,lab}){
  const [picks,choose]=useState(lab.controls.map(()=>0))
  const [busy,wait]=useState(false),[err,warn]=useState('')
  const [results,keep]=useState({})
  const key=picks.join('-'),now=results[key]
  const {source}=labSample(l.id,picks)
  const run=async()=>{
    if(busy)return
    wait(true);warn('')
    const name=lab.controls.map((items,i)=>items[picks[i]+1]).join(' · ')
    try{
      const got=await api('cpp-lab',{id:l.id,picks})
      keep(old=>({...old,[key]:{...got,name,picks}}))
    }catch(e){warn(e.message)}
    finally{wait(false)}
  }
  return <div data-testid="lab-box" className="labBox">
    <p>{lab.prompt}</p>
    {lab.controls.map(([title,...labels],i)=><div key={title} className="labChoices" role="group" aria-label={title}>
      <small>{title}</small>{labels.map((label,j)=><button key={label} disabled={busy} aria-pressed={picks[i]===j} onClick={()=>{warn('');choose(p=>p.map((v,k)=>k===i?j:v))}}>{label}</button>)}
    </div>)}
    <pre className="probeCode">{source}</pre>
    <div className="probeRun"><Btn icon={Play} size={13} look="outline" busy={busy} onClick={run}>编译这个组合</Btn><span>本地运行 · 不计分</span></div>
    {err&&<p className="dangerText">{err}</p>}
    {now&&<div className="probeOutcome" role="status">
      <b className={now.accepted?'mint':'goldText'}>{now.accepted?<><Check size={15}/>编译通过，返回 {fmt(now.value)}</>:<><X size={15}/>编译器拒绝了这个写法</>}</b>
      <p><Inline>{now.reason}</Inline></p>
      {now.error&&<code lang="en">{now.error}</code>}
    </div>}
    {!!Object.keys(results).length&&<div data-testid="compare-runs" className="compareRuns">
      <small>本次对照 · 点击回看</small>
      {Object.entries(results).map(([k,t])=><button disabled={busy} key={k} className={cx(k===key&&'chosen')} onClick={()=>{warn('');choose(t.picks)}}>
        <code>{t.name}</code><span className={t.accepted?'mint':'goldText'}>{t.accepted?'返回 '+fmt(t.value):'编译拒绝'}</span>
      </button>)}
    </div>}
  </div>
}
export default function Sandbox({lesson,autoOpen=false}){
  const lab=labs[lesson.id]
  if(!lab)return null
  return <details key={String(autoOpen)} open={autoOpen||undefined} data-testid="lab-try" className="labTry">
    <summary><FlaskConical size={16}/><span><b>对照实验</b>{lab.title}</span><ChevronDown size={15}/></summary>
    <Trial l={lesson} lab={lab}/>
  </details>
}
