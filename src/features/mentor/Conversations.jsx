import {useEffect,useState} from 'react'
import {ArchiveRestore,ArrowLeft,ChevronDown,ChevronRight,Folder,FolderPlus,MessageSquare,PenLine,Plus,RefreshCw,Search,Trash2,X} from 'lucide-react'
import {Btn,cx} from '../../shared'
import {titles} from './session'

function Change({request:r,apply,busy,cancel,provider,connected}){
  const [name,setName]=useState(r.name||''),[separate,setSeparate]=useState(false)
  const creating=r.op==='create-project',deleting=r.op==='delete',isChat=r.kind==='chat'
  const label=isChat?'对话':'项目'
  const heading=deleting?'删除'+label:creating?'新建项目':'重命名'+label
  const save=()=>{
    if(busy||!deleting&&!name.trim())return
    const {op,kind,projectId,chatId}=r
    apply({op,kind,projectId,chatId,...(deleting?{confirm:true}:{name:name.trim(),dedicated:separate})})
  }
  return <section role="dialog" aria-label={heading} className="mentorChange" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();cancel()}}}>
    <h4>{heading}</h4>
    {deleting?<p>把「{r.name}」{!isChat?'及其中的 '+r.count+' 条对话':''}移入 EdgeLab 回收站？可以恢复。桌面项目、原会话和文件都会保留。</p>:<>
      <input autoFocus aria-label={label+'名称'} maxLength={isChat?76:48} value={name} placeholder="例如 C++ 内存与所有权" onChange={e=>setName(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();save()}}}/>
      {creating?<><label className="separateProject"><input type="checkbox" checked={separate} disabled={!connected} onChange={e=>setSeparate(e.target.checked)}/>同时创建独立的 {provider==='gemini'?'Antigravity':'Codex'} 桌面项目</label>
        <small>{separate?'新建专用空目录和本机项目。桌面端可能需要重新打开才会显示。':'在 EdgeLab 分组。关联后，对话共用桌面的「EdgeLab 导师」项目。'}</small></>:
        <small>更改 EdgeLab 中的显示名称，原客户端名称保留。</small>}
    </>}
    <div className="row">
      <span className="push"/>
      <Btn disabled={busy} look="outline" onClick={cancel}>取消</Btn>
      <Btn busy={busy} disabled={!deleting&&!name.trim()} look={deleting?'danger':'primary'} onClick={save}>{deleting?'移入回收站':creating?'创建':'保存'}</Btn>
    </div>
  </section>
}

