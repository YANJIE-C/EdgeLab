import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Eye,EyeOff,Languages,NotebookPen,RefreshCw,Search,X} from 'lucide-react'
import {api,Btn,Busy,CopyButton,cx,Empty} from './shared'
import {Flash,zoteroPdf,ZotIcon} from './LibraryDialogs'

const types={highlight:'高亮',underline:'下划线',note:'便签',text:'文本',image:'区域',ink:'手写',other:'批注'}
const quote=s=>'> '+s.replaceAll('\n','\n> ')
export function annotationQuote(item,pdf){
  const link=zoteroPdf(pdf,item.page||1)+'&annotation='+item.key
  return [item.text&&quote(item.text),item.comment&&'批注　'+item.comment,'[Zotero · '+types[item.type]+' · PDF 第 '+item.page+' 页]('+link+')'].filter(Boolean).join('\n\n')
}
export function useAnnotations(pdf,active){
  const [data,set]=useState(null),[busy,wait]=useState(false),[fail,error]=useState('')
  const [visible,display]=useState(true),[spot,select]=useState(null)
  const request=useRef(0)
  async function read(){
    const id=++request.current
    wait(true);error('')
    try{
      const response=await api('paper-annotations',{key:pdf.key})
      if(request.current===id){set(response.annotations);select(null)}
    }catch(e){if(request.current===id)error(e.message)}
    finally{if(request.current===id)wait(false)}
  }
  useEffect(()=>{
    if(active&&!data&&!busy)read()
  },[active])
  const reset=()=>select(null)
  const locate=item=>{display(true);select({key:item.key,page:item.page})}
  return {data,read,busy,fail,visible,display,spot,locate,reset}
}

export function AnnotationPanel({active,desk,pdf,page,count,onLocate,onNote,onTranslate}){
  const {data,busy,read,fail,visible,display,spot}=desk
  const [query,filter]=useState(''),[here,setHere]=useState(false),[color,colorFilter]=useState('')
  const search=query.trim().toLowerCase()
  const rows=(data||[]).filter(a=>(!here||page===a.page)&&(!color||color===a.color)&&
    (!search||[a.text,a.comment,...a.tags,types[a.type],a.label].join(' ').toLowerCase().includes(search)))
  const colors=[...new Set((data||[]).map(a=>a.color))]
  return <div hidden={!active} className="zAnnotations">
    <header>
      <div className="row"><ZotIcon size={17}/><b>附件批注</b>{data&&<small>{rows.length} / {data.length}</small>}<span className="push"/>
        <Btn title={visible?'隐藏页面标记':'显示页面标记'} icon={visible?Eye:EyeOff} onClick={()=>display(!visible)}/>
        <Btn title="刷新批注" busy={busy} icon={RefreshCw} onClick={read}/>
      </div>
      <div className="markFind"><Search size={15}/><input aria-label="搜索批注" value={query} placeholder="搜索原文、批注或标签" onChange={e=>filter(e.target.value)}/>
        {query&&<Btn icon={X} title="清空批注搜索" onClick={()=>filter('')}/>}</div>
      <div className="row markFilters">
        <button className={cx('filterPage',here&&'mint')} aria-pressed={here} onClick={()=>setHere(!here)}>仅本页</button>
        {colors.map(c=><button key={c} className="dotFilter" title={'筛选颜色 '+c} aria-pressed={color===c} style={{'--ink':c}} onClick={()=>colorFilter(color===c?'':c)}/>)}
        {(color||here||query)&&<button onClick={()=>{colorFilter('');filter('');setHere(false)}}>重置</button>}
      </div>
    </header>
    <div className="markCards scroll">
      {fail&&<Flash warning>{fail}</Flash>}
      {busy&&!data?<Busy>正在从 Zotero 读取此附件的批注…</Busy>:!rows.length&&!fail?<Empty title={data?.length?'没有匹配的批注':'此附件暂无 Zotero 批注'}>{data?.length?'试试清除筛选条件。':'在 Zotero 阅读器中高亮或写下批注，回到这里点刷新。'}</Empty>:null}
      {rows.map(a=>{
        const valid=a.page&&count&&a.page<=count
        return <article key={a.key} className={cx('annotationCard',spot?.key===a.key&&'selected')} style={{'--ink':a.color}}>
          <div className="row markTitle"><b>{types[a.type]}</b>
            <button disabled={!valid} title={'定位批注 '+a.key} onClick={()=>onLocate(a)}>{a.page?'PDF 第 '+a.page+' 页':'页码未知'}{a.label&&a.label!==String(a.page)?' · '+a.label:''}</button>
            <span className="push"/><a title="在 Zotero 定位批注" className="btn square" href={zoteroPdf(pdf,a.page||1)+'&annotation='+a.key}><ArrowUpRight size={15}/></a></div>
          {a.text&&<button className="annotationQuote" disabled={!valid} onClick={()=>onLocate(a)}>{a.text}</button>}
          {a.comment&&<p>{a.comment}</p>}
          {!a.comment&&!a.text&&<p>在 Zotero 中查看图像或笔迹。</p>}
          {!!a.tags.length&&<div className="tagStrip">{a.tags.map(t=><button key={t} onClick={()=>filter(t)}>{t}</button>)}</div>}
          <footer className="row">
            {a.text&&<Btn icon={Languages} size={14} onClick={()=>onTranslate(a)} disabled={!valid}>送到翻译框</Btn>}
            {(a.text||a.comment)&&<Btn icon={NotebookPen} size={14} disabled={!valid} onClick={()=>onNote(a)}>加入笔记</Btn>}
            <span className="push"/>{(a.text||a.comment)&&<CopyButton text={[a.text,a.comment].filter(Boolean).join('\n')}/>}
          </footer>
        </article>
      })}
      <div className="annotationFoot">只读当前附件。分类、批注和原文都留在 Zotero。送到翻译框后仍需手动翻译。</div>
    </div>
  </div>
}
