import {useCatalog} from './contexts'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowUp,Check,ChevronDown,ExternalLink,FolderOpen,History,MessageSquarePlus,Paperclip,RefreshCw,Square,X} from 'lucide-react'
import {Btn,Busy,callText,CopyButton,cx,dateLabel,display,saveDownload} from './shared'
import {Account,AccountDetails,ModelPicker} from './features/mentor/Account'
import Conversations from './features/mentor/Conversations'
import {useLibrary} from './features/mentor/useLibrary'
import {clearRun,draft,getPref,promptWith,setPref,startRun,stopRun,sync,titles,useAccount,usePreference} from './features/mentor/session'
import {useRoleConfig} from './aiRoles'
function Rich({text}){
  return <div className="rich">{String(text).split(/(\x60{3}[\s\S]*?\x60{3})/g).map((part,i)=>i%2?
    <div key={i} className="coachCode"><CopyButton text={part.slice(3,-3).replace(/^[^\n]*\n/,'')} label=""/><pre>{part.slice(3,-3).replace(/^[^\n]*\n/,'')}</pre></div>:
    <span key={i}>{part.split(/(\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*)/g).map((s,j)=>s.startsWith('**')?<b key={j}>{s.slice(2,-2)}</b>:s.startsWith(String.fromCharCode(96))?<code key={j}>{s.slice(1,-1)}</code>:s)}</span>)}</div>
}
export function lessonContext(l,work){
  const d=work.doc,result=d?.old?null:d?.result
  const fail=result?.cases?.find(t=>!t.pass)
  const feedback=result?[result.status,result.hint,result.raw?.slice(0,900),fail&&callText(l,fail)+' 返回 '+display(fail.actual)+'，期望 '+display(fail.expected)].filter(Boolean).join('\n'):''
  return [l.title,l.request,l.cpp&&('测试观察方式\n'+l.observe+'\n'+l.harness),work.selection?'我选中的代码\n'+work.selection:'我的代码\n'+(d?.code||'').slice(0,5500),feedback].filter(Boolean).join('\n')
}

