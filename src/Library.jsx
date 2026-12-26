import {useJournalState,useNavigation} from './contexts'
import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {ArchiveRestore,ArrowDown,ArrowDownAZ,ArrowLeft,ArrowRight,ArrowUp,ArrowUpRight,Bookmark,BookmarkCheck,BookMarked,BookOpen,ChevronDown,ChevronRight,CirclePlus,Ellipsis,ExternalLink,File,FilePlus2,FileText,Folder,FolderInput,FolderOpen,FolderPlus,GraduationCap,HardDrive,Inbox,Languages,LibraryBig,NotebookPen,PanelLeft,Paperclip,PenLine,PlugZap,Plus,RefreshCw,Search,Tag,Trash2,Upload,X} from 'lucide-react'
import {api,Btn,Busy,cx,Drag,Empty,useStored} from './shared'
import {Cover} from './PdfView'
import {LibraryDialog,PluginPanel,ZotIcon,folderPath,scopeLabel,zoteroHref,zoteroPdf} from './LibraryDialogs'
import PaperReader from './PaperReader'
import {readingLink} from './features/xray/links'

const fallback={online:false,items:[],collections:[],folders:[],plugins:{},trash:[],rev:0}
const sortLabels={default:'文库顺序',title:'标题',authors:'作者',date:'年份',added:'添加时间',pdf:'附件数'}
const isTranslated=pdf=>/(zh[-_]?cn|bilingual|双语|中文|[-_.](mono|dual|zh)([-_.]|$))/i.test(pdf.title)
const countNotes=(item,notes)=>item.pdfs.reduce((n,pdf)=>n+Object.keys(notes).filter(k=>k.startsWith('paper:'+pdf.key+':')&&notes[k]).length,0)
const getScope=item=>item.local?'local':'zotero'
const belong=(item,f)=>(f.scope==='local'?item.localFolders:item.collections)?.includes(f.key)||false
const order=(a,b)=>a.localeCompare(b,'zh-CN',{numeric:true,sensitivity:'base'})
const findText=(item,search,notes)=>!search||[item.title,item.authors,item.date,item.venue,item.doi,item.abstract,...item.tags,...item.pdfs.map(a=>a.title),...item.pdfs.flatMap(p=>Object.entries(notes).filter(([k])=>k.startsWith('paper:'+p.key+':')).map(([,s])=>s))].join(' ').toLowerCase().includes(search)
const stateKey='reader-collections-v2'
function LibraryTree({folders,scope,filter,choose,show,items,folded,fold,drag,drop,pickUp,management,manage,connected}) {
  const list=folders.filter(f=>f.scope===scope).sort((a,b)=>order(a.title,b.title))
  const root=scope==='local'?'personal':'z'
  const [over,setOver]=useState('')
  const group=(parent,level)=>{
    if(level>30)return null
    return list.filter(f=>f.parent===parent||!parent&&f.parent&&!list.some(g=>g.key===f.parent)).map(f=>{
      const children=list.some(v=>v.parent===f.key),expanded=children&&!folded.includes(f.key)
      const Open=expanded||filter===f.key?FolderOpen:Folder
      const selected=filter===f.key
      return <div key={f.key} className="branch">
        <div className={cx('folderLine',selected&&'isCurrent',over===f.key&&'dropOver')} style={{'--indent':Math.min(level,6)}}
          draggable onDragStart={e=>pickUp(e,{folder:f})} onDragEnd={()=>pickUp(null)}
          onDragOver={e=>{if(drag){e.preventDefault();setOver(f.key)}}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOver('')}}
          onDrop={e=>{e.preventDefault();setOver('');drop(f)}}
          onContextMenu={e=>{e.preventDefault();manage(f.key)}}>
          {children?<button className="twisty" aria-label={(expanded?'收起':'展开')+f.title} aria-expanded={expanded} onClick={()=>fold(f.key)}>{expanded?<ChevronDown/>:<ChevronRight/>}</button>:<span className="twisty"/>}
          <button className="folderTarget" title={folderPath(list,f)} aria-current={selected?'true':undefined} onClick={()=>choose(f.key)} onDoubleClick={()=>children&&fold(f.key)}>
            <Open size={16}/><span>{f.title}</span><small>{items.filter(i=>belong(i,f)).length}</small></button>
          <Btn icon={Ellipsis} className="folderMore" title={'管理分类 '+f.title} onClick={()=>manage(management===f.key?'':f.key)}/>
        </div>
        {management===f.key&&<div className="branchActions">
          <button onClick={()=>show({op:'collectionAdd',parent:f.key,scope})}><FolderPlus size={14}/>新建子分类</button>
          <button onClick={()=>show({op:'collectionEdit',record:f,parent:f.parent,scope})}><PenLine size={14}/>重命名或移动</button>
          <button className="dangerText" onClick={()=>show({op:'collectionTrash',record:f,scope})}><Trash2 size={14}/>删除分类</button>
        </div>}
        {expanded&&group(f.key,level+1)}
      </div>
    })
  }
  return <div className="libraryTree">
    <div className="treeSection">
      <button className={cx(filter===root&&'isCurrent')} onClick={()=>choose(root)}>{scope==='local'?<HardDrive size={15}/>:<ZotIcon size={16}/>}{scopeLabel(scope)}{scope==='zotero'&&<i className={cx('treeStatus',connected&&'ready')}/>}</button>
      <Btn size={16} icon={Plus} title={'新建'+(scope==='local'?'本地':' Zotero ')+'分类'} onClick={()=>show({op:'collectionAdd',scope})}/>
    </div>
    {list.length?group('',0):<button className="noFolders" onClick={()=>show({op:'collectionAdd',scope})}><FolderPlus size={15}/>新建分类</button>}
  </div>
}
function Inspector({item,folders,pages,saved,pin,read,opening,show,choose,filter,first,edit,assign,tagSearch,library,error,back,notes}) {
  const [preview,load]=useState(null)
  const [panel,setPanel]=useState('info')
  const pdf=item.pdfs[0],page=pages[pdf?.key]||1
  const memberships=folders.filter(f=>belong(item,f))
  useEffect(()=>{
    let active=true
    load(null)
    if(item.local&&pdf)api('paper',{key:pdf.key}).then(v=>{if(active)load(v)}).catch(()=>{})
    return()=>{active=false}
  },[item.key,pdf?.key])
  const native=!item.local,custom=!!item.custom
  const attachable=custom||native&&item.type!=='attachment'&&library.plugins?.importPDF
  const count=countNotes(item,notes)
  const sourceLabel=native?'Zotero':custom?'本地文献':'项目资料'
  const canEdit=custom||native&&item.type!=='attachment'
  const follow=()=>read(item,pdf)
  return <aside className="paperInspector">
    <header className="inspectHead row">
      <Btn icon={ArrowLeft} className="mobileInspectBack" title="返回文献列表" onClick={back}/>
      {native?<ZotIcon size={16}/>:<FileText size={16}/>}<small>{sourceLabel}</small><div className="push"/>
      {native&&<a className="btn square" title="在 Zotero 定位条目" href={zoteroHref(item)}><ArrowUpRight size={17}/></a>}
      <Btn icon={saved.includes(item.key)?BookmarkCheck:Bookmark} title="收藏论文" className={saved.includes(item.key)?'mint':''} onClick={()=>pin(item.key)}/>
      {canEdit&&<Btn icon={PenLine} title="编辑文献" onClick={()=>edit(item)}/>}
      {(native||custom)&&<Btn icon={Trash2} title="删除文献" onClick={()=>show({op:'itemTrash',scope:getScope(item),record:item})}/>}
    </header>
    <div className="inspectPage scroll">
      <h2>{item.title}</h2>
      <p className="byline">{[item.authors,item.date].filter(Boolean).join(' · ')||'未填写作者与年份'}</p>
      <div className="inspectActions">
        {pdf&&<Btn icon={BookOpen} busy={!!opening} look="primary" onClick={follow}>{page>1?'继续第 '+page+' 页':'开始阅读'}</Btn>}
        {pdf&&<Btn icon={GraduationCap} data-testid="library-xray" busy={!!opening} look="outline" onClick={()=>read(item,pdf,undefined,true)}>X-Ray 精读</Btn>}
        {first&&<Btn icon={ArrowRight} look="outline" onClick={()=>read(item,pdf,first[1])}>{first[0]}</Btn>}
        {native&&pdf&&<a className="btn outline" href={zoteroPdf(pdf,page)}><ZotIcon size={15}/>Zotero 阅读</a>}
        {!pdf&&attachable&&<Btn icon={Paperclip} look="outline" onClick={()=>show({op:'import',scope:getScope(item),record:item})}>添加 PDF</Btn>}
        {!pdf&&native&&!attachable&&<a className="btn outline" href={zoteroHref(item)}><ZotIcon size={15}/>在 Zotero 添加附件</a>}
        <Btn icon={FolderInput} title="整理所选文献" onClick={()=>assign([item])}>归类</Btn>
      </div>
      {error&&<div role="alert" className="formError">{error}</div>}
      <nav className="inspectTabs">{[['info','信息'],['files','附件 '+item.pdfs.length],['notes','笔记 '+count]].map(([id,t])=><button className={panel===id?'on':''} key={id} onClick={()=>setPanel(id)}>{t}</button>)}</nav>
      {panel==='info'&&<>
        {preview&&<button className="coverFrame" title="打开文档" onClick={follow}><Cover opened={preview}/></button>}
        <div className="infoTable">
          {item.venue&&<><span>来源</span><p>{item.venue}</p></>}
          {item.doi&&<><span>DOI</span><a href={'https://doi.org/'+encodeURI(item.doi)} rel="noreferrer" target="_blank">{item.doi}<ExternalLink size={12}/></a></>}
          {item.added>0&&<><span>添加于</span><p>{new Date(item.added).toLocaleDateString('zh-CN')}</p></>}
        </div>
        <div className="inspectorBlock">
          <div className="row"><Folder size={15}/><h4>所属分类</h4><span className="push"/><Btn title="添加分类归属" size={15} icon={Plus} onClick={()=>assign([item])}/></div>
          {!memberships.length&&<button className="quietLink" onClick={()=>assign([item])}>尚未归类，选择文件夹</button>}
          {memberships.map(f=><div key={f.key} className={cx('membership',filter===f.key&&'on')}>
            <button title={scopeLabel(f.scope)+' / '+folderPath(folders,f)} onClick={()=>choose(f.key,item.key)}>{f.scope==='local'?<HardDrive size={14}/>:<ZotIcon size={14}/>}<span>{folderPath(folders,f)}</span></button>
            <Btn title={'移出分类 '+f.title} size={14} icon={X} onClick={()=>show({op:'assign',mode:'remove',source:f,items:[item],scope:f.scope})}/></div>)}
        </div>
        {!!item.tags.length&&<div className="tagStrip">{item.tags.map(t=><button key={t} onClick={()=>tagSearch(t)}><Tag size={11}/>{t}</button>)}</div>}
        <div className="inspectorBlock"><h4>{item.local&&!custom?'阅读建议':'摘要'}</h4><p className="inspectAbstract">{item.abstract||'尚未收录摘要。'}</p></div>
      </>}
      {panel==='files'&&<div className="attachedList">
        {item.pdfs.map(v=><div key={v.key} className="fileCard">
          <button onClick={()=>read(item,v)}><FileText size={20}/><span>{v.title}<small>{isTranslated(v)?'疑似译文 · ':''}{pages[v.key]?'第 '+pages[v.key]+' 页':'PDF 附件'}</small></span><ChevronRight size={15}/></button>
          {native&&<div className="row"><a className="btn" href={zoteroPdf(v,pages[v.key]||1)}><ZotIcon size={14}/>本页打开</a>{library.plugins?.pdf2zh&&<Btn icon={Languages} size={15} onClick={()=>show({op:'pdf2zh',scope:'zotero',record:v})}>PDF2zh 全文</Btn>}</div>}
          {custom&&<Btn icon={Trash2} size={14} onClick={()=>show({op:'attachmentTrash',scope:'local',record:{...v,owner:item.key}})}>移除附件</Btn>}
        </div>)}
        {!item.pdfs.length&&<p className="inspectAbstract">此条目还没有 PDF 附件。</p>}
        {attachable&&<Btn icon={Paperclip} look="outline" onClick={()=>show({op:'import',scope:getScope(item),record:item})}>追加 PDF 附件</Btn>}
        {native&&<p className="footSmall">整篇翻译完成后刷新列表，查看插件新增的译文附件。</p>}
      </div>}
      {panel==='notes'&&<div className="inspectNotes">
        {item.pdfs.flatMap(v=>Object.entries(notes).filter(([k,s])=>k.startsWith('paper:'+v.key+':')&&s).map(([k,s])=>{
          const n=k.split(':')[2]
          return <button key={k} onClick={()=>read(item,v,Number(n)||1)}><small><NotebookPen size={14}/>{n==='index'?'全文索引':'第 '+n+' 页'}</small><p>{s}</p></button>
        }))}
        {!count&&<Empty icon={NotebookPen} title="还没有阅读笔记">打开正文，选中句子即可记笔记或翻译。</Empty>}
      </div>}
    </div>
  </aside>
}

