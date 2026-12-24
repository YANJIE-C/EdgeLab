import {useNavigation} from './contexts'
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowDown,Check,Globe,HardDrive,Languages,NotebookPen,PlugZap,RefreshCw} from 'lucide-react'
import {api,Btn,CopyButton,cx,Toggle,useStored} from './shared'
import Glossary from './Glossary'
import {Flash,ZotIcon,zoteroPdf} from './LibraryDialogs'

export default function Translation({library,item,pdf,page,selection,onNote,showPlugins,fullDoc,refresh,active,autoTrans=false,setAutoTrans,onStatus}) {
  const {tell}=useNavigation()
  const offline=library.offlineTranslator,version=library.plugins?.translate
  const [engine,pickEngine]=useStored('paper-trans-engine',offline?'offline':'zotero')
  const [provider,service]=useState('')
  const [source,input]=useState(selection||''),[reply,setReply]=useState(null)
  const [loading,wait]=useState(false),[error,setError]=useState(''),[noted,setNoted]=useState(false)
  const [saved,store]=useState([]),stamp=useRef(0),lastSelection=useRef(''),autoKey=useRef('')
  const local=engine==='offline'
  const limit=local?1600:4000
  useLayoutEffect(()=>{
    if(!selection){lastSelection.current='';autoKey.current='';return}
    const key=page+'\n'+selection
    if(lastSelection.current===key)return
    lastSelection.current=key
    stamp.current++
    input(selection);setReply(null);setError('');setNoted(false)
  },[selection,page])
  useEffect(()=>{
    if(engine==='offline'&&!offline&&version)pickEngine('zotero')
    else if(engine==='zotero'&&!version&&offline)pickEngine('offline')
  },[engine,offline,version,pickEngine])
  const draft=source.trim()
  const available=local?offline:version
  const runTranslate=useCallback(async text=>{
    const body=(text??draft).trim()
    if(!available||!body||body.length>limit)return
    const n=++stamp.current
    wait(true);setError('');setNoted(false)
    const data={source:body,page,engine,provider}
    try{
      const r=await api(local?'translate-local':'organize',local?{text:body}:{op:'translate',scope:'zotero',text:body,provider,confirmed:true})
      if(n!==stamp.current)return
      const record={...data,text:r.text}
      setReply(record)
      store(v=>[record,...v.filter(x=>x.source!==body||x.engine!==engine||(!local&&x.provider!==provider))].slice(0,8))
    }catch(e){if(n===stamp.current)setError(e.message)}
    finally{if(n===stamp.current)wait(false)}
  },[available,draft,engine,limit,local,page,provider])
  useEffect(()=>{
    if(!autoTrans){autoKey.current='';return}
    const text=selection?.trim()||''
    if(!text||text.length>limit||!available)return
    const k=[page,engine,provider,text].join('\n')
    if(autoKey.current===k)return
    const timer=setTimeout(()=>{autoKey.current=k;runTranslate(text)},200)
    return()=>clearTimeout(timer)
  },[autoTrans,selection,page,engine,provider,available,limit,runTranslate])
  const current=reply&&reply.source===draft&&reply.engine===engine&&(local||reply.provider===provider)
  useEffect(()=>{
    onStatus?.({
      loading,reply:current?reply:null,error,engine,local,available,offline,noted,
      markNoted:()=>setNoted(true),
      retry:()=>runTranslate(draft),
      useOffline:()=>{pickEngine('offline');setError('')}
    })
  },[available,current,draft,engine,error,loading,local,noted,offline,onStatus,pickEngine,reply,runTranslate])
  return <div hidden={!active} className="translationPanel scroll">
    <div className="row transHeading"><b>英文</b><ArrowDown size={13}/><b>简体中文</b><span className="push"/><Btn icon={PlugZap} title="检查插件状态" onClick={showPlugins}>插件</Btn></div>
    <div className="scopeSelector engineSelect">
      <button className={cx(local&&'isOn')} aria-pressed={local} onClick={()=>{pickEngine('offline');setError('')}} disabled={loading}><HardDrive size={15}/>本机离线</button>
      <button className={cx(!local&&'isOn')} aria-pressed={!local} onClick={()=>{pickEngine('zotero');setError('')}} disabled={loading}><ZotIcon size={15}/>Zotero 翻译</button>
    </div>
    {setAutoTrans&&<div className="row transAutoRow" data-testid="auto-translate-row">
      <span><b>划词即译</b><small>选中正文自动弹出宋体译文，免点提交</small></span>
      <Toggle label="划词即译" value={autoTrans} onChange={setAutoTrans}/>
    </div>}
    {!local&&version&&!!library.plugins.providers?.length&&<label className="deskField"><span>本次服务</span>
      <select value={provider} disabled={loading} aria-label="本次翻译服务" onChange={e=>{service(e.target.value);setReply(null);setError('')}}>
        <option value="">沿用 Zotero 当前选择</option>
        {library.plugins.providers.map(id=><option key={id} value={id}>{id}</option>)}
      </select><small>只影响本次调用，不更改 Zotero 偏好。部分服务需要单独配置。</small>
    </label>}
    <div className="transSource">
      <textarea rows={6} aria-label="待翻译文字" value={source} onChange={e=>{stamp.current++;input(e.target.value);setError('');setNoted(false)}} placeholder="在正文中划选一段英文，或在这里输入…"/>
      <div className="row"><small className={draft.length>limit?'dangerText':''}>{draft.length} / {limit} 字符</small><span className="push"/>{source&&<button onClick={()=>{stamp.current++;input('');setError('');setReply(null);setNoted(false)}}>清空</button>}</div>
    </div>
    {!available?<Flash warning>{local?'离线模型未安装。请选择 Zotero 翻译，或安装本机语言包。':'请启用 EdgeLab 桥接插件和 Translate for Zotero，或使用本机离线模式。'}</Flash>:
      local?<small className="transPrivacy"><HardDrive size={14}/>本机运行 OPUS-MT，文字留在本机。首次加载稍慢。</small>:
      <small className="transPrivacy"><Globe size={15}/>{autoTrans?'已开启划词即译：划选 PDF 正文后会自动交给 Translate for Zotero '+version+'。':'点击下方按钮才将上框文字交给 Translate for Zotero '+version+'。它可能把文字发往配置的服务并使用额度。'}</small>}
    <Btn icon={Languages} busy={loading} look="primary" disabled={!available||!draft||draft.length>limit} onClick={()=>runTranslate(draft)}>{loading?(local?'本机正在翻译…':'等待插件返回…'):local?'在本机翻译':'发送选段给 Zotero 翻译'}</Btn>
    {error&&<><Flash warning>{error}</Flash>{!local&&offline&&<Btn look="outline" onClick={()=>{pickEngine('offline');setError('')}}>改用本机离线</Btn>}</>}
    {current&&<div className="translationResult">
      <div className="row"><small>{local?'本机译文':'插件译文'} · 第 {reply.page} 页</small><span className="push"/><CopyButton text={reply.text}/></div>
      <p>{reply.text}</p>
      <Btn icon={noted?Check:NotebookPen} look="soft" disabled={noted||reply.page!==page} onClick={()=>{if(onNote(reply)){setNoted(true);tell('原文与译文已加入本页笔记。')}}}>{noted?'已加入笔记':reply.page===page?'原文与译文加入笔记':'请回到原页添加笔记'}</Btn>
    </div>}
    <Glossary text={draft}/>
    {!item.local&&<div className="translateMore">
      <h4>全文与原生插件</h4>
      <p>整篇翻译由 PDF2zh 处理，会另行确认。</p>
      <div className="row">{library.plugins?.pdf2zh&&<Btn look="outline" icon={Languages} onClick={fullDoc}>PDF2zh 全文</Btn>}<a className="btn" href={zoteroPdf(pdf,page)}><ZotIcon size={15}/>Zotero 本页</a></div>
      <Btn size={14} title="刷新附件列表" icon={RefreshCw} onClick={refresh}>刷新文库附件</Btn>
    </div>}
    {saved.length>0&&<div className="translateMore transRecent"><h4>本次阅读 · 最近翻译</h4>{saved.map((v,j)=><button key={j} disabled={loading} onClick={()=>{input(v.source);setReply(v);pickEngine(v.engine);service(v.provider||'');setError('');setNoted(false)}}><small>第 {v.page} 页 · {v.engine==='offline'?'离线':'Zotero'}</small><span>{v.text}</span></button>)}</div>}
  </div>
}