export default function Conversations({provider,index,active,chatId,select,newChat,query,search,change,close,busy,error,reload}){
  const [request,edit]=useState(null),[trash,showTrash]=useState(false),[folded,fold]=useState({})
  const {projects,chats,connected}=index
  const groups=projects.filter(t=>!t.deleted)
  const getChats=p=>chats.filter(t=>t.projectId===p.id&&!t.deleted)
  const removed=[...projects.filter(t=>t.deleted).map(t=>({p:t})),...chats.filter(c=>c.deleted&&groups.some(p=>p.id===c.projectId)).map(c=>({p:projects.find(v=>v.id===c.projectId),c}))]
  const matched=groups.filter(p=>!query||p.name.toLowerCase().includes(query.toLowerCase())||getChats(p).some(c=>c.match))
  const op=(action,p,c)=>({op:action,kind:c?'chat':'project',projectId:p.id,chatId:c?.id,name:c?.title||p.name,count:getChats(p).length})
  const apply=async payload=>{if(await change(payload))edit(null)}
  useEffect(()=>{if(trash)search('')},[trash])
  return <aside className="mentorShelf" aria-label={titles[provider]+' 项目和对话'}>
    <div className="row shelfTop">
      {trash&&<Btn icon={ArrowLeft} title="回到导师项目" onClick={()=>showTrash(false)}/>}
      <b>{trash?'回收站':titles[provider]+' 项目'}</b>
      <span className="push"/>
      {!trash&&<Btn icon={FolderPlus} title="新建项目" disabled={busy||!!request} onClick={()=>edit({op:'create-project'})}>新建项目</Btn>}
      <Btn icon={X} title="收起项目列表" disabled={busy} onClick={close}/>
    </div>
    {!trash&&!request&&<label className="mentorSearch"><Search size={14}/><input value={query} type="search" aria-label="搜索项目和对话" placeholder="搜索项目、标题或问答" onChange={e=>search(e.target.value)}/></label>}
    {!!error&&<div className="mentorError" role="alert">{error}</div>}
    <div className="mentorTree scroll">
      {request?<Change request={request} busy={busy} cancel={()=>edit(null)} provider={provider} connected={connected} apply={apply}/>:
        trash?<>{!removed.length&&<p>回收站是空的。</p>}{removed.map(({p,c})=><div key={c?.id||p.id} className="mentorEntry">
          {c?<MessageSquare size={15}/>:<Folder size={15}/>}<span title={c?.title||p.name}>{c?.title||p.name}</span>
          <Btn size={15} icon={ArchiveRestore} disabled={busy} title={'恢复'+(c?'对话':'项目')} onClick={()=>apply(op('restore',p,c))}>恢复</Btn>
        </div>)}</>:<>
          {!matched.length&&<p>{query?'没有匹配的项目或问答。':'新建一个项目，整理这一阶段的问题。'}</p>}
          {matched.map(p=>{
            const group=getChats(p),children=group.filter(c=>c.match||p.name.toLowerCase().includes(query.toLowerCase()))
            const shut=!query&&(folded[p.id]??(p.id!==active&&groups.length>3))
            const Fold=shut?ChevronRight:ChevronDown
            return <section key={p.id} className="mentorFolder">
              <div className={cx('mentorEntry folderLine',p.id===active&&'selected')}>
                <button title={p.name+(p.dedicated?' · 独立桌面项目':'')} aria-expanded={!shut} onClick={()=>{
                  fold(v=>({...v,[p.id]:!shut}))
                  if(p.id!==active)select(p.id,children[0]?.id,false)
                }}><Fold size={13}/><Folder size={15}/><span>{p.name}</span></button>
                <Btn icon={Plus} size={15} disabled={busy} title={'在'+p.name+'中新建对话'} onClick={()=>newChat(p.id)}/>
                <Btn icon={PenLine} size={13} title="重命名项目" disabled={busy} onClick={()=>edit(op('rename',p))}/>
                <Btn icon={Trash2} size={13} title="删除项目" disabled={busy} onClick={()=>edit(op('delete',p))}/>
              </div>
              {!shut&&children.map(c=><div key={c.id} className={cx('mentorEntry chatLine',c.id===chatId&&'current')}>
                <button title={c.title} aria-current={c.id===chatId?'true':undefined} onClick={()=>select(p.id,c.id)}><MessageSquare size={13}/><span>{c.title}</span>{c.busy&&<i/>}</button>
                <Btn size={13} icon={PenLine} title="重命名对话" disabled={busy||c.busy} onClick={()=>edit(op('rename',p,c))}/>
                <Btn size={13} icon={Trash2} title="删除对话" disabled={busy||c.busy} onClick={()=>edit(op('delete',p,c))}/>
              </div>)}
              {!shut&&!children.length&&<button className="noChats" disabled={busy} onClick={()=>newChat(p.id)}><Plus size={13}/>添加第一条对话</button>}
            </section>
          })}
        </>}
    </div>
    <div className="row mentorShelfFoot">
      <Btn size={14} icon={trash?Folder:Trash2} disabled={!!request||busy} onClick={()=>showTrash(!trash)}>{trash?'项目':'回收站'+(removed.length?' · '+removed.length:'')}</Btn>
      <span className="push"/>
      <Btn size={14} icon={RefreshCw} title="刷新项目和对话" disabled={busy} onClick={()=>{edit(null);reload()}}/>
    </div>
  </aside>
}
