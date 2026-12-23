import {useNavigation} from './contexts'
import {useEffect,useRef,useState} from 'react'
import {ArchiveRestore,ArrowRight,Check,CircleAlert,FilePlus2,FileText,FolderInput,FolderPlus,Languages,PenLine,PlugZap,Trash2,Upload} from 'lucide-react'
import {api,Btn,cx,Empty,Modal,token} from './shared'

export function ZotIcon({size=20}){return <span aria-hidden="true" className="zLogo" style={{fontSize:size*.74,width:size,height:size}}>Z</span>}
export const zoteroHref=item=>'zotero://select/library/items/'+item.key
export const zoteroPdf=(pdf,page=1)=>'zotero://open-pdf/library/items/'+pdf.key+'?page='+page
export const scopeOf=f=>f?.scope==='local'?'local':'zotero'
export const scopeLabel=scope=>scope==='local'?'EdgeLab 本地':'Zotero 个人库'
export const folderRev=c=>c&&{title:c.title,parent:c.parent||''}
export function folderPath(list,current) {
  const seen=new Set()
  const names=[]
  while(current&&!seen.has(current.key)){
    seen.add(current.key)
    names.unshift(current.title)
    current=list.find(c=>c.key===current.parent)
  }
  return names.join(' / ')
}
function branchIds(list,key) {
  const keys=new Set(key?[key]:[])
  for(let n=0;n<list.length;n++){
    const prev=keys.size
    for(const f of list)if(keys.has(f.parent))keys.add(f.key)
    if(keys.size===prev)break
  }
  return keys
}
export function Field({label,children,className=''}) {
  return <label className={cx('deskField',className)}><span>{label}</span>{children}</label>
}
export function Flash({children,warning=false}){return <div className={cx('deskFlash',warning&&'attention')}><CircleAlert size={15}/><div>{children}</div></div>}
function CollectionList({list,except,scope,value,set,empty=true,label='上级分类'}) {
  const skip=branchIds(list,except)
  const options=list.filter(f=>scopeOf(f)===scope&&!skip.has(f.key)).map(f=>[f.key,folderPath(list,f)]).sort((a,b)=>a[1].localeCompare(b[1],'zh-CN',{numeric:true}))
  return <Field label={label}>
    <select aria-label={label} value={value||''} onChange={e=>set(e.target.value)}>
      <option value="" disabled={!empty}>{empty?scopeLabel(scope)+' · 根目录':'请选择分类'}</option>
      {options.map(([k,name])=><option key={k} value={k}>{name}</option>)}
    </select>
  </Field>
}
export async function uploadDocument(file,rev,parent,owner,native,ownerVersion,parentRev){
  if(!file||!/\.pdf$/i.test(file.name)||file.size>128*1024*1024)throw Error('请选择不超过 128 MiB 的 PDF。')
  const destination=native?{'X-Library-Target':'zotero','X-Zotero-Confirm':'yes','X-Owner-Version':String(ownerVersion||0),'X-Folder-Rev':encodeURIComponent(JSON.stringify(parentRev||null))}:{}
  const r=await fetch('/api/import-pdf',{method:'POST',headers:{'Content-Type':'application/pdf','X-EdgeLab':token,
    'X-Document-Name':encodeURIComponent(file.name),'X-Shelf-Rev':String(rev),'X-Shelf-Folder':parent||'','X-Shelf-Item':owner||'',...destination},body:file})
  const v=await r.json()
  if(!r.ok)throw Error(v.error||'PDF 导入未完成。')
  return v
}
const headings={
  collectionAdd:['新建分类',FolderPlus],collectionEdit:['编辑分类',PenLine],collectionTrash:['删除分类',Trash2],
  itemAdd:['新建文献',FilePlus2],itemEdit:['编辑文献',PenLine],itemTrash:['删除文献',Trash2],
  attachmentTrash:['移除附件',Trash2],itemRestore:['恢复文献',ArchiveRestore],attachmentRestore:['恢复附件',ArchiveRestore],
  collectionRestore:['恢复分类',ArchiveRestore],assign:['整理到分类',FolderInput],import:['导入本地 PDF',Upload],pdf2zh:['使用 PDF2zh 翻译全文',Languages]
}
const fieldsFor=d=>({title:d?.title||'',authors:d?.authors||'',date:d?.date||'',venue:d?.venue||'',doi:d?.doi||'',abstract:d?.abstract||'',tags:d?.tags||[]})
const parseTags=text=>[...new Set(text.split(/[，,;；\n]/).map(t=>t.trim()).filter(Boolean))]
const short=f=>f.length>70?f.slice(0,70)+'…':f
export function LibraryDialog({dialog,folders,library,close,done}) {
  const {op,record,source,items=[],target,file}=dialog
  const {tell}=useNavigation()
  const isFolder=op.startsWith('collection'),fresh=op.endsWith('Add'),assign=op==='assign',remove=op.endsWith('Trash'),restore=op.endsWith('Restore')
  const [heading,Icon]=headings[op]
  const canWrite=library.online&&library.plugins?.connected
  const [scope,choose]=useState(dialog.scope||'local')
  const [parent,pick]=useState(target?.key||dialog.parent||'')
  const [mode,switchMode]=useState(dialog.mode||'add')
  const [loading,busy]=useState(false),[error,warn]=useState('')
  const init=fieldsFor({...record,...record?.fields})
  const [data,setData]=useState({...init,tags:init.tags.join('，')})
  const input=useRef(null)
  const [uploaded,setFile]=useState(file||null)
  const [whole,confirmWhole]=useState(false)
  const native=scope==='zotero'
  const movable=source&&scopeOf(source)===scope
  const change=(name,v)=>setData(old=>({...old,[name]:v}))
  const to=mode==='remove'?null:folders.find(f=>f.key===parent&&scopeOf(f)===scope)
  const from=movable&&(mode==='move'||mode==='remove')?source:null
  const editItem=(op==='itemAdd'||op==='itemEdit')
  const editFolder=(op==='collectionAdd'||op==='collectionEdit')
  const unsupported=assign&&native&&items.some(i=>i.local)
  const blocked=native&&(!canWrite||unsupported||op==='import'&&!library.plugins.importPDF)
  const text = remove?'移入回收站':restore?'恢复':op==='pdf2zh'?'确认发送这份 PDF':op==='import'?(native?'复制到 Zotero':'导入并保存'):native?'保存到 Zotero':'保存到本地'
  useEffect(()=>{const t=setTimeout(()=>input.current?.focus?.(),60);return()=>clearTimeout(t)},[])
  async function apply(){
    if(loading||blocked||op==='pdf2zh'&&!whole)return
    busy(true);warn('')
    try{
      const p={op,scope,confirmed:true,rev:dialog.rev,key:record?.key,owner:record?.owner,expected:isFolder&&!restore?folderRev(record):record?.expected}
      if(op==='import'){
        const result=await uploadDocument(uploaded,dialog.rev,parent,record?.key,native,record?.expected?.version,folderRev(to))
        await done({...p,parent},result)
        return
      }
      if(editFolder||editItem){
        if(!data.title.trim())throw Error(isFolder?'请输入分类名称。':'请输入文献标题。')
        p.parent=parent
        p.title=data.title.trim()
        if(editItem){
          const fields={...data,tags:parseTags(data.tags)}
          if(native&&!fresh){
            p.data=Object.fromEntries(Object.entries(fields).filter(([k,v])=>k!=='authors'&&(k==='tags'?data.tags!==init.tags.join('，'):v!==init[k])))
            if(!Object.keys(p.data).length){close();return}
          }else p.data=Object.fromEntries(Object.entries(fields).filter(([k,v])=>!native||v.length))
        }
      }
      if(assign){
        if(!from&&!to||mode!=='remove'&&!to)throw Error('请选择一个目标分类。')
        if(from&&from.key===to?.key)throw Error('请选择不同的目标分类。')
        Object.assign(p,{from:from?.key,to:to?.key,keys:items.map(i=>i.key),fromRev:folderRev(from),toRev:folderRev(to)})
      }
      const result=await api('organize',p)
      if(op==='pdf2zh'){tell('已调用 PDF2zh，请在 Zotero 查看进度或设置提示。');close();return}
      await done(p,result)
    }catch(e){warn(e.message)}
    finally{busy(false)}
  }
  const controls=<><Btn disabled={loading} onClick={close}>取消</Btn><Btn busy={loading} className={remove?'dangerBtn':''} look={remove?'':'primary'} icon={remove?Trash2:restore?ArchiveRestore:Check} disabled={!!blocked||op==='pdf2zh'&&!whole} onClick={apply}>{text}</Btn></>
  return <Modal title={heading} icon={Icon} width={editItem?645:520} lock={loading} onClose={close} foot={controls}>
    <div className="deskForm" onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.target.tagName==='INPUT'&&!remove&&op!=='pdf2zh'){e.preventDefault();apply()}}}>
      {(fresh||op==='import'&&!record||assign&&dialog.mode!=='remove')?<Field label="保存位置"><div className="scopeSelector">
        {['local','zotero'].map(s=><button key={s} aria-pressed={scope===s} className={scope===s?'isOn':''} onClick={()=>{if(s!==scope){choose(s);pick('');switchMode('add');warn('')}}}>{s==='local'?<FileText size={15}/>:<ZotIcon size={15}/>}{scopeLabel(s)}</button>)}
      </div></Field>:<div className={cx('scopeNote',native&&'zNative')}>{native?<ZotIcon size={15}/>:<FileText size={15}/>}{scopeLabel(scope)}</div>}
      {blocked&&<Flash warning>{unsupported?'所选文献含本机资料。可放进 EdgeLab 本地分类，或只选择 Zotero 文献。':op==='import'&&canWrite?'导入 PDF 需要 EdgeLab for Zotero 1.2.1 或更高版本。':'请在 Zotero 中启用本地 API 与 EdgeLab 桥接插件，再刷新论文库。'}</Flash>}
      {editFolder&&<>
        <Field label="分类名称"><input ref={input} maxLength={160} value={data.title} placeholder="例如　模型部署" onChange={e=>change('title',e.target.value)}/></Field>
        <CollectionList list={folders} scope={scope} value={parent} set={pick} except={record?.key}/>
      </>}
      {editItem&&<>
        <Field label="标题"><input ref={input} maxLength={1000} value={data.title} onChange={e=>change('title',e.target.value)}/></Field>
        <div className="formPair">
          <Field label={native&&fresh?'作者（多人用分号分隔）':'作者'}><input disabled={native&&!fresh} maxLength={1200} value={data.authors} onChange={e=>change('authors',e.target.value)}/></Field>
          <Field label="发表日期"><input maxLength={100} value={data.date} placeholder="2026" onChange={e=>change('date',e.target.value)}/></Field>
        </div>
        <div className="formPair even">
          <Field label="期刊或会议"><input maxLength={500} value={data.venue} onChange={e=>change('venue',e.target.value)}/></Field>
          <Field label="DOI"><input maxLength={500} value={data.doi} onChange={e=>change('doi',e.target.value)}/></Field>
        </div>
        <Field label="标签"><input value={data.tags} placeholder="推理，缓存，端侧" onChange={e=>change('tags',e.target.value)}/></Field>
        <Field label="摘要"><textarea value={data.abstract} rows={4} maxLength={20000} onChange={e=>change('abstract',e.target.value)}/></Field>
        {fresh&&<CollectionList list={folders} scope={scope} value={parent} set={pick} label="放入分类"/>}
        {native&&!fresh&&<small>作者顺序、姓名字段和条目类型由 Zotero 管理。仅保存你修改的字段。</small>}
        {native&&fresh&&<small>新建为期刊文章。每位作者按单字段姓名保存，可在 Zotero 继续补全。</small>}
      </>}
      {assign&&<>
        <div className="deskSummary"><strong>{items.length} 篇文献</strong><p>{items.slice(0,3).map(i=>short(i.title)).join(' · ')}{items.length>3?'…':''}</p></div>
        {movable&&<Field label="整理方式"><select aria-label="整理方式" value={mode} onChange={e=>switchMode(e.target.value)}>
          <option value="add">添加到另一分类，保留现有归属</option><option value="move">从「{source.title}」移动到另一分类</option>
          <option value="remove">仅从「{source.title}」移出</option>
        </select></Field>}
        {mode!=='remove'&&<CollectionList list={folders} scope={scope} value={parent} set={pick} label="目标分类" empty={false}/>}
        {!folders.some(f=>scopeOf(f)===scope)&&<Flash>请先在左侧对应文库旁点加号创建分类。</Flash>}
        {mode==='remove'&&<Flash>移出分类后，条目、附件和其他分类都会保留。</Flash>}
      </>}
      {op==='import'&&<>
        {record&&<div className="deskSummary">追加附件到「{short(record.title)}」</div>}
        <Field label="选择 PDF 文件"><input type="file" accept=".pdf,application/pdf" onChange={e=>setFile(e.target.files?.[0])}/></Field>
        {uploaded&&<small>{uploaded.name} · {(uploaded.size/1048576).toFixed(2)} MiB</small>}
        {!record&&<CollectionList list={folders} scope={scope} value={parent} set={pick} label="放入分类"/>}
        <Flash>{native?'复制一份 PDF 到 Zotero，原文件保留。'+(record?'作为此文献的附件保存。':'作为独立 PDF 保存，可在 Zotero 中补全条目信息。'):'复制到这台电脑的 EdgeLab 文库，保留原文件。'}每个文件上限 128 MiB。</Flash>
      </>}
      {(remove||restore||op==='pdf2zh')&&<div className="deskSummary"><strong>{record?.title}</strong></div>}
      {remove&&<Flash warning>{isFolder?'此操作只删除分类，分类里的文献会保留。请先移走子分类。':op==='attachmentTrash'?'附件会进入本地回收站，文献及原文件保留。':'文献和所属附件将移入回收站，可在论文库中恢复。'}</Flash>}
      {restore&&<Flash>如原上级分类也被删除，请先恢复上级分类。</Flash>}
      {op==='pdf2zh'&&<Flash warning>将切换到 Zotero，选择上面这一个附件，交给 PDF2zh 处理。它可能向已配置的服务发送整份 PDF 并使用额度。请确认你有权发送这份文档。</Flash>}
      {op==='pdf2zh'&&<label className="wholeConsent"><input type="checkbox" checked={whole} disabled={loading} onChange={e=>confirmWhole(e.target.checked)}/>我已核对附件，允许将这份 PDF 交给 PDF2zh</label>}
      {native&&!blocked&&op!=='pdf2zh'&&<div className="nativeNotice"><ArrowRight size={14}/>将直接修改 Zotero 个人库，Zotero 可按原设置同步。</div>}
      {error&&<div role="alert" className="formError">{error}</div>}
    </div>
  </Modal>
}
export function PluginPanel({library,refresh,close,launch,busy}) {
  const {plugins:p={},online,offlineTranslator}=library
  const values=[
    ['Zotero',online?(p.zotero||'已连接'):'未连接','读取个人文库、层级分类、元数据和附件。'],
    ['EdgeLab for Zotero',p.bridge||'未连接','确认后可写入个人文库，原生插件通过它响应请求。'],
    ['Translate for Zotero',p.translate||'未检测到','选中英文后点击翻译，可核对文字，再交给当前配置的服务。'],
    ['PDF2zh',p.pdf2zh||'未检测到','从 Zotero 附件发起全文翻译。完成后刷新论文库查看新附件。'],
    ['离线英译中',offlineTranslator?'已就绪':'未安装','使用本机的 OPUS-MT 模型，不把选段发送到翻译服务。']
  ]
  return <Modal title="插件与连接" icon={PlugZap} width={565} onClose={close} foot={<><Btn onClick={refresh} busy={busy}>重新检测</Btn><Btn look="primary" onClick={close}>完成</Btn></>}>
    <div className="deskForm">
      {values.map(([name,state,description])=><div key={name} className="pluginInfo">
        <div className="row"><strong>{name}</strong><span className="push"/><span className={state.startsWith('未')?'dim':'mint'}>{state}</span></div><p>{description}</p>
      </div>)}
      {!online&&<Btn look="outline" onClick={launch}>启动 Zotero</Btn>}
      {!p.connected&&<Empty icon={PlugZap} title="连接桌面插件">请在 Zotero 高级设置中启用本地 API。打开「工具 → 插件」，选择从文件安装 EdgeLab 的 XPI 包，再重新检测。</Empty>}
      <Flash>其他插件的原生按钮、批注和设置保留在 Zotero。点击「Zotero 阅读」可以回到附件对应页。</Flash>
    </div>
  </Modal>
}
