import {ArrowUpCircle,Check,ChevronDown,CircleGauge,CodeXml,LoaderCircle,MessageCircle,RefreshCw,Sparkles,X} from 'lucide-react'
import {Btn,cx} from '../../shared'
import {effortNames,formatWindow,percentText,resetDate,sync,titles} from './session'

export function Account({provider,account,choose,show,open}){
  const {data:d,loading,change}=account
  const ready=d?.available,quota=d?.quota||[]
  const label=loading&&!d?'连接中':d?.stale?'上次数据':quota.length?'剩余 '+quota.map(q=>formatWindow(q.minutes)+' '+percentText(q.left)).join(' · '):ready?'额度未知':'未连接'
  const span=quota[0]?.minutes===10080?'7 天':formatWindow(quota[0]?.minutes)
  return <div className="mentorBar">
    <div className="mentorSwitch" role="group" aria-label="切换导师">
      {[
        [MessageCircle,'chatgpt','ChatGPT 聊天模式（精炼直答，复用本机 ChatGPT 账号）'],
        [CodeXml,'codex','Codex 工程模式（深度推理与代码分析）'],
        [Sparkles,'gemini','Gemini · Antigravity 反重力']
      ].map(([I,key,tip])=><button type="button" key={key} title={tip} aria-pressed={provider===key} onClick={()=>choose(key)}><I size={14}/>{titles[key]}</button>)}
    </div>
    <button className="accountInfo" aria-expanded={show} aria-label="本机版本与额度" title={label} onClick={()=>open(!show)}>
      {loading?<LoaderCircle size={14} className="spin"/>:d?.pending||change?<ArrowUpCircle className="mentorUpdate" size={15}/>:<CircleGauge size={15}/>}
      <span>{d?.stale?'上次数据':quota.length?span+' 余 '+percentText(quota[0].left):label}</span><ChevronDown size={12}/>
    </button>
  </div>
}
export function AccountDetails({account,provider,close}){
  const {data:d,loading,change}=account
  return <section className="accountDetails scroll" aria-label="连接信息">
    <div className="row">
      <strong>{provider==='chatgpt'?'ChatGPT · 聊天模式':provider==='codex'?'Codex · ChatGPT':'Gemini · Antigravity 反重力'}</strong>
      <span className="push"/>
      <Btn title="刷新版本、模型和额度" icon={RefreshCw} busy={loading} onClick={()=>sync(provider,true)}/>
      <Btn title="关闭连接信息" icon={X} onClick={close}/>
    </div>
    <div className="clientVersions">
      <span>桌面版 <code>{d?.app||'未检测到'}</code></span>
      <span>{provider==='gemini'?'agy':'CLI'} <code>{d?.cli||'—'}</code></span>
    </div>
    {change&&<p className="clientUpdate"><Check size={14}/>{change}</p>}
    {d?.pending&&<p className="clientUpdate"><ArrowUpCircle size={14}/>{d.pending} 已下载，在桌面端重启后生效。</p>}
    {d?.message&&<p className="clientWarning">{d.message}</p>}
    <div className="limitsTitle">
      <span>{d?.stale?'上次读取的额度':'剩余额度'}</span>
      <small>{d?.at?resetDate(d.at)+' 读取':loading?'读取中…':'尚未读取'}</small>
    </div>
    {d?.quota?.length?d.quota.map((q,i)=><div className="limitMeter" key={i}>
      <label><span>{formatWindow(q.minutes)}</span><b>{percentText(q.left)}</b></label>
      {Number.isFinite(q.left)&&<meter min={0} max={100} low={15} high={40} optimum={100} value={q.left} aria-label={formatWindow(q.minutes)+'剩余额度'}/>}
      <small>{q.reset?resetDate(q.reset)+' 重置':'重置时间未知'}</small>
    </div>):<p>未取得额度数据。</p>}
    <p className="accountHint">读取本机登录状态与模型列表。打开面板时自动刷新，发送后更新额度。版本变更后保留已选模型，失效时需要重新选择。</p>
    <p className="accountHint">{provider==='chatgpt'?'通过本机已登录 ChatGPT 账号的桌面服务以「聊天模式」作答（默认低推理延迟、精炼直答、只读不改文件），同样支持自由切换任意 GPT 模型与推理强度。':provider==='codex'?'使用 ChatGPT 登录的 Codex App Server（工程深度分析模式）。推理强度取自所选模型，单次回复有时间限制。':'使用本机 Antigravity (agy) 的 Gemini 单模型，推理强度包含在模型名里。CLI 和桌面的聊天列表可能分开显示。'}</p>
  </section>
}
export function ModelPicker({account,model,effort,setModel,setEffort,invalid,disabled}){
  const {data,loading}=account
  const options=data?.models||[]
  const current=options.find(m=>m.id===model)
  return <div className="mentorModels">
    <select title={current?.label||'选择导师模型'} aria-label="导师模型" className={cx(invalid&&'invalid')} value={model||''} disabled={disabled||!options.length} onChange={e=>setModel(e.target.value)}>
      {!current&&<option value={model||''} disabled>{invalid?'原模型已下线，请选择':loading?'正在读取模型…':'暂无可选模型'}</option>}
      {options.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
    </select>
    {!!current?.efforts?.length&&<select aria-label="推理强度" title="推理强度" className="effort" disabled={disabled} value={effort} onChange={e=>setEffort(e.target.value)}>
      {current.efforts.map(v=><option value={v} key={v}>{effortNames[v]||v}</option>)}
    </select>}
  </div>
}