export default function Library({Guide,Coach,firstSteps={},localGuide,defaultPrompt}) {
  const {notes,pages,saved,pin}=useJournalState()
  const {tell,paperRequest,view}=useNavigation()
  const [library,setLibrary]=useState(fallback),[loading,busy]=useState(true),[filter,change]=useStored(stateKey,'all')
  const [query,search]=useState(''),[tag,tagSearch]=useState(''),[which,select]=useState(''),[book,readBook]=useState(null)
  const [opening,wait]=useState(''),[guide,showGuide]=useState(false),[error,problem]=useState(''),[openingZ,launchSet]=useState(false)
  const [folded,setFolded]=useStored('collapsed-collections',[]),[sort,sortBy]=useStored('shelf-sort',{key:'default',direction:1})
  const [modal,dialog]=useState(null),[management,manage]=useState(''),[selected,check]=useState([]),[drag,setDrag]=useState(null)
  const [panel,swap]=useState('list'),[extraTrash,setTrash]=useState([]),[dropFile,dragFile]=useState(false)
  const upload=useRef(null),live=useRef(0),reader=useRef(0),root=useRef(null),searchRef=useRef(null)
  const [sizing,resize]=useStored('library-panes',{})
  const [locate,locating]=useState(false),[lookup,look]=useState(''),[tagLimit,expandTags]=useState(false)
  const anchor=useRef('')
  const all=library.items
  const folders=useMemo(()=>[...library.folders.map(c=>({...c,scope:'local'})),...library.collections.map(c=>({...c,scope:'zotero'}))],[library])
  const searchTerm=lookup.trim().toLowerCase()
  const hits=useMemo(()=>{
    if(!searchTerm)return []
    const names=folders.filter(f=>f.title.toLowerCase().includes(searchTerm)).map(f=>({k:f.key,name:f.title,scope:f.scope,desc:scopeLabel(f.scope)+' / '+folderPath(folders,f)}))
    const terms=new Set(all.flatMap(i=>i.tags.filter(t=>t.toLowerCase().includes(searchTerm))))
    return [...names,...[...terms].map(t=>({k:'tag:'+t,name:t,scope:'tag',desc:'标签 · 全部文献'}))]
  },[folders,searchTerm,all])
  const current=folders.find(c=>c.key===filter)
  const scope=current?.scope||(filter==='z'?'zotero':'local')
  const choose=(key,active='')=>{change(key);search('');tagSearch('');select(active);check([]);manage('');swap('list');problem('');anchor.current='';locating(false);look('');expandTags(false)}
  const toMatch=v=>{
    if(v.scope==='tag'){choose('all');tagSearch(v.name)}
    else {setFolded([]);choose(v.k)}
  }
  const show=p=>{manage('');dialog({...p,rev:library.rev})}
  const close=()=>dialog(null)
  const fetchItems=useCallback(async (force=false)=>{
    const id=++live.current
    busy(true)
    try{
      const info=await api('papers',{force})
      if(live.current===id){
        setLibrary(info)
        if(force)problem('')
      }
      return info
    }catch(e){tell(e.message,'warn');return null}
    finally{if(live.current===id)busy(false)}
  },[])
  useEffect(()=>{fetchItems()},[fetchItems])
  useEffect(()=>{
    if(view!=='papers')return
    function focus(){
      if(!book&&!modal&&Date.now()-library.time>30000)fetchItems(true)
    }
    function key(e){
      if(modal||book||guide||document.querySelector('[role="dialog"]'))return
      if(e.key==='Escape'){manage('');check([]);swap('list');locating(false);look('')}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();searchRef.current?.focus();searchRef.current?.select()}
    }
    window.addEventListener('focus',focus);window.addEventListener('keydown',key)
    return ()=>{window.removeEventListener('focus',focus);window.removeEventListener('keydown',key)}
  },[view,book,modal,library,guide])
  useEffect(()=>{
    if(filter!=='trash'||!library.plugins.connected){setTrash([]);return}
    let active=true
    api('organize',{scope:'zotero',op:'trash'}).then(r=>{if(active)setTrash(r.entries.map(v=>({...v,scope:'zotero'})))}).catch(e=>{if(active)tell(e.message,'warn')})
    return ()=>{active=false}
  },[filter,library])
  useEffect(()=>{
    if(!paperRequest)return
    const {item,pdf,start}=paperRequest
    choose('all',item.key);readBook(null)
    if(pdf)read(item,pdf,start)
  },[paperRequest])
  useEffect(()=>{
    const onJumpPaper=ev=>{
      const {paperKey,page}=ev.detail||{}
      if(!paperKey)return
      const target=all.find(i=>i.key===paperKey)
      if(target?.pdfs?.[0]){
        choose('all',target.key)
        read(target,target.pdfs[0],page||1)
      }
    }
    window.addEventListener('edgelab:jump-paper',onJumpPaper)
    return()=>window.removeEventListener('edgelab:jump-paper',onJumpPaper)
  },[all])
  async function launch(){
    launchSet(true)
    try{
      await api('zotero')
      for(let n=0;n<7;n++){
        await new Promise(r=>setTimeout(r,1200))
        if((await fetchItems(true))?.online)return
      }
      tell('Zotero 尚未连接，请检查高级设置中的本地 API。','warn')
    }catch(e){tell(e.message,'warn')}
    finally{launchSet(false)}
  }
  // A local link opens only an attachment already in this library. It never sends a prompt.
  const seenXray=useRef('')
  useEffect(()=>{
    function fromLink(){
      const request=readingLink(location.hash)
      if(!request){seenXray.current='';return}
      if(loading||view!=='papers'||seenXray.current===location.hash)return
      const item=all.find(i=>i.pdfs.some(p=>p.key===request.key))
      if(!item)return
      seenXray.current=location.hash
      choose('all',item.key)
      read(item,item.pdfs.find(p=>p.key===request.key),request.page,request)
    }
    fromLink()
    window.addEventListener('hashchange',fromLink)
    return ()=>window.removeEventListener('hashchange',fromLink)
  },[all,loading,view])
  async function read(item,pdf,start,xray=false){
    if(!pdf)return
    const seq=++reader.current
    showGuide(false);problem('');wait(pdf.key)
    try{
      const opened=await api('paper',{key:pdf.key})
      if(seq===reader.current)readBook({item,pdf,opened,start,token:seq,xray})
    }catch(e){if(seq===reader.current){problem(e.message);tell(e.message,'warn')}}
    finally{if(seq===reader.current)wait('')}
  }
  async function importLocal(e){
    const f=e.target.files?.[0]
    if(!f)return
    e.target.value=''
    if(!/\.pdf$/i.test(f.name)||f.size>240*1024*1024){tell('请选择 240 MiB 以内的 PDF。','warn');return}
    const stamp=new TextEncoder().encode(f.name+'|'+f.size+'|'+f.lastModified)
    const key='U'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',stamp)).slice(0,5),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase()
    const pdf={title:f.name,key}
    readBook({item:{key,title:f.name,local:true,userFile:true,pdfs:[pdf]},pdf,opened:{kind:'pdf',blob:f}})
  }
  const hasNotes=i=>countNotes(i,notes)>0
  const categories=[['all','全部文献',LibraryBig,()=>true],['pinned','我的收藏',Bookmark,i=>saved.includes(i.key)],['notes','阅读笔记',NotebookPen,hasNotes],
    ['unfiled','未分类',Inbox,i=>!i.collections.length&&!i.localFolders.length],
    ...(Guide?[['local','项目资料',BookMarked,i=>i.local&&!i.custom]]:[])]
  const category=categories.find(c=>c[0]===filter)
  const label=category?.[1]||(filter==='trash'?'回收站':current?.title||(filter==='z'||filter==='personal'?scopeLabel(scope):'全部文献'))
  const base=all.filter(i=>category?category[3](i):current?belong(i,current):filter==='personal'?i.custom||i.localFolders?.length:filter==='z'?!i.local:filter!=='trash')
  const q=query.trim().toLowerCase(),shown=base.filter(i=>(!tag||i.tags.includes(tag))&&findText(i,q,notes))
  const trash=[...library.trash,...extraTrash].filter(t=>t.title.toLowerCase().includes(q))
  const tags=useMemo(()=>{
    const map=new Map()
    for(const i of base)for(const t of i.tags)if(t)map.set(t,(map.get(t)||0)+1)
    return [...map].sort((a,b)=>b[1]-a[1]||order(a[0],b[0]))
  },[filter,library,saved,notes])
  const sortValue=(i,k)=>k==='pdf'?i.pdfs.length:i[k]||''
  if(sort.key!=='default')shown.sort((a,b)=>sort.direction*order(String(sortValue(a,sort.key)),String(sortValue(b,sort.key))))
  const changeSort=key=>sortBy({key,direction:sort.key===key?-sort.direction:key==='added'||key==='date'?-1:1})
  const item=shown.find(i=>i.key===which)||shown[0],checked=shown.filter(i=>selected.includes(i.key))
  const batch=checked.length?checked:item?[item]:[]
  const assign=(items,target,mode='add')=>{
    const pick=target?.scope||(items.some(i=>i.local)?'local':current?.scope||'zotero')
    show({op:'assign',scope:pick,items,target,source:current,mode})
  }
  const edit=item=>show({op:'itemEdit',record:item,scope:getScope(item)})
  const addPdf=file=>show({op:'import',scope:library.plugins.importPDF?scope:'local',parent:scope==='local'||library.plugins.importPDF?current?.key:'',file})
  const addItem=()=>show({op:'itemAdd',scope,parent:current?.key})
  const pickUp=(e,next=null)=>{
    if(e){e.dataTransfer.setData('application/x-edgelab-library','internal');e.dataTransfer.effectAllowed='copyMove'}
    setDrag(next)
  }
  const drop=f=>{
    if(drag?.items)assign(drag.items,f)
    if(drag?.folder&&drag.folder.key!==f.key){
      const prev=drag.folder
      if(prev.scope!==f.scope)tell('两个文库的分类独立，不能跨文库移动。','warn')
      else show({op:'collectionEdit',scope:f.scope,record:prev,parent:f.key})
    }
    setDrag(null)
  }
  const fold=key=>setFolded(v=>v.includes(key)?v.filter(k=>k!==key):[...v,key])
  const mark=(i,val)=>{anchor.current=i.key;check(prev=>val?[...new Set([...prev,i.key])]:prev.filter(k=>k!==i.key))}
  const pick=(i)=>{anchor.current=i.key;select(i.key);swap('detail');manage('');problem('')}
  const range=(i,union=false)=>{
    let a=shown.findIndex(k=>k.key===(anchor.current||item?.key))
    const b=shown.indexOf(i)
    if(a<0)a=b
    anchor.current=shown[a].key
    const keys=shown.slice(Math.min(a,b),Math.max(a,b)+1).map(t=>t.key)
    select(i.key);check(v=>union?[...new Set([...v,...keys])]:keys)
  }
  function rowKey(e,i){
    const key=e.key
    if((e.ctrlKey||e.metaKey)&&key.toLowerCase()==='a'){e.preventDefault();check(shown.map(v=>v.key));return}
    if(key==='Enter'&&i.pdfs.length){e.preventDefault();read(i,i.pdfs[0]);return}
    if(key==='F2'&&(i.custom||!i.local&&i.type!=='attachment')){e.preventDefault();edit(i);return}
    if(key==='Delete'&&(i.custom||!i.local)&&!checked.length){e.preventDefault();show({op:'itemTrash',scope:getScope(i),record:i});return}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(key))return
    e.preventDefault()
    const idx=key==='Home'?0:key==='End'?shown.length-1:shown.indexOf(i)+(key==='ArrowDown'?1:-1)
    if(!shown[idx])return
    if(e.shiftKey)range(shown[idx])
    else {manage('');anchor.current=shown[idx].key;select(shown[idx].key);check([])}
    root.current?.querySelectorAll('.vaultRows .paperRow')[idx]?.focus()
  }
  async function done(p,result) {
    // Keep the form locked during the post-write refresh. The target collection
    // and its items must be visible when the form closes.
    const info=await fetchItems(p.scope==='zotero')
    if(!info){close();tell('已提交，刷新未完成，请手动刷新核对。','warn');return}
    const key=result.key||p.key
    const deck=p.scope==='local'?'personal':'z'
    check([]);manage('')
    if(p.op==='collectionAdd'||p.op==='collectionEdit'){
      setFolded([]);choose(key)
    }else if(p.op==='collectionTrash'&&filter===key)choose(deck)
    else if(p.op==='itemAdd'||p.op==='import'||p.op==='itemEdit')choose(p.parent||'all',key)
    else if(p.op==='assign'&&p.to){setFolded([]);choose(p.to,p.keys[0])}
    else if(p.op==='itemTrash'){select('');swap('list')}
    else if(p.op==='itemRestore'||p.op==='attachmentRestore')choose('all',key)
    else if(p.op==='collectionRestore'){setFolded([]);choose(key)}
    close()
    tell(p.op.endsWith('Trash')?'已移入回收站，可以恢复。':p.op.endsWith('Restore')?'已恢复。':p.scope==='zotero'?'已更新 Zotero 个人库。':'已保存到 EdgeLab 本地文库。')
  }
  const refresh=()=>fetchItems(true)
  const showPlugins=()=>show({op:'plugins'})
  const dialogs=modal?.op==='plugins'?<PluginPanel library={library} refresh={refresh} launch={launch} close={close} busy={loading||openingZ}/>:
    modal?<LibraryDialog dialog={modal} folders={folders} library={library} close={close} done={done}/>:null
  if(book)return <>
    <PaperReader key={book.pdf.key+(book.token||'')} book={book} back={()=>{readBook(null);seenXray.current='';if(location.hash.startsWith('#papers/xray/'))history.replaceState(null,'','#papers')}} library={library} showPlugins={showPlugins}
      fullDoc={()=>show({op:'pdf2zh',record:book.pdf,scope:'zotero'})} refresh={async()=>{if(await refresh())tell('附件列表已刷新，返回论文库可查看。')}}
      Coach={Coach} localGuide={localGuide} defaultPrompt={defaultPrompt}/>
    {dialogs}
  </>
  const treeProps={folders,filter,choose,show,items:all,folded,fold,drag,drop,pickUp,management,manage,connected:library.online}
  const trashView=filter==='trash'
  const toggleTag=v=>{tagSearch(tag===v?'':v);swap('list');check([])}
  const sortButton=(key,cls)=> <button className={cx(cls,sort.key===key&&'sorted')} onClick={()=>changeSort(key)}>{sortLabels[key]}{sort.key===key&&(sort.direction===1?<ArrowUp size={12}/>:<ArrowDown size={12}/>)}</button>

  return <div ref={root} style={{'--left-size':sizing.left?sizing.left+'px':undefined,'--right-size':sizing.right?sizing.right+'px':undefined}} className={cx('libraryDesk',panel==='tree'&&'showTree',panel==='detail'&&item&&'showDetail',trashView&&'trashMode')}
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();dragFile(true)}}}
    onDragLeave={e=>{if(!root.current?.contains(e.relatedTarget))dragFile(false)}}
    onDrop={e=>{if(e.dataTransfer.files.length){e.preventDefault();dragFile(false);if(e.dataTransfer.files.length!==1)tell('请一次拖入一篇 PDF。','warn');else addPdf(e.dataTransfer.files[0])}}}>
    <aside className="vaultRail">
      <header className="row"><h2>论文库</h2><span className="push"/>
        <Btn icon={Search} title="查找分类或标签" className={locate?'mint':''} onClick={()=>{locating(!locate);look('')}}/>
        <Btn icon={FolderPlus} title="新建分类" onClick={()=>show({op:'collectionAdd',scope,parent:current?.key})}/>
        <Btn icon={RefreshCw} title="刷新 Zotero" busy={loading} onClick={refresh}/>
        <Btn icon={X} className="drawerClose" title="收起分类栏" onClick={()=>swap('list')}/>
      </header>
      {locate&&<div className="searchBox treeFind"><Search size={14}/><input aria-label="查找分类或标签" placeholder="查找分类或标签" autoFocus value={lookup} onChange={e=>look(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&hits.length)toMatch(hits[0])}}/>
        <Btn icon={X} size={14} title="关闭分类搜索" onClick={()=>{locating(false);look('')}}/></div>}
      <div className="vaultTree scroll">
        {searchTerm?<section className="treeHits">{hits.length?hits.map(v=><button key={v.k} onClick={()=>toMatch(v)} title={v.desc}>
          {v.scope==='tag'?<Tag size={15}/>:<Folder size={15}/>}<span>{v.name}<small>{v.desc}</small></span></button>):<p>未找到分类或标签。</p>}</section>:<>
        <div className="smartViews">
          {categories.map(([key,name,I,test])=><button className={cx(filter===key&&'isCurrent')} key={key} onClick={()=>choose(key)}><I size={16}/>{name}<small>{all.filter(test).length}</small></button>)}
        </div>
        <LibraryTree {...treeProps} scope="zotero"/>
        <LibraryTree {...treeProps} scope="local"/>
        <button className={cx('vaultTrash',trashView&&'isCurrent')} onClick={()=>choose('trash')}><Trash2 size={15}/>回收站</button>
        {!!tags.length&&<div className="vaultTags"><div className="row"><Tag size={14}/>标签<span className="push"/>{tag&&<button onClick={()=>toggleTag(tag)}>清除</button>}</div>
          <div className="tagStrip">{tags.slice(0,tagLimit?tags.length:24).map(([t,n])=><button key={t} title={t+' · '+n+' 篇'} className={tag===t?'on':''} onClick={()=>toggleTag(t)}>{t}</button>)}</div>
          {tags.length>24&&<button className="allTags" onClick={()=>expandTags(!tagLimit)}>{tagLimit?'收起标签':'其余 '+(tags.length-24)+' 个标签'}</button>}
        </div>}
        </>}
      </div>
      <footer className="connectionCard">
        <button onClick={showPlugins} title="插件与连接"><PlugZap size={17}/><span>插件与连接<small>{loading?'刷新中…':library.plugins.connected?'Zotero '+library.plugins.zotero+' · 已连接':library.online?'Zotero · 只读':library.cached?'离线 · 上次列表':'Zotero 未连接'}</small></span><ChevronRight size={15}/></button>
        {!library.online&&!loading&&<Btn icon={ZotIcon} look="outline" busy={openingZ} onClick={launch}>启动 Zotero</Btn>}
      </footer>
    </aside>
    <div className="paneEdge edgeLeft"><Drag title="调整分类栏，双击复原" onMove={x=>resize(s=>({...s,left:Math.round(x-root.current.getBoundingClientRect().left)}))} reset={()=>resize(s=>({...s,left:0}))}/></div>
    {!trashView&&<div className="paneEdge edgeRight"><Drag title="调整信息栏，双击复原" onMove={x=>resize(s=>({...s,right:Math.round(root.current.getBoundingClientRect().right-x)}))} reset={()=>resize(s=>({...s,right:0}))}/></div>}
    {panel==='tree'&&<button className="drawerCurtain" aria-label="关闭分类栏" onClick={()=>swap('list')}/>}
    <section className="vaultMain">
      <header className="vaultControls">
        <div className="row vaultTrail">
          <Btn className="drawerOpen" icon={PanelLeft} title="展开分类栏" onClick={()=>swap('tree')}/>
          {current?<><span>{scopeLabel(scope)}</span><ChevronRight size={13}/></>:<LibraryBig size={17}/>}
          <h2 data-testid="library-current-folder" title={current?folderPath(folders,current):label}>{label}</h2><span className="paperCount">{trashView?trash.length:shown.length}</span>
          {current&&<Btn icon={PenLine} size={14} title="编辑当前分类" onClick={()=>show({op:'collectionEdit',record:current,parent:current.parent,scope})}/>}
          <span className="push"/>
          <Btn className="drawerOpen" icon={RefreshCw} title="刷新文库" busy={loading} onClick={refresh}/>
          <Btn className="drawerOpen" icon={PlugZap} title="插件状态" onClick={showPlugins}/>
          {Guide&&<Btn icon={GraduationCap} look="soft" onClick={()=>showGuide(true)}>TMC 选读</Btn>}
        </div>
        {!trashView&&<div className="vaultToolbar">
          <Btn icon={FilePlus2} title="新建文献" onClick={addItem}><span>新建文献</span></Btn>
          <Btn icon={Upload} title="导入 PDF" onClick={()=>addPdf()}><span>导入 PDF</span></Btn>
          <Btn icon={File} title="临时打开 PDF，不保存副本" onClick={()=>upload.current?.click()}><span className="temporaryPdf">临时打开</span></Btn>
          <input hidden type="file" ref={upload} accept=".pdf,application/pdf" onChange={importLocal}/>
          <span className="barSep"/>
          <Btn icon={FolderInput} title="批量整理分类" disabled={!batch.length||batch.length>100} onClick={()=>assign(batch)}>归类{checked.length?' '+checked.length:''}</Btn>
          <span className="push"/>
          <label className="vaultSort" title="更改排序"><ArrowDownAZ size={16}/><select aria-label="文献排序" value={sort.key} onChange={e=>changeSort(e.target.value)}>{Object.entries(sortLabels).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label>
        </div>}
        <div className="searchBox"><Search size={16}/><input ref={searchRef} placeholder={trashView?'搜索回收站':'搜索标题、作者、标签、笔记或 DOI'} aria-label="搜索文献" value={query} onChange={e=>{search(e.target.value);check([])}}/>
          {query?<Btn icon={X} title="清空搜索" onClick={()=>search('')}/>:<kbd>Ctrl F</kbd>}
        </div>
        {(tag||checked.length>0)&&<div className="row activeFilter">
          {tag&&<button onClick={()=>tagSearch('')}><Tag size={13}/>{tag}<X size={13}/></button>}
          {!!checked.length&&<><span>选中 {checked.length} 篇</span>{current&&<button onClick={()=>assign(checked,null,'remove')}>移出分类</button>}
            <button onClick={()=>check([])}>取消选择</button>{checked.length>100&&<small>单次最多 100 篇</small>}</>}
        </div>}
      </header>
      {trashView?<div className="trashList scroll">
        <p>这里只提供恢复。删除分类不会删除文献，Zotero 的回收站仍受它自己的清理设置管理。</p>
        {!library.plugins.connected&&<p>连接桥接插件后可查看 Zotero 的回收站。</p>}
        {!trash.length?<Empty icon={ArchiveRestore} title="暂无可恢复内容"/>:trash.map(t=><div key={t.scope+t.kind+t.key} className="binRow">
          {t.kind==='collection'?<Folder size={17}/>:<FileText size={17}/>}<div><h4>{t.title}</h4><small>{scopeLabel(t.scope)} · {({item:'文献',collection:'分类',attachment:'附件'})[t.kind]}</small></div>
          <Btn icon={ArchiveRestore} look="outline" onClick={()=>show({op:t.kind+'Restore',scope:t.scope,record:t})}>恢复</Btn></div>)}
      </div>:<>
        <div className="tableHeader vaultGrid">
          <input type="checkbox" aria-label="全选当前文献" checked={!!shown.length&&checked.length===shown.length}
            ref={el=>{if(el)el.indeterminate=!!checked.length&&checked.length!==shown.length}} onChange={e=>check(e.target.checked?shown.map(i=>i.key):[])}/>
          {sortButton('title','titleColumn')}{sortButton('authors','authorColumn')}{sortButton('date','yearColumn')}
          <button className="attachmentColumn" title="按附件数排序" onClick={()=>changeSort('pdf')}><Paperclip size={14}/></button>
        </div>
        <div data-testid="library-rows" className="vaultRows scroll">
          {loading&&!all.length?<Busy>正在整理文库…</Busy>:!shown.length?<Empty icon={query?Search:FolderOpen} title={query?'没有找到匹配的文献':'这里还没有文献'} action={query||tag?<Btn look="outline" onClick={()=>{search('');tagSearch('')}}>清除筛选</Btn>:<Btn look="outline" icon={CirclePlus} onClick={addItem}>新建文献</Btn>}>{current?'可以把文献拖入左侧分类，或选择文献后点「归类」。':'可以导入 PDF 或连接 Zotero 个人库。'}</Empty>:
          shown.map(i=><div key={i.key} className={cx('vaultRecord',selected.includes(i.key)&&'checked',item?.key===i.key&&'current')}
            draggable onDragStart={e=>pickUp(e,{items:selected.includes(i.key)?checked:[i]})} onDragEnd={()=>pickUp(null)}>
            <input type="checkbox" aria-label={'选择 '+i.title} checked={selected.includes(i.key)} onChange={e=>mark(i,e.target.checked)}/>
            <button data-testid="library-record" className={cx('paperRow',item?.key===i.key&&'active')} onClick={e=>e.shiftKey?range(i,e.ctrlKey||e.metaKey):e.ctrlKey||e.metaKey?mark(i,!selected.includes(i.key)):pick(i)}
              onDoubleClick={()=>read(i,i.pdfs[0])} onContextMenu={e=>{e.preventDefault();assign(selected.includes(i.key)?checked:[i])}}
              onKeyDown={e=>rowKey(e,i)}>
              <span className="titleColumn" title={i.title}>{i.pdfs.length?<FileText className="paperFile" size={17}/>:<BookMarked size={16}/>}
                <h4>{i.title}</h4>{hasNotes(i)&&<NotebookPen size={13}/>} {saved.includes(i.key)&&<BookmarkCheck size={13} className="mint"/>}</span>
              <span className="authorColumn" title={i.authors}>{i.authors||i.venue||'—'}</span><span className="yearColumn">{i.date||'—'}</span>
              <span className="attachmentColumn">{i.pdfs.length>0&&(i.pdfs.length>1?<b>{i.pdfs.length}</b>:<Paperclip size={14}/>)}</span>
            </button>
          </div>)}
        </div>
        <footer className="vaultStatus"><span>{shown.length} 篇 · {shown.reduce((a,i)=>a+i.pdfs.length,0)} 份 PDF</span><span className="push"/><span>双击阅读 · 拖动归类</span></footer>
      </>}
    </section>
    {!trashView&&(item?<Inspector key={item.key} {...{item,folders,pages,saved,pin,read,opening,show,choose,filter,edit,assign,library,error,notes}} first={firstSteps[item.key]} tagSearch={toggleTag} back={()=>swap('list')}/>:<aside className="paperInspector"><Empty icon={BookOpen} title="文献信息">选择一篇论文查看详情。</Empty></aside>)}
    {guide&&Guide&&<Guide close={()=>showGuide(false)} items={all} read={read}/>}
    {dropFile&&<div className="dropNotice"><Upload size={22}/>松开鼠标，导入本地 PDF</div>}
    {dialogs}
  </div>
}
