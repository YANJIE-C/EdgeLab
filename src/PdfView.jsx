import {usePreference} from './usePreference'
import {useJournalState} from './contexts'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Expand,LoaderCircle,Minus,Moon,Plus,Search,Sun,X} from 'lucide-react'
import {Busy,Btn,clamp,Empty,token} from './shared'
import {extractPdfSelectionText,suppressMarginLineNumbers} from './pdfClean'

let pdfPromise
function pdfjs(){
  if(!pdfPromise)pdfPromise=import('pdfjs-dist/build/pdf.mjs').then(mod=>{
    mod.GlobalWorkerOptions.workerSrc='/pdf.worker.mjs'
    return mod
  })
  return pdfPromise
}
const options={cMapUrl:'/cmaps/',cMapPacked:true,standardFontDataUrl:'/standard_fonts/',wasmUrl:'/wasm/',iccUrl:'/iccs/',isEvalSupported:false,useSystemFonts:true,enableXfa:false}
export function usePdf(opened){
  const [state,change]=useState({})
  useEffect(()=>{
    let ended=false,task
    if(!opened||opened.kind!=='pdf'){change({});return}
    change({loading:true})
    ;(async()=>{
      try{
        const lib=await pdfjs()
        if(ended)return
        task=lib.getDocument({...options,...(opened.blob?{data:new Uint8Array(await opened.blob.arrayBuffer())}:{url:opened.file,httpHeaders:{'X-EdgeLab':token}})})
        const doc=await task.promise
        if(!ended)change({doc,lib,loading:false})
        else await task.destroy()
      }catch(e){if(!ended)change({error:e.name==='PasswordException'?'PDF 已加密，请在 Zotero 中打开。':'当前 PDF 载入失败。请刷新列表，或使用 Zotero 查看。'})}
    })()
    return()=>{ended=true;if(task)task.destroy().catch(()=>{})}
  },[opened])
  return state
}
function printPage({target,doc,lib,page,width,preview,ready,error,fit}){
  let task,layer,ended=false
  const wrapper=target
  ;(async()=>{
    try{
      const p=await doc.getPage(page)
      if(ended)return
      const natural=p.getViewport({scale:1})
      const scale=width/natural.width,viewport=p.getViewport({scale})
      const dpi=Math.min(preview?1.4:2.25,Math.max(1.55,window.devicePixelRatio),4400/Math.max(viewport.width,viewport.height))
      const surface=document.createElement('div')
      surface.className='pdfSheet'
      surface.style.width=viewport.width+'px';surface.style.height=viewport.height+'px'
      surface.style.setProperty('--scale-factor',scale)
      surface.style.setProperty('--total-scale-factor',scale)
      surface.style.setProperty('--user-unit',String(p.userUnit||1))
      const canvas=document.createElement('canvas')
      canvas.width=Math.floor(viewport.width*dpi)
      canvas.height=Math.floor(viewport.height*dpi)
      canvas.style.width='100%';canvas.style.height='100%'
      const context=canvas.getContext('2d',{alpha:false})
      surface.append(canvas)
      task=p.render({canvasContext:context,canvas,viewport,transform:[dpi,0,0,dpi,0,0],background:'white'})
      await task.promise
      if(ended)return
      wrapper.replaceChildren(surface)
      ready?.({surface,viewport,page})
      if(preview)return
      const overlay=document.createElement('div')
      overlay.className='textLayer'
      surface.append(overlay)
      layer=new lib.TextLayer({textContentSource:p.streamTextContent(),container:overlay,viewport})
      await layer.render()
      if(ended)return
      suppressMarginLineNumbers(surface,overlay)
      const annotations=await p.getAnnotations({intent:'display'})
      if(ended)return
      for(const a of annotations){
        if(a.subtype!=='Link'||!a.rect||!/^https:\/\//i.test(a.url||''))continue
        const [x0,y0,x1,y1]=viewport.convertToViewportRectangle(a.rect)
        const link=document.createElement('a')
        link.href=a.url;link.title=a.url;link.target='_blank';link.rel='noopener noreferrer'
        link.className='pdfLink'
        Object.assign(link.style,{left:Math.min(x0,x1)+'px',top:Math.min(y0,y1)+'px',width:Math.abs(x1-x0)+'px',height:Math.abs(y1-y0)+'px'})
        surface.append(link)
      }
    }catch(e){if(!ended&&e?.name!=='RenderingCancelledException')error?.(e)}
  })()
  return ()=>{ended=true;try{task?.cancel();layer?.cancel()}catch{}}
}
export function Cover({opened}){
  const state=usePdf(opened),canvas=useRef(null)
  useEffect(()=>{
    if(!state.doc||!canvas.current)return
    return printPage({...state,target:canvas.current,page:1,width:240,preview:true})
  },[state])
  return <div className="cover">{state.loading?<Busy>载入封面…</Busy>:state.error?<small>{state.error}</small>:<div ref={canvas}/>}</div>
}
function FindPdf({doc,jump,close}){
  const [q,edit]=useState(''),[results,show]=useState(null),[loading,load]=useState(false)
  const pages=useRef({}),active=useRef(0)
  useEffect(()=>()=>{active.current++},[])
  const search=async e=>{
    e.preventDefault()
    if(!q.trim())return
    const session=++active.current
    const word=q.trim().toLowerCase(),found=[]
    load(true);show(null)
    try{
      for(let i=1;i<=doc.numPages;i++){
        if(session!==active.current)return
        if(!pages.current[i]){
          const p=await doc.getPage(i),t=await p.getTextContent()
          pages.current[i]=t.items.map(v=>v.str||'').join(' ').replace(/\s+/g,' ')
        }
        const txt=pages.current[i],n=txt.toLowerCase().indexOf(word)
        if(n>=0)found.push({page:i,line:txt.slice(Math.max(0,n-22),n+word.length+45)})
        if(found.length>=80)break
      }
      if(session===active.current)show(found)
    }catch{if(session===active.current)show([])}
    finally{if(session===active.current)load(false)}
  }
  return <div className="findPdf">
    <form onSubmit={search}><input autoFocus value={q} placeholder="在正文中搜索…" onChange={e=>edit(e.target.value)} aria-label="检索 PDF"/><Btn title="搜索" icon={Search} busy={loading} onClick={search}/><Btn title="取消搜索" icon={X} onClick={close}/></form>
    {results&&<div className="foundRows scroll">{results.length===0?<p>没有找到匹配的文字。扫描页可能缺少文本层。</p>:results.map(hit=><button key={hit.page} onClick={()=>{jump(hit.page);close()}}><b>P.{hit.page}</b> …{hit.line}…</button>)}</div>}
  </div>
}
function paintMarks(target,marks,spot,scroll) {
  if(!target||!marks?.length||!scroll)return
  const {surface,viewport,page}=target
  const layer=document.createElement('div')
  layer.className='zoteroOverlay'
  layer.setAttribute('aria-hidden','true')
  let chosen
  for(const mark of marks){
    if(mark.page!==page)continue
    for(const rect of mark.rects){
      const [x0,y0,x1,y1]=viewport.convertToViewportRectangle(rect)
      const x=Math.min(x0,x1),y=Math.min(y0,y1)
      if(x>=viewport.width||y>=viewport.height||Math.max(x0,x1)<=0||Math.max(y0,y1)<=0)continue
      const area=document.createElement('span')
      area.className='zMark mark-'+mark.type
      area.style.setProperty('--ink',mark.color)
      Object.assign(area.style,{left:x+'px',top:y+'px',width:Math.abs(x1-x0)+'px',height:Math.abs(y1-y0)+'px'})
      if(spot?.key===mark.key){area.classList.add('active');chosen??=area}
      layer.append(area)
    }
  }
  surface.append(layer)
  if(chosen){
    const dst=chosen.getBoundingClientRect(),host=scroll.getBoundingClientRect()
    const top=scroll.scrollTop+dst.top-host.top-host.height*.3
    const left=scroll.scrollLeft+dst.left-host.left-Math.max(16,(host.width-dst.width)/2)
    scroll.scrollTo({top:Math.max(0,top),left:Math.max(0,left),behavior:'instant'})
  }
  return ()=>layer.remove()
}
export default function PdfView({opened,page,jump,onSelect,count,onCount,annotations,spot,onDocument}){
  const [filter,setFilter]=usePreference(useJournalState(),'pdfFilter','none','pdf-filter')
  const night=filter==='night'
  const {doc,lib,loading,error}=usePdf(opened)
  const [zoom,change]=useState(1),[num,edit]=useState(String(page)),[width,update]=useState(0)
  const [rendering,setBusy]=useState(true),[problem,problemSet]=useState(''),[find,show]=useState(false)
  const mount=useRef(null),outer=useRef(null)
  useEffect(()=>{onDocument?.(doc||null,error||'')},[doc,error,onDocument])
  const current=doc?clamp(page,1,doc.numPages):page
  const [realSize,setSize]=useState(null),[target,paint]=useState(null)
  useLayoutEffect(()=>{if(target?.page===current)return paintMarks(target,annotations,spot,outer.current)},[current,target,annotations,spot])
  useLayoutEffect(()=>{
    const el=outer.current
    if(!el)return
    const observer=new ResizeObserver(entries=>{const w=Math.floor(entries[0].contentRect.width);if(w>60)update(w)})
    observer.observe(el)
    return()=>observer.disconnect()
  },[])
  useEffect(()=>{if(doc){onCount(doc.numPages);if(page!==current)jump(current)}},[doc])
  useEffect(()=>{edit(String(current));if(outer.current)outer.current.scrollTop=0},[current])
  useEffect(()=>{
    if(!doc||!width||!mount.current)return
    const size=Math.floor(Math.min(1940,width*zoom))
    problemSet('');setBusy(true)
    const cancel=printPage({target:mount.current,doc,lib,page:current,width:size,ready:t=>{paint(t);setBusy(false);setSize(size)},error:()=>{setBusy(false);problemSet('页面渲染遇到问题，请翻页重试。')}})
    return cancel
  },[doc,width,current,zoom])
  function select(){
    const s=window.getSelection()
    if(!s?.isCollapsed&&mount.current?.contains(s?.anchorNode)){
      const cleaned=extractPdfSelectionText(s)
      if(cleaned)onSelect(cleaned)
    }
  }
  function typed(){const v=clamp(Math.floor(+num)||1,1,doc.numPages);edit(String(v));jump(v)}
  return <div className={night?'pdfView nightPdf':filter==='warm'?'pdfView warmPdf':'pdfView'} data-testid="pdf-view" data-filter={filter}>
    <div className="pdfToolbar">
      <Btn icon={ChevronLeft} title="上一页" disabled={current<=1} onClick={()=>jump(current-1)}/>
      <input value={num} aria-label="页码" inputMode="numeric" onFocus={e=>e.target.select()} onChange={e=>edit(e.target.value)} onBlur={()=>doc&&typed()} onKeyDown={e=>{if(e.key==='Enter')e.target.blur()}}/>
      <span>/ {doc?.numPages||'—'}</span>
      <Btn icon={ChevronRight} title="下一页" disabled={!doc||current>=doc.numPages} onClick={()=>jump(current+1)}/>
      <div className="vline"/>
      <Btn icon={Minus} title="缩小" disabled={zoom<=.51} onClick={()=>change(v=>Math.max(.5,v-.125))}/>
      <button className="zoomLabel" onClick={()=>change(1)} title="重置到适应宽度">{Math.round(zoom*100)}%</button>
      <Btn icon={Plus} title="放大" disabled={zoom>=2.5||realSize>=1940} onClick={()=>change(v=>Math.min(2.5,v+.125))}/>
      <Btn icon={Expand} title="适应宽度" onClick={()=>change(1)}/>
      <label className="paperTint" title="只改变纸面显示，核对图表颜色请切回原色">
        <span aria-hidden="true" className="paperSample"/>
        <select aria-label="PDF 纸面" data-testid="pdf-filter" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="none">原色</option><option value="warm">柔和暖纸</option><option value="night">暗夜反色</option>
        </select>
      </label>
      <Btn title={night?'恢复 PDF 原色':'夜间阅读（图表颜色也会改变）'} icon={night?Sun:Moon} aria-pressed={!!night} className={night?'mint':''} onClick={()=>setFilter(night?'none':'night')}/>
      <Btn title="查找正文" icon={Search} disabled={!doc} onClick={()=>show(v=>!v)}/>
      {find&&doc&&<FindPdf doc={doc} jump={jump} close={()=>show(false)}/>}
    </div>
    <div ref={outer} className="pdfScroll scroll" tabIndex={0} onKeyDown={e=>{if(e.key==='ArrowLeft'&&current>1)jump(current-1);if(e.key==='ArrowRight'&&current<doc?.numPages)jump(current+1)}}>
      {error||problem?<Empty title={error||problem}/>:null}
      <div className="pdfMount" ref={mount} onMouseUp={select} onKeyUp={select} onTouchEnd={select} style={{opacity:rendering?0.45:1}}/>
      {(loading||!error&&rendering)&&<div className="pdfLoad"><LoaderCircle size={22} className="spin"/></div>}
    </div>
  </div>
}
