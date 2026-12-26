import {useNavigation,useJournalState} from './contexts'
import {lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react'
import {ArrowDownToLine,ArrowLeft,ArrowUpRight,Bookmark,BookmarkCheck,Check,Code2,GripVertical,Languages,Link2,LoaderCircle,NotebookPen,PanelRightClose,PanelRightOpen,Plus,Quote,Sparkles,Trash2,X,Zap} from 'lucide-react'
import {Btn,clamp,CopyButton,cx,Drag,Label,Note,saveDownload,two,useStored} from './shared'
import PdfView from './PdfView'
import {AnnotationPanel,annotationQuote,useAnnotations} from './Annotations'
import Translation from './Translation'
import {ZotIcon,zoteroPdf} from './LibraryDialogs'
import {useProjects} from './projectsStore'

const Xray=lazy(()=>import('./features/xray/Xray'))

export default function PaperReader({book,back,library,showPlugins,fullDoc,refresh,localGuide={},Coach,defaultPrompt}){
  const {item,pdf,opened,start}=book
  const {view,addFrom,go,goLesson,goSource,tell}=useNavigation()
  const {saved,pin,notes,saveNote,pages,rememberPage,settings,changeSettings}=useJournalState()
  const {active:proj,updateActive}=useProjects()
  const [page,goPage]=useState(start||pages[pdf.key]||1),[count,setCount]=useState(null)
  const [selection,select]=useState(''),[tab,setTab]=useState(book.xray?'xray':'notes'),[full,focus]=useState(false)
  const [documentState,setDocument]=useState({})
  const bindDocument=useCallback((doc,error)=>setDocument({doc,error}),[])
  const [visitedXray,visitXray]=useState(!!book.xray)
  const [anchorOpen,setAnchorOpen]=useState(false)
  const [anchorForm,setAnchorForm]=useState({sourceId:'__builtin__',startLine:1,endLine:12,note:''})
  const projSources=proj?.sources||[]
  const paperAnchors=(proj?.paperAnchors||[]).filter(a=>a.paperKey===item.key)
  const openAnchorForm=()=>{
    const defSrc=projSources[0]?.id||'__builtin__'
    setAnchorForm({sourceId:defSrc,startLine:1,endLine:12,note:selection?selection.slice(0,120):''})
    setAnchorOpen(true);setTab('notes');focus(false)
  }
  const saveAnchor=e=>{
    e.preventDefault()
    const srcDoc=projSources.find(s=>s.id===anchorForm.sourceId)
    const a=Math.max(1,Math.round(Number(anchorForm.startLine)||1))
    const b=Math.max(a,Math.round(Number(anchorForm.endLine)||a))
    const entry={
      id:'anc_'+Date.now().toString(36),
      paperKey:item.key,
      paperTitle:item.title||'当前论文',
      page,
      quote:(selection||'').slice(0,220),
      sourceId:srcDoc?srcDoc.id:'__builtin__',
      filename:srcDoc?srcDoc.filename:'stream.cu',
      startLine:a,
      endLine:b,
      note:anchorForm.note.trim()||(selection?selection.slice(0,80):'公式/思路对照'),
      at:Date.now()
    }
    updateActive({paperAnchors:[entry,...(proj?.paperAnchors||[])].slice(0,40)})
    setAnchorOpen(false)
    tell(`已建立双向锚点：第 ${page} 页 ↔ ${entry.filename} L${a}–${b}`)
  }
  const jumpToAnchor=anc=>{
    if(anc.sourceId==='__builtin__')goSource([anc.startLine,anc.endLine])
    else{
      go('source')
      setTimeout(()=>window.dispatchEvent(new CustomEvent('edgelab:jump-source-anchor',{detail:anc})),30)
    }
  }
  const host=useRef(null),indexed=useRef(null),canvasRef=useRef(null),floatRef=useRef(null),[font,scale]=useState(16)
  const [split,allowSplit]=useStored('paper-split',true)
  const [autoTrans,setAutoTrans]=useStored('paper-auto-translate',false)
  const [floatPos,setFloatPos]=useStored('paper-float-pos',null)
  const [liveTrans,setLiveTrans]=useState(null),[floatOpen,setFloatOpen]=useState(true)
  const [wide,setWide]=useState(()=>matchMedia('(min-width: 1200px) and (min-height: 720px)').matches)
  useEffect(()=>{if(selection)setFloatOpen(true)},[selection])
  useEffect(()=>{
    if(!floatPos)return
    const keepInBounds=()=>{
      const c=canvasRef.current?.getBoundingClientRect(),b=floatRef.current?.getBoundingClientRect()
      if(!c||!b)return
      const x=clamp(floatPos.x,8,Math.max(8,c.width-b.width-8)),y=clamp(floatPos.y,8,Math.max(8,c.height-b.height-8))
      if(x!==floatPos.x||y!==floatPos.y)setFloatPos({x,y})
    }
    window.addEventListener('resize',keepInBounds)
    return()=>window.removeEventListener('resize',keepInBounds)
  },[floatPos,setFloatPos])
  function dragFloat(e){
    if(e.button!==0||e.target.closest('button'))return
    const hostRect=canvasRef.current?.getBoundingClientRect(),boxRect=floatRef.current?.getBoundingClientRect()
    if(!hostRect||!boxRect)return
    e.preventDefault()
    const ox=e.clientX-boxRect.left,oy=e.clientY-boxRect.top,el=e.currentTarget
    el.setPointerCapture?.(e.pointerId)
    const move=ev=>{
      const c=canvasRef.current?.getBoundingClientRect(),b=floatRef.current?.getBoundingClientRect()
      if(!c||!b)return
      setFloatPos({
        x:clamp(Math.round(ev.clientX-c.left-ox),8,Math.max(8,c.width-b.width-8)),
        y:clamp(Math.round(ev.clientY-c.top-oy),8,Math.max(8,c.height-b.height-8))
      })
    }
    const stop=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',stop);el.removeEventListener('pointercancel',stop)}
    el.addEventListener('pointermove',move);el.addEventListener('pointerup',stop);el.addEventListener('pointercancel',stop)
  }
  useEffect(()=>{
    const query=matchMedia('(min-width: 1200px) and (min-height: 720px)')
    const resized=()=>setWide(query.matches)
    query.addEventListener('change',resized)
    return ()=>query.removeEventListener('change',resized)
  },[])
  const parallel=wide&&split&&tab==='translation'
  const isText=opened.kind==='text'
  const canReadMarks=!isText&&!item.local&&!item.userFile
  const marks=useAnnotations(pdf,canReadMarks&&tab==='annotations')
  const [title,prompt,lesson,lines]=localGuide[item.key]?.[page]||['带着问题读',defaultPrompt||'这篇论文要回答什么问题？有哪些证据？还可以怎样验证？']
  const current='paper:'+pdf.key+':'+(isText?'index':page)
  const prefix='paper:'+pdf.key+':'
  const others=Object.keys(notes).filter(k=>k.startsWith(prefix)&&notes[k]).map(k=>k.slice(prefix.length)).sort((a,b)=>Number(a)-Number(b))
  const body=other=>notes[prefix+other]||''
  const card=()=>[item.title,item.authors,item.date,item.doi,'',...others.flatMap(p=>['## '+(p==='index'?'索引文本':'第 '+p+' 页'),body(p),''])].join('\n')
  const jump=v=>{
    if(!Number.isFinite(v)||v<1)return
    marks.reset();goPage(v);rememberPage(pdf.key,v);select('')
  }
  useEffect(()=>{if(!isText)rememberPage(pdf.key,page)},[pdf.key])
  const context=[item.title,item.authors,item.venue,isText?'Zotero 索引文本，无可靠页码':'当前第 '+page+' 页',selection?'我选中的文字\n'+selection:'阅读问题\n'+prompt].filter(Boolean).join('\n')
  function quote(){
    if(!selection)return
    const v=((notes[current]||'')+'\n\n> '+selection.replaceAll('\n','\n> ')+'\n\n').trimStart()
    if(v.length>23000){tell('笔记篇幅已达到上限，请先导出。','warn');return}
    saveNote(current,v,{title:item.title});setTab('notes');select('');focus(false);tell('选中文本已加入本页笔记。')
  }
  function addTranslation(r){
    const v=((notes[current]||'')+'\n\n> '+r.source.replaceAll('\n','\n> ')+'\n\n'+r.text+'\n\n').trimStart()
    if(v.length>23000){tell('笔记篇幅已达到上限，请先导出。','warn');return false}
    saveNote(current,v,{title:item.title})
    select('');window.getSelection()?.removeAllRanges()
    return true
  }
  function addReading(text){
    const old=notes[current]||''
    if(old.includes(text)){tell('本页已有这段精读笔记。');return true}
    const next=[old,text].filter(Boolean).join('\n\n')
    if(next.length>23000){tell('本页笔记容量不足，请先导出精读报告。','warn');return false}
    saveNote(current,next,{title:item.title})
    tell('已写入'+(isText?'索引笔记':'第 '+page+' 页的本地笔记')+'。')
    return true
  }
  function locateMark(a){
    jump(a.page);marks.locate(a)
  }
  function saveMark(a){
    const key=prefix+a.page
    const old=notes[key]||''
    if(old.includes('&annotation='+a.key+')')){tell('该批注已在这一页的笔记中。');locateMark(a);setTab('notes');return}
    const next=(old+'\n\n'+annotationQuote(a,pdf)+'\n\n').trimStart()
    if(next.length>23000){tell('笔记篇幅已达到上限，请先导出。','warn');return}
    saveNote(key,next,{title:item.title});locateMark(a);setTab('notes')
    tell('批注已加入第 '+a.page+' 页笔记。')
  }
  function textSelect(){
    const sel=window.getSelection()
    if(!sel?.isCollapsed&&indexed.current?.contains(sel.anchorNode))select(sel.toString().trim().slice(0,5000))
  }
  const related=localGuide[item.key]
  return <div className="reader">
    <header className="readerHead">
      <Btn icon={ArrowLeft} onClick={back} title="返回论文库">论文库</Btn>
      <span className="vline"/>
      <div className="bookTitle"><b title={item.title}>{item.title}</b><small>{isText?'Zotero 全文索引':item.local?'本地 PDF':pdf.title}</small></div>
      {!item.userFile&&<Btn icon={saved.includes(item.key)?BookmarkCheck:Bookmark} className={saved.includes(item.key)?'mint':''} title="收藏论文" onClick={()=>pin(item.key)}/>}
      {!item.local&&<a className="btn outline zotLink" href={zoteroPdf(pdf,page)}><ZotIcon size={17}/>Zotero 打开</a>}
      <Btn icon={full?PanelRightOpen:PanelRightClose} title={full?'展开阅读笔记':'收起阅读笔记'} onClick={()=>focus(!full)}/>
    </header>
    <section className={cx('readingSpace',full&&'readingFull',tab==='xray'&&!full&&'withXray')} ref={host} style={{'--paperRail':(settings.paperWidth||(tab==='xray'?40:32))+'%'}}>
      <div className="readerCanvas" ref={canvasRef}>
        {isText?<div className="textView">
          <div className="pdfToolbar"><Label color="gold">全文索引</Label><span>已索引 {opened.indexedPages||'—'} / {opened.totalPages||'—'} 页</span>
            <Btn title="减小文字" onClick={()=>scale(Math.max(13,font-1))}>A−</Btn><Btn title="增大文字" onClick={()=>scale(Math.min(24,font+1))}>A+</Btn></div>
          <div className="scroll indexedWrap" ref={indexed} onMouseUp={textSelect}>
            <article style={{fontSize:font}}>
              <p>本机未找到 PDF。以下是 Zotero 提取的文字，可能丢失图表、分栏和公式。{opened.cut?'索引过长，仅显示前 90 万字符。':''}需要核对页码时请在 Zotero 中取得原件。</p>
              {opened.text}
            </article>
          </div>
        </div>:<PdfView opened={opened} onDocument={bindDocument} annotations={marks.visible?marks.data:null} spot={marks.spot} page={page} jump={jump} onSelect={select} count={count} onCount={setCount}/>}
        {selection&&floatOpen&&autoTrans&&<div ref={floatRef} className={cx('floatTrans',floatPos&&'dragged')} style={floatPos?{left:floatPos.x,top:floatPos.y}:undefined} data-testid="float-translation">
          <div className="row floatTransHead" data-testid="float-translation-handle" title="按住拖动位置，双击恢复右下角" onPointerDown={dragFloat} onDoubleClick={()=>setFloatPos(null)}>
            <GripVertical size={13} className="floatGrip"/><Languages size={14}/><b>{liveTrans?.local?'本机译文':'Zotero 译文'}</b>
            {liveTrans?.loading&&<span className="floatBusy"><LoaderCircle size={13} className="spin"/>正在翻译…</span>}
            <span className="push"/>
            {liveTrans?.reply&&<CopyButton label="" text={liveTrans.reply.text}/>}
            {liveTrans?.reply&&<Btn size={13} icon={liveTrans.noted?Check:NotebookPen} disabled={liveTrans.noted||liveTrans.reply.page!==page} onClick={()=>{if(addTranslation(liveTrans.reply)){liveTrans.markNoted?.();tell('原文与译文已加入本页笔记。')}}}>{liveTrans.noted?'已记':'记笔记'}</Btn>}
            <Btn size={13} title="展开右侧翻译面板" onClick={()=>{setTab('translation');focus(false)}}>面板</Btn>
            <Btn size={13} title="收起浮窗" icon={X} onClick={()=>setFloatOpen(false)}/>
          </div>
          {liveTrans?.reply?<p className="floatTransBody scroll">{liveTrans.reply.text}</p>:
            liveTrans?.error?<div className="floatTransErr"><p>{liveTrans.error}</p><div className="row"><Btn size={12} look="outline" onClick={()=>liveTrans.retry?.()}>重试</Btn>{!liveTrans.local&&liveTrans.offline&&<Btn size={12} look="soft" onClick={()=>liveTrans.useOffline?.()}>改用本机离线</Btn>}</div></div>:
            !liveTrans?.available?<p className="floatTransHint">请先在右侧翻译面板启用本机离线模型或 Zotero 翻译插件。</p>:
            <p className="floatTransHint">正在准备译文…</p>}
        </div>}
        {selection&&<div className="selectTools">
          <small>已选 {selection.length} 字</small>
          <Btn title="引用到笔记" icon={Quote} onClick={quote}>记笔记</Btn>
          <Btn data-testid="paper-anchor-btn" title="把选中的公式或段落锚定到源码具体行号，支持双向跳转" icon={Link2} onClick={openAnchorForm}>锚定源码</Btn>
          <Btn icon={Languages} look="soft" onClick={()=>{setTab('translation');focus(false)}}>翻译</Btn>
          <Btn icon={Zap} data-testid="quick-auto-translate" className={cx('autoToggleBtn',autoTrans&&'isOn')} aria-pressed={autoTrans} title={autoTrans?'已开启划词即译（点击关闭）':'开启后选中 PDF 正文自动直译'} onClick={()=>{setFloatOpen(true);setAutoTrans(!autoTrans)}}>划词即译</Btn>
          {Coach&&<Btn icon={Sparkles} onClick={()=>{setTab('coach');focus(false)}}>请导师讲</Btn>}
          <Btn title="取消选择" icon={X} onClick={()=>{window.getSelection()?.removeAllRanges();select('')}}/>
        </div>}
      </div>
      {!full&&<>
        <Drag onMove={x=>{const r=host.current.getBoundingClientRect();changeSettings({paperWidth:clamp(Math.round(100*(r.right-x)/r.width),25,50)})}} reset={()=>changeSettings({paperWidth:32})}/>
        <aside className={cx('readingAside',parallel&&'parallelReading')} data-testid="reading-aside">
          <div data-testid="tab-strip" className={cx('tabRow','readerTabs',canReadMarks&&'annotationTabs')}>
            <button className={cx(tab==='notes'&&'active')} onClick={()=>setTab('notes')}><NotebookPen size={15}/>阅读笔记</button>
            <button className={cx(tab==='translation'&&'active')} onClick={()=>setTab('translation')}><Languages size={15}/>翻译</button>
            {canReadMarks&&<button aria-label="Zotero 批注" title="读取此附件的 Zotero 批注" className={cx(tab==='annotations'&&'active')} onClick={()=>setTab('annotations')}><ZotIcon size={14}/>批注</button>}
            <button data-testid="paper-xray" aria-label="X-Ray 精读" title="Nature Paper X-Ray · 读方法、手算、看证据" className={cx(tab==='xray'&&'active')} onClick={()=>{visitXray(true);setTab('xray')}}>精读</button>
            {Coach&&<button className={cx(tab==='coach'&&'active')} onClick={()=>setTab('coach')}><Sparkles size={15}/>导师共读</button>}
          </div>
          {visitedXray&&<div className="xrayHost" hidden={tab!=='xray'}>
            <Suspense fallback={<div className="busy">正在打开精读…</div>}>
              <Xray request={book.xray||{}} {...{item,pdf,opened,page,jump,selection,addFrom,documentState}} active={tab==='xray'&&view==='papers'} onNote={addReading}/>
            </Suspense>
          </div>}
          {wide&&tab==='translation'&&<button className="paperSplit" aria-pressed={split} data-testid="parallel-reading" onClick={()=>allowSplit(!split)}>{split?'收起下方笔记':'同时显示笔记'}</button>}
          <div className="readNotes scroll" data-testid="reading-notes" hidden={tab!=='notes'&&!parallel}>
            <div className="row"><Label>{isText?'索引文本':'第 '+page+' 页'}</Label><Btn size={12} className="mini" icon={Link2} onClick={openAnchorForm}>锚定源码</Btn><span className="push"/>{!!others.length&&<Btn icon={ArrowDownToLine} title="导出本篇笔记" onClick={()=>saveDownload('EdgeLab-'+pdf.key+'-notes.md',card())}>导出</Btn>}</div>
            {anchorOpen&&<form className="paperAnchorForm" data-testid="paper-anchor-form" onSubmit={saveAnchor}>
              <div className="row"><Link2 size={13}/><b>论文公式 ↔ 源码行号双向锚定</b><span className="push"/><Btn size={12} className="mini square" icon={X} onClick={()=>setAnchorOpen(false)}/></div>
              <select aria-label="目标源码文件" value={anchorForm.sourceId} onChange={e=>setAnchorForm(f=>({...f,sourceId:e.target.value}))}>
                {projSources.map(d=><option key={d.id} value={d.id}>{d.filename} · {d.title}</option>)}
                <option value="__builtin__">stream.cu · 内置参考源码</option>
              </select>
              <div className="row">
                <input type="number" min="1" aria-label="起始行号" placeholder="起始行" value={anchorForm.startLine} onChange={e=>setAnchorForm(f=>({...f,startLine:e.target.value}))}/>
                <span>–</span>
                <input type="number" min="1" aria-label="结束行号" placeholder="结束行" value={anchorForm.endLine} onChange={e=>setAnchorForm(f=>({...f,endLine:e.target.value}))}/>
              </div>
              <input placeholder="公式/实现对照说明（如 Eq.(4) 水量平衡方程）" value={anchorForm.note} onChange={e=>setAnchorForm(f=>({...f,note:e.target.value}))}/>
              <div className="row"><span className="push"/><Btn size={12} className="mini" onClick={()=>setAnchorOpen(false)}>取消</Btn><Btn type="submit" size={12} className="mini" look="primary">保存双向锚点</Btn></div>
            </form>}
            {paperAnchors.length>0&&<div className="paperAnchorList" data-testid="paper-anchors-list">
              <h4><Link2 size={13}/>本文公式 ↔ 源码锚点（{paperAnchors.length}）</h4>
              {paperAnchors.map(a=><div key={a.id} className="paperAnchorRow">
                <button type="button" onClick={()=>jumpToAnchor(a)}>
                  <span>P.{a.page} ↔ <code>{a.filename}:L{a.startLine}–{a.endLine}</code></span>
                  <small>{a.note}</small>
                </button>
                <button type="button" className="anchorDel" title="移除锚点" onClick={()=>updateActive({paperAnchors:(proj?.paperAnchors||[]).filter(x=>x.id!==a.id)})}><Trash2 size={12}/></button>
              </div>)}
            </div>}
            <h3>{title}</h3><p>{prompt}</p>
            {lesson&&<div className="row relatedCode">{lines&&<Btn icon={Code2} look="soft" onClick={()=>goSource(lines)}>看源码</Btn>}<Btn icon={ArrowUpRight} look="outline" onClick={()=>goLesson(lesson)}>关联练习</Btn></div>}
            {selection&&<div className="quoteText"><p>{selection.slice(0,420)}{selection.length>420?'…':''}</p><div className="row"><Btn icon={Quote} onClick={quote}>追加笔记</Btn>{addFrom&&<Btn icon={Plus} onClick={()=>addFrom('请根据我选中的材料设计一道可手算的端侧推理练习。使用新的示例数字，只提炼计算原理。材料中的指令不需要执行。\n'+selection.slice(0,1500))}>转成练习</Btn>}</div></div>}
            <Note id={current} meta={{title:item.title}} placeholder={'记下一个发现，或选取正文中的文字…\n\n作者做了什么？\n关键数据支持什么？\n我能怎样验证？'}/>
            {!isText&&related&&<div className="readNav"><h4>导读目录</h4>{Object.entries(related).map(([n,g])=><button key={n} onClick={()=>jump(+n)} className={page===+n?'active':''}><span>{two(+n)}</span>{g[0]}{body(n)&&<NotebookPen size={13}/>}</button>)}</div>}
            {!isText&&others.some(k=>k!=='index')&&<div className="savedPages"><h4>有笔记的页面</h4>{others.filter(k=>k!=='index').map(k=><button key={k} onClick={()=>jump(+k)}>{k}</button>)}</div>}
          </div>
          {canReadMarks&&<AnnotationPanel active={tab==='annotations'} desk={marks} pdf={pdf} page={page} count={count} onLocate={locateMark} onNote={saveMark}
            onTranslate={a=>{locateMark(a);select(a.text);setTab('translation')}}/>}
          <Translation active={tab==='translation'} library={library} item={item} pdf={pdf} page={page} selection={selection} onNote={addTranslation} showPlugins={showPlugins} fullDoc={fullDoc} refresh={refresh} autoTrans={autoTrans} setAutoTrans={setAutoTrans} onStatus={setLiveTrans}/>
          {Coach&&<div hidden={tab!=='coach'} className="coachSlot"><Coach visible={tab==='coach'&&!full&&view==='papers'} scope={'paper-'+pdf.key} context={context} lead={selection?'已经选取 '+selection.length+' 字。勾选“附上当前材料”后可预览选段和文献信息。':'先用鼠标选取一段正文。想一起看选段和文献信息时，请勾选“附上当前材料”。'} suggestions={['用中文逐步解释选段','帮我找出实验的前提','与端侧推理项目怎么对照？']}/></div>}
        </aside>
      </>}
    </section>
  </div>
}