function Message({m,provider}){
  return <div className={cx('mentorMessage',m.me&&'mine')}>
    <div className="messageMeta">
      <span>{m.me?'你':titles[provider]}</span>
      {!m.me&&m.model&&<small title={m.model}>{m.model}</small>}
      {m.me&&!!m.attached&&<small><Paperclip size={11}/>{m.attached} 字</small>}
      <span className="push"/>
      <CopyButton text={m.text} size={12} label=""/>
    </div>
    <div className={cx('bubble',m.me&&'mine')}><Rich text={m.text}/></div>
  </div>
}
function TranscriptTools({chat,provider}){
  if(!chat?.session&&!chat?.messages?.length)return null
  const transcript=()=>saveDownload('EdgeLab-'+titles[provider]+'-'+chat.id.slice(0,6)+'.md',[
    '# '+chat.title,'',...chat.messages.flatMap(m=>['## '+(m.me?'我':titles[provider])+' · '+dateLabel(m.at),'',m.text,''])
  ].join('\n'),'text/markdown')
  return <div className="transcriptTools">
    {chat.session&&((provider==='codex'||provider==='chatgpt')?
      <a href={'codex://threads/'+chat.session} title="打开桌面端中的原对话"><ExternalLink size={12}/>在桌面端打开</a>:
      <CopyButton size={12} text={'/resume '+chat.session} label="复制续聊命令"/>)}
    <span className="push"/>
    {!!chat.messages.length&&<button type="button" onClick={transcript}>导出对话</button>}
  </div>
}
function oldMessages(scope){
  try{
    const v=JSON.parse(localStorage.getItem('edge:chats:'+scope))
    return Array.isArray(v)?v.filter(m=>typeof m?.text==='string'):[]
  }catch{return []}
}
function Chat({book,provider,scope,lead,context,prompts,initial,defaultAttach,preset,autoSentSeq,roleCfg,onReply,onLatestReply,account,openDetails,space}){
  const {project,projectId,chat,newChat,run,index,show,changing,error,ready}=book
  const key=[space,provider,scope,projectId,chat?.id||'draft'].join('/')
  const [input,write]=useState(()=>preset?.text||draft(key)||initial)
  const [include,attach]=useState(()=>Boolean((defaultAttach||preset?.attach!==false&&preset?.text)&&context)),[preview,inspect]=useState(false),[legacy,history]=useState(false)
  const appliedPreset=useRef(0),pendingAutoSend=useRef(0)
  const [before]=useState(()=>provider==='codex'?oldMessages(scope):[])
  const modelKey=base=>'preferred:'+base+':'+key
  const roleModel=roleCfg?.provider===provider?roleCfg.model:''
  const roleEffort=roleCfg?.provider===provider?roleCfg.effort:''
  const [chosen,pick]=useState(()=>getPref(modelKey('model'))||chat?.model||roleModel||getPref(provider+':model'))
  const [strength,reason]=useState(()=>getPref(modelKey('effort'))||chat?.effort||roleEffort||'')
  const bottom=useRef(null),box=useRef(null),sending=useRef(false),follow=useRef(true)
  const details=account.data,models=details?.models||[],busy=!!run?.busy
  const selected=chosen?models.find(m=>m.id===chosen):models.find(m=>m.default)||models[0]
  const model=selected?.id||chosen||'',invalid=!!models.length&&!selected
  const previous=strength||getPref(provider+':effort:'+model)
  const effort=selected?.efforts.includes(previous)?previous:selected?.effort||''
  const setModel=v=>{pick(v);setPref(provider+':model',v);setPref(modelKey('model'),v);setPref(modelKey('effort'),'');reason('')}
  const setEffort=v=>{reason(v);setPref(provider+':effort:'+model,v);setPref(modelKey('effort'),v)}
  const messages=legacy?before:chat?.messages||[]
  const edit=text=>{write(text);draft(key,text)}
  const material=include&&context?context.trim().slice(0,6500):''
  const canAsk=ready&&!legacy&&!!project&&!busy&&!changing&&!!details?.available&&index.connected&&!!selected&&!!input.trim()
  const submit=async()=>{
    if(!canAsk||sending.current)return
    sending.current=true
    try{
      const target=chat||await newChat()
      if(!target)return
      inspect(false);follow.current=true
      const destination=[space,provider,scope,projectId,target.id].join('/')
      draft(destination,input)
      await startRun({provider,projectId,chatId:target.id,version:target.version,text:input.trim(),material,model,effort},[key,destination])
    }finally{sending.current=false}
  }
  useEffect(()=>{
    if(!run?.done)return
    write('')
    const last=[...(run.done.messages||[])].reverse().find(m=>!m.me&&m.text)
    if(last?.text)onReply?.(last.text,run.done)
  },[run?.done])
  useEffect(()=>{
    if(!onLatestReply)return
    const last=[...messages].reverse().find(m=>!m.me&&m.text)
    if(last?.text)onLatestReply(last.text)
  },[messages])
  useEffect(()=>{
    if(roleModel&&!getPref(modelKey('model')))pick(roleModel)
    if(roleEffort&&!getPref(modelKey('effort')))reason(roleEffort)
  },[roleModel,roleEffort])
  useLayoutEffect(()=>{
    if(!preset?.seq||preset.seq===appliedPreset.current)return
    if(preset.provider&&preset.provider!==provider)return
    appliedPreset.current=preset.seq
    if(preset.text){
      write(preset.text)
      draft(key,preset.text)
    }
    if(preset.attach!==false&&context)attach(true)
    if(preset.autoSend&&preset.text&&autoSentSeq.current!==preset.seq){
      pendingAutoSend.current=preset.seq
    }else{
      pendingAutoSend.current=0
      requestAnimationFrame(()=>box.current?.focus())
    }
  },[preset?.seq,provider])
  useEffect(()=>{
    if(!pendingAutoSend.current)return
    if(canAsk&&!sending.current){
      autoSentSeq.current=pendingAutoSend.current
      pendingAutoSend.current=0
      submit()
    }else if(!account.loading&&details&&(!details.available||!index.connected)){
      autoSentSeq.current=pendingAutoSend.current
      pendingAutoSend.current=0
      requestAnimationFrame(()=>box.current?.focus())
    }
  },[canAsk,account.loading,details?.available,index.connected,preset?.seq])
  useEffect(()=>{
    if(!bottom.current)return
    if(preview||follow.current||!busy)bottom.current.scrollTop=bottom.current.scrollHeight
  },[messages.length,run?.text,busy,preview,run?.error,error])
  const unlinked=ready&&!index.connected
  const note=error||run?.error||(!details?.available&&details?.message)||(unlinked?'未关联桌面项目，请完成本机设置。':'')
  return <section className="mentorContent">
    <div className="conversation scroll" ref={bottom} role="log" aria-label="导师消息" aria-live="polite"
      onScroll={e=>{const v=e.currentTarget;follow.current=v.scrollHeight-v.clientHeight-v.scrollTop<55}}>
      {legacy?<div className="archiveNote">旧版记录 · 只在本浏览器查看<Btn icon={X} title="关闭旧记录" onClick={()=>history(false)}/></div>:
        !project?<div className="introCoach">
          <strong>先建一个项目</strong><p>把同一方向的练习和问题放在一起，之后可以随时续聊。</p>
          <Btn look="outline" icon={FolderOpen} onClick={()=>show(true)}>项目和对话</Btn></div>:
        !messages.length&&!busy?<div className="introCoach">
          <strong>{scope.startsWith('paper-')?'这段论文哪里难读？':scope.startsWith('code-')?'想从哪一步开始？':'这次想弄清什么？'}</strong>
          <p>{lead}</p>
          <div className="suggestions">{prompts.map(p=><button type="button" key={p} onClick={()=>{edit(p);box.current?.focus()}}>{p}</button>)}</div>
        </div>:null}
      {!legacy&&!!before.length&&<button className="archiveButton" onClick={()=>history(true)}><History size={13}/>查看本主题旧版记录</button>}
      {!legacy&&chat?.scope&&chat.scope!==scope&&<div className="archiveNote">这条对话来自其他页面。附件取自你现在打开的页面。</div>}
      {messages.map((m,i)=><Message key={i} m={m} provider={provider}/>)}
      {!legacy&&busy&&<>
        <Message m={{me:true,text:run.question}} provider={provider}/>
        {run.text?<Message m={{text:run.text,model}} provider={provider}/>:<Busy>{titles[provider]} 正在回答…</Busy>}
      </>}
      {!legacy&&!busy&&<TranscriptTools chat={chat} provider={provider}/>}
      {chat?.interrupted&&!busy&&!run?.error&&<div className="mentorError">上次回答没有完整保存。请先查看原对话，再决定是否继续。</div>}
      {note&&!busy&&<div className="mentorError" role="status">{note}
        {run?.error?<button onClick={()=>clearRun(chat.id)}>知道了</button>:error?<button onClick={book.reload}>重新读取</button>:
          <button onClick={()=>{openDetails(true);sync(provider,true)}}>连接详情</button>}
      </div>}
      {preview&&<div className="previewText"><b>本次发给 {titles[provider]} 的内容</b>
        <pre>{promptWith(input||prompts[0],material)}</pre>
        <small>{chat?.session?'将在该导师的原对话里继续，原有上下文仍会生效。':'将开启独立对话。'}{include&&context?.length>6500?'附件仅取前 6500 字。':''}</small>
      </div>}
    </div>
    <div className="compose">
      <div className="attachLine">
        {context&&<button className={cx('attach',include&&'active')} aria-pressed={include} disabled={busy}
          title="只附上当前页面准备的代码或文字，可在预览里核对" onClick={()=>attach(!include)}>
          {include?<Check size={13}/>:<Paperclip size={13}/>}附上当前材料</button>}
        <button aria-expanded={preview} onClick={()=>inspect(!preview)}>{preview?'收起':'预览'}</button>
        <span className="push"/><CopyButton className="mini" size={12} text={promptWith(input||prompts[0],material)} label="复制提问"/>
      </div>
      <div className="composerBox">
        <textarea ref={box} aria-label={'向 '+titles[provider]+' 提问'} rows={2} maxLength={3600}
          placeholder={legacy?'关闭旧记录后继续提问':'输入问题，Ctrl + Enter 发送'} value={busy?'':input} disabled={busy||legacy}
          onChange={e=>edit(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();e.stopPropagation();submit()}}}/>
        <div className="row composerTools">
          <ModelPicker {...{model,effort,setModel,setEffort,account,invalid,disabled:busy}}/>
          {busy?<Btn className="stop" icon={Square} title="停止请求" onClick={()=>stopRun(chat.id)}/>:
            <Btn look="primary" icon={ArrowUp} size={18} disabled={!canAsk} title={'发送给 '+titles[provider]} onClick={submit}/>}
        </div>
      </div>
      <small>{include?'已附 '+material.length+' 字，发送前请预览。':'本次不附材料。'}发送将使用 {titles[provider]} 额度。</small>
    </div>
  </section>
}

