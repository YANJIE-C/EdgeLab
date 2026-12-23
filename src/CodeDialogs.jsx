import {useEffect,useRef,useState} from 'react'
import {ArchiveRestore,Check,FileCode2,FilePlus2,FolderPlus,History,PenLine,Save,ShieldAlert,Trash2} from 'lucide-react'
import {Btn,Busy,Empty,Modal,dateLabel,saveDownload} from './shared'
import {Field,Flash} from './LibraryDialogs'
import {cppTemplate,files,inside,isCpp,nameOf,parentOf} from './useFiles'

function FileHistory({desk}) {
  const {active,close,perform}=desk
  const [rows,fill]=useState(null),[selected,pick]=useState(''),[before,view]=useState(null),[error,warn]=useState('')
  useEffect(()=>{
    files('versions',{path:active.path}).then(v=>{fill(v.versions);pick(v.versions[0]?.id||'')}).catch(e=>warn(e.message))
  },[])
  useEffect(()=>{
    if(!selected)return
    let live=true
    view(null)
    files('version',{path:active.path,id:selected}).then(v=>{if(live)view(v.code)}).catch(e=>warn(e.message))
    return()=>{live=false}
  },[selected])
  return <Modal title="文件历史" icon={History} width={810} onClose={close} foot={<><Btn onClick={close}>取消</Btn><Btn look="primary" icon={ArchiveRestore} disabled={before===null} onClick={()=>perform({op:'version',code:before})}>恢复到编辑器</Btn></>}>
    {error?<div className="formError">{error}</div>:!rows?<Busy/>:!rows.length?<Empty title="这个路径还没有历史版本">每次写入新内容之前，保留同一路径最近 25 次不同的内容。</Empty>:
    <div className="fileHistory">
      <aside className="scroll">{rows.map(row=><button className={selected===row.id?'selected':''} key={row.id} onClick={()=>pick(row.id)}>{dateLabel(row.at)}<small>{new Date(row.at).toLocaleTimeString('zh-CN')}</small></button>)}</aside>
      <div className="savedContent scroll">{before===null?<Busy/>:<pre>{before||'（空文件）'}</pre>}</div>
    </div>}
  </Modal>
}
function Conflict({desk}) {
  const {active:d,close,create,perform}=desk
  const [error,warn]=useState('')
  const accept=op=>perform({op}).catch(e=>warn(e.message))
  return <Modal title="文件在别处也被修改了" icon={ShieldAlert} width={880} onClose={close} foot={<>
    <Btn onClick={()=>accept('disk')}>采用磁盘版</Btn><Btn onClick={()=>accept('mine')}>用草稿覆盖磁盘版</Btn>
    <Btn icon={Save} look="primary" onClick={()=>create(false,parentOf(d.path),{code:d.code,name:nameOf(d.path).replace(/([.][^.]+)$/,'-草稿$1'),rescue:d.path})}>草稿另存为</Btn>
  </>}>
    <div className="deskForm"><Flash warning>{d.path} 的自动保存已暂停。另存副本可以同时保留两个版本。</Flash>
      <div className="comparePair"><section><h4>当前草稿</h4><pre className="scroll">{d.code}</pre></section><section><h4>磁盘版本</h4><pre className="scroll">{d.conflict?.code}</pre></section></div>
      {error&&<div className="formError">{error}</div>}
    </div>
  </Modal>
}
function ChangePath({desk}) {
  const {modal,db,close,perform}=desk
  const {op,entry,from}=modal
  const directory=modal.folder||entry?.folder
  const [name,rename]=useState(modal.name||nameOf(entry?.path))
  const [parent,setParent]=useState(modal.parent??parentOf(entry?.path))
  const [error,warn]=useState(''),[busy,loading]=useState(false)
  const [template,pick]=useState(true)
  const input=useRef(null)
  const folders=db.rows.filter(r=>r.folder&&!(op==='move'&&inside(r.path,entry.path)))
  const [title,Icon,submit]=({
    create:directory?['新建文件夹',FolderPlus,'创建文件夹']:modal.code!==undefined?[from?'另存练习副本':'另存为',FileCode2,'保存副本']:['新建文件',FilePlus2,'创建文件'],
    move:['重命名或移动',PenLine,'应用更改'],trash:['移入回收站',Trash2,'确认移入'],restore:['恢复项目',ArchiveRestore,'恢复']
  })[op]
  useEffect(()=>{
    const t=setTimeout(()=>{const el=input.current;if(el){el.focus();el.setSelectionRange(0,!directory&&name.lastIndexOf('.')>0?name.lastIndexOf('.'):name.length)}},70)
    return()=>clearTimeout(t)
  },[])
  async function apply(){
    if(busy)return
    loading(true);warn('')
    try {
      if(op!=='trash'&&!name.trim())throw Error('请填写名称。')
      await perform({...modal,parent,name,code:modal.code??(!directory&&isCpp(name)&&template?cppTemplate:'')})
    }catch(e){warn(e.message)}
    finally{loading(false)}
  }
  return <Modal title={title} icon={Icon} lock={busy} onClose={close}
    foot={<><Btn onClick={close} disabled={busy}>取消</Btn><Btn icon={op==='trash'?Trash2:Check} look={op==='trash'?'dangerBtn':'primary'} busy={busy} onClick={apply}>{submit}</Btn></>}>
    <div className="deskForm">
      {op==='trash'?<>
        <div className="deskSummary">{entry.path}</div>
        <Flash warning>{directory?'文件夹及其内容将一起移入回收站。':'此文件会移入代码库回收站。'}原位置将不再显示，可在回收站恢复。</Flash>
      </>:<>
        {from&&<div className="deskSummary">复制自「{from}」</div>}
        <Field label={directory?'文件夹名称':'文件名'}><input ref={input} value={name} maxLength={100} placeholder={directory?'例如　推理优化':'例如　main.cpp'}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)apply()}} onChange={e=>rename(e.target.value)}/></Field>
        <Field label="保存到"><select aria-label="保存到" value={parent} onChange={e=>setParent(e.target.value)}>
          <option value="">我的代码</option>
          {parent&&!folders.some(f=>f.path===parent)&&<option disabled value={parent}>原目录已移动，请重新选择</option>}
          {folders.map(f=><option key={f.path} value={f.path}>{f.path}</option>)}
        </select></Field>
        {!directory&&op==='create'&&modal.code===undefined&&(isCpp(name)?<label className="row"><input type="checkbox" checked={template} onChange={e=>pick(e.target.checked)}/>填入可运行的 C++17 起始代码</label>:<small>支持 .cpp、.cu、.h、.py、.md、.json 等代码和文本文件。单个文件最大 512 KiB。</small>)}
        {modal.code!==undefined&&<Flash>保存到独立文件，已有文件不会被覆盖。{modal.standalone?'已附上 main 函数。可以在代码库里修改并独立运行，不计入课程成绩。':from?'复制的课程函数需自行补充 main 才能在代码库单独运行。':''}</Flash>}
        {op==='move'&&<small>更改会同步到磁盘。同一文件在 VS Code 里打开时，请先保存桌面端修改。</small>}
      </>}
      {error&&<div className="formError" role="alert">{error}</div>}
    </div>
  </Modal>
}
function TrashList({desk}) {
  const {db,show,close}=desk
  return <Modal title="代码回收站" icon={Trash2} onClose={close} foot={<Btn onClick={close}>关闭</Btn>}>
    {db.trash.length?db.trash.map(e=><div className="binRow" key={e.id}>
      {e.folder?<FolderPlus size={17}/>:<FileCode2 size={17}/>}<div><h4 title={e.path}>{e.path}</h4><small>{dateLabel(e.at)}</small></div>
      <Btn icon={ArchiveRestore} onClick={()=>show({op:'restore',entry:e})}>恢复</Btn></div>):<Empty title="回收站为空">通过代码库删除的文件和文件夹会放在这里。</Empty>}
  </Modal>
}
export default function CodeDialogs({desk}) {
  switch(desk.modal?.op){
    case 'history':return <FileHistory desk={desk}/>
    case 'conflict':return <Conflict desk={desk}/>
    case 'bin':return <TrashList desk={desk}/>
    case 'export':return <Modal title="导出文件" icon={Save} onClose={desk.close}><Btn onClick={()=>{saveDownload(nameOf(desk.active.path),desk.active.code);desk.close()}}>下载当前代码</Btn></Modal>
    default:return desk.modal?<ChangePath desk={desk}/>:null
  }
}
