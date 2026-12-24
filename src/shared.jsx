import {useNavigation,useJournalState} from './contexts'
import {useEffect,useRef,useState} from 'react'
import {AlertCircle,Check,Copy,LoaderCircle,X} from 'lucide-react'

export const token=document.querySelector('meta[name=edgelab]').content
export const cx=(...classes)=>classes.filter(Boolean).join(' ')
export const two=n=>String(n).padStart(2,'0')
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export const range=n=>Array.from({length:n},(_,i)=>i)
export const fmt=(n,d=5)=>n==null?'NaN':Number.isFinite(n)?Number(n.toFixed(d)).toString():String(n)
export const display=v=>Array.isArray(v)?'['+v.map(x=>fmt(x)).join(', ')+']':fmt(v)
export const callText=(l,t)=>l.name+'('+t.args.map(display).join(', ')+')'
export const dateLabel=t=>new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(t)
export const whenDue=t=>!t?'未开始':t<=Date.now()?'现在复习':Math.ceil((t-Date.now())/86400000)+' 天后'
export async function api(path,data={},signal,keepalive=false){
  let r
  try{
    r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-EdgeLab':token},body:JSON.stringify(data),signal,keepalive})
  }catch(e){
    if(e.name==='AbortError')throw e
    throw Error('本地服务未连接。重新打开 EdgeLab 后刷新此页。')
  }
  const d=await r.json()
  if(!r.ok)throw Error(d.error||'操作未完成。')
  return d
}
export function useLatest(value){const r=useRef(value);r.current=value;return r}
export function useTimer(handler,delay){
  const saved=useLatest(handler)
  useEffect(()=>{if(delay==null)return;const id=setInterval(()=>saved.current(),delay);return()=>clearInterval(id)},[delay])
}
export function useStored(key,initial){
  const [v,set]=useState(()=>{try{return JSON.parse(localStorage.getItem('edge:'+key))??initial}catch{return initial}})
  useEffect(()=>{try{localStorage.setItem('edge:'+key,JSON.stringify(v))}catch{}},[key,v])
  return [v,set]
}
export function Btn({children,icon:I,size=16,className='',look='',busy=false,disabled=false,title,...props}){
  return <button type="button" className={cx('btn',look,className,!children&&'square')} aria-label={!children?title:undefined} title={title} disabled={disabled||busy} {...props}>{busy?<LoaderCircle size={size} className="spin"/>:I?<I size={size}/>:null}{children}</button>
}
export function Busy({children='正在加载…'}){return <div className="busy"><LoaderCircle className="spin" size={17}/>{children}</div>}
export function Mark({size=26}){
  return <svg className="brandMark" width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <rect x="2" y="2" width="44" height="44" rx="11" fill="var(--surface-elevated)" stroke="var(--accent-line)" strokeWidth="2"/>
    <path d="M12.5 15.5C12.5 13.84 13.84 12.5 15.5 12.5H34.5L31.2 17.8H18.2V21.5H29L26 26.5H18.2V30.2H34.5V35.5H15.5C13.84 35.5 12.5 34.16 12.5 32.5V15.5Z" fill="var(--accent)"/>
    <circle cx="34.2" cy="24" r="3.3" fill="var(--text-primary)"/>
  </svg>
}
export function Vs({size=17}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"><path d="M17.3 1.2L6.7 10.3 2.3 6.9.5 8.3v7.4l1.8 1.4 4.4-3.4 10.6 9.1 5.5-2.5V3.7Z" fill="#349ee9"/><path d="M17.2 1.3L22.8 3.7v16.6L17.2 22.8Z" fill="#68bbf5"/><path d="M.5 8.4l5 3.6-5 3.6zm9.8 3.6 6.9-5.2v10.4Z" fill="#111820"/></svg>}
export function CppIcon({size=18}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5" fill="var(--accent-soft)" stroke="var(--accent-line)" strokeWidth="1.5"/>
    <path d="M11.6 8.9a3.8 3.8 0 1 0 0 6.2" stroke="var(--accent)" strokeWidth="2.1" strokeLinecap="round"/>
    <path d="M13.8 12h3.4M15.5 10.3v3.4M18.4 12h2.2M19.5 10.9v2.2" stroke="var(--text-primary)" strokeWidth="1.45" strokeLinecap="round"/>
  </svg>
}
export function Label({children,icon:I,color='mint'}){return <span className={'label '+color}>{I&&<I size={13}/>}{children}</span>}
export function Modal({title,icon:I,onClose,children,wide=false,width,foot,lock=false}){
  const ref=useRef(null)
  const close=useLatest(onClose)
  useEffect(()=>{
    const prev=document.activeElement
    ref.current?.focus()
    function keys(e){
      if(e.key==='Escape'&&!lock){e.stopPropagation();close.current?.()}
      if(e.key==='Tab'){
        const all=[...ref.current.querySelectorAll('button:not(:disabled),a[href],input,textarea,select,[tabindex="0"]')].filter(el=>el.offsetParent)
        if(!all.length)return
        if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1).focus()}
        else if(!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0].focus()}
      }
    }
    window.addEventListener('keydown',keys)
    return ()=>{window.removeEventListener('keydown',keys);prev?.focus?.({preventScroll:true})}
  },[lock])
  return <div className="shade" onMouseDown={e=>{if(e.target===e.currentTarget&&!lock)onClose?.()}}>
    <section ref={ref} data-testid="dialog" className={cx('modal',wide&&'wide')} style={width?{width}:undefined} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}>
      <header>{I&&<I size={19} className="mint"/>}<h2>{title}</h2>{!lock&&<Btn title="关闭" icon={X} onClick={onClose}/>}</header>
      <div data-testid="dialog-body" className="modalBody scroll">{children}</div>{foot&&<footer>{foot}</footer>}
    </section>
  </div>
}
export function saveDownload(name,body,mime='text/plain'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export function CopyButton({text,label='复制',...props}){
  const {tell}=useNavigation()
  const [done,set]=useState(false)
  return <Btn {...props} icon={done?Check:Copy} title={label||'复制'} onClick={async()=>{
    try{await navigator.clipboard.writeText(text);set(true);setTimeout(()=>set(false),1400)}
    catch{tell('请选中文字后按 Ctrl+C 复制。','warn')}
  }}>{label&&(done?'已复制':label)}</Btn>
}
export function Note({id,meta,label='我的笔记',placeholder='记下你的理解、还没解决的问题…',rows=6,className='',extra}) {
  const {notes,saveNote}=useJournalState()
  return <div className={cx('noteBox',className)}><textarea aria-label={label} placeholder={placeholder} rows={rows} maxLength={23000} value={notes[id]||''} onChange={e=>saveNote(id,e.target.value,meta)}/><div className="noteMeta">{extra||'笔记仅保存在这台电脑上'}<span>{(notes[id]||'').length} 字</span></div></div>
}
export function Empty({icon:I=AlertCircle,title,children,action}){return <div className="empty"><I size={27}/><h3>{title}</h3>{children&&<p>{children}</p>}{action}</div>}
export function Drag({vert=false,onMove,reset,title='拖动调整大小，双击恢复'}){
  return <div role="separator" aria-orientation={vert?'horizontal':'vertical'} tabIndex={0} title={title} className={cx('drag',vert&&'vert')} onDoubleClick={reset}
    onPointerDown={e=>{
      e.preventDefault()
      const el=e.currentTarget
      el.setPointerCapture(e.pointerId)
      document.body.classList.add(vert?'dragY':'dragX')
    }}
    onLostPointerCapture={()=>document.body.classList.remove('dragX','dragY')}
    onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))onMove(vert?e.clientY:e.clientX)}}
    onKeyDown={e=>{
      if(e.key==='Home'){e.preventDefault();reset?.();return}
      const keys=vert?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']
      if(!keys.includes(e.key))return
      e.preventDefault()
      const r=e.currentTarget.getBoundingClientRect()
      onMove((vert?r.top:r.left)+(e.key===keys[0]?-25:25))
    }}/>
}
export function Toggle({value,onChange,label}){return <button role="switch" aria-checked={!!value} aria-label={label} className={cx('toggle',value&&'on')} onClick={()=>onChange(!value)}><i/></button>}
export function Switcher({items,value,onChange,className=''}){return <div className={cx('switcher',className)}>{items.map(([id,label])=><button key={id} className={cx(value===id&&'active')} onClick={()=>onChange(id)}>{label}</button>)}</div>}
const plainWords=/^(?:[munμ]?s|[KMGT]i?B|B|W|Hz|[kMG]Hz|MHz|ms|us|GPU|CPU|RAM|FP(?:16|32|64)|INT8|P(?:50|9[059])|GRU|BiGRU|WASI|CUDA|UB|SIMD|API|C\+\+\d*|NPU|ARM|[A-Z]\d{2,}|Jetson|Clang|TensorRT|PyTorch|Python|Block|Warp|Thread|[A-Z]{2,}\d*|B\d+)$/
export function Inline({children}){
  // Explicit backticks are authoritative. Legacy lessons still highlight names.
  return String(children??'').split(/(\x60[^\x60\n]+\x60|C\+\+\d*|[a-zA-Z_]\w*(?:(?:\.|::|->)[a-zA-Z_]\w*)*(?:\(\))?)/g).map((s,i)=>{
    if(i%2===0||plainWords.test(s))return s
    return <code className="inline-code" key={i}>{s.startsWith('\x60')?s.slice(1,-1):s}</code>
  })
}
export function recommend(lessons,progress) {
  const now=Date.now()
  const ids=[...lessons]
  const due=ids.filter(l=>progress[l.id]?.cleared&&progress[l.id]?.next<=now).sort((a,b)=>progress[a.id].next-progress[b.id].next)
  const undone=ids.filter(l=>!progress[l.id]?.cleared&&progress[l.id]?.attempts).sort((a,b)=>progress[b.id].at-progress[a.id].at)
  const weak=ids.filter(l=>progress[l.id]?.cleared&&!progress[l.id].lastIndependent)
  const fresh=ids.filter(l=>!progress[l.id]?.cleared)
  const done=ids.length-fresh.length
  const active=ids.find(l=>progress[l.id]?.review&&!progress[l.id]?.roundDone)
  const next=active||undone[0]||due[0]||fresh[0]||weak[0]||[...ids].sort((a,b)=>progress[a.id].next-progress[b.id].next)[0]
  const reason=active?'继续上次的默写练习':undone.length?'先修复上次失败的用例':due.length?'间隔复习已到期':done===0?'从一道能在真卡验证的题开始':fresh.length?'按学习路线进入下一题':weak.length?'试一次不看提示的默写':'换一组输入巩固记忆'
  return {done,due,weak,fresh,next,reason,undone}
}