function MentorPane({provider,choose,visible,scope,space,...props}){
  const account=useAccount(provider,visible)
  const book=useLibrary({provider,visible,scope,space})
  const [details,showDetails]=useState(false)
  const {index,project,projectId,chat,select,newChat,query,search,change,changing,error,reload,shelf,show}=book
  const close=()=>show(false)
  const openDetails=v=>{showDetails(v);if(v)show(false)}
  const base=[space,provider,scope,projectId,chat?.id||'draft'].join('/')
  const {data:d}=account
  return <div className={cx('mentorInner',provider,shelf&&'showShelf')}>
    <Account {...{provider,account,choose,show:details,open:openDetails}}/>
    <div className="mentorTrail">
      <button className="mentorPath" title={(project?.name||'导师项目')+' / '+(chat?.title||'新对话')} aria-label="项目和对话" aria-expanded={shelf}
        onClick={()=>{showDetails(false);show(!shelf);if(!shelf)reload()}}>
        <FolderOpen size={15}/><b>{project?.name||'导师项目'}</b><span>/</span><em>{chat?.title||'新对话'}</em><ChevronDown size={13}/>
      </button>
      <Btn icon={MessageSquarePlus} title="新建对话" disabled={changing||!project} onClick={()=>{showDetails(false);newChat()}}/>
    </div>
    <div className="mentorSub">
      <button onClick={()=>openDetails(!details)} title="查看版本和额度重置时间">
        <i className={cx(d?.available&&'connected')}/>{d?.stale?'未能刷新':account.loading&&!d?'正在连接本机…':d?.available?(provider==='chatgpt'?'ChatGPT 聊天模式':provider==='codex'?'ChatGPT 登录':'Antigravity CLI'):'本机未连接'}
        {!!d?.models?.length&&<span>{d.models.length} 个模型</span>}
        {(d?.pending||account.change)&&<strong>{d?.pending?'待更新':'已更新'}</strong>}
      </button>
      <Btn size={13} icon={RefreshCw} title="同步导师状态" disabled={account.loading} onClick={()=>sync(provider,true)}/>
    </div>
    <div className="mentorWorkspace">
      {shelf&&<Conversations {...{provider,index,active:projectId,chatId:chat?.id,select,newChat,query,search,change,close,busy:changing,error,reload}}/>}
      {book.ready||error?<Chat key={base} {...props} {...{space,scope,book,provider,account,openDetails}}/>:
        <Busy>正在读取本机对话…</Busy>}
      {details&&<AccountDetails account={account} provider={provider} close={()=>showDetails(false)}/>}
    </div>
  </div>
}
export default function Coach({scope='general',role='mentor',context,lead='先说你的判断，我会用一个小例子帮你验证，再说它在工程里什么时候适用。',suggestions,initial='',defaultAttach=false,preset=null,onReply=null,onLatestReply=null,visible=true,compact=false}){
  const {data}=useCatalog()
  const space=data.spaceId||'default'
  const [roleCfg]=useRoleConfig(role)
  const prefKey=role==='mentor'?'provider:'+space:'provider:'+space+':'+role
  const [selected,set]=usePreference(prefKey,roleCfg.provider||'codex')
  const prevRoleProv=useRef(roleCfg.provider),prevPresetSeq=useRef(0),autoSentSeq=useRef(0)
  useEffect(()=>{
    if(roleCfg.provider&&roleCfg.provider!==prevRoleProv.current){
      prevRoleProv.current=roleCfg.provider
      set(roleCfg.provider)
    }
  },[roleCfg.provider])
  useEffect(()=>{
    if(preset?.seq&&preset.seq!==prevPresetSeq.current){
      prevPresetSeq.current=preset.seq
      if(preset.provider&&['chatgpt','codex','gemini'].includes(preset.provider))set(preset.provider)
    }
  },[preset?.seq,preset?.provider])
  const provider=['chatgpt','codex','gemini'].includes(selected)?selected:'codex'
  const prompts=suggestions||['带我手算一组输入','帮我定位第一个错误','问我一道相关面试题']
  return <div className={cx('coach mentor',compact&&'compact')} data-testid="mentor-panel">
    <MentorPane key={provider+':'+scope} {...{provider,choose:set,visible,scope,space,context,lead,prompts,initial,defaultAttach,preset,autoSentSeq,roleCfg,onReply,onLatestReply}}/>
  </div>
}
