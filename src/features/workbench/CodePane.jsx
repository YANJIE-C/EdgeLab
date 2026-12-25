import {usePracticeState,useCatalog,useJournalState,useNavigation} from '../../contexts'
import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowDownToLine,BookA,ChevronDown,Cpu,Ellipsis,FileCode,History,Maximize2,Minimize2,Play,Plus,RotateCcw,Save,Sparkles,WrapText,X,Zap} from 'lucide-react'
import {Btn,CppIcon,cx,Drag,clamp,saveDownload,Vs} from '../../shared'
import Editor from '../../Editor'
import {projectReport} from '../../report'
import Output from './Output'
import {fuzzyLookupSyntax,useCustomSyntax} from '../../syntaxCatalog'

const EMPTY_MARKERS=[]

export default function CodePane({onJump}){
  const {work}=usePracticeState()
  const {lesson:l,stats}=useCatalog()
  const {settings,changeSettings}=useJournalState()
  const {openModal,goFile,showAssist}=useNavigation()
  const d=work.doc,free=l.id==='playground',p=stats.progress[l.id]||{}
  const [pos,setPos]=useState(null),host=useRef(null),[menu,setMenu]=useState(false),[dismissSel,setDismissSel]=useState(false),[hitIdx,setHitIdx]=useState(0)
  const {items:customSyntax}=useCustomSyntax()
  const controls=useRef(null)
  useEffect(()=>{setDismissSel(false);setHitIdx(0)},[work.selection])
  const syntaxRes=useMemo(()=>work.selection?.trim()?fuzzyLookupSyntax(work.selection,{langHint:'cpp',customEntries:customSyntax,limit:3}):{best:null,hits:[]},[work.selection,customSyntax])
  const instantHit=syntaxRes.best?(syntaxRes.hits[hitIdx]||syntaxRes.best):null
  useEffect(()=>{const hide=e=>{if(!controls.current?.contains(e.target))setMenu(false)};document.addEventListener('pointerdown',hide);return()=>document.removeEventListener('pointerdown',hide)},[])
  useEffect(()=>{
    if(!menu)return
    const escape=e=>{if(e.key==='Escape'){e.preventDefault();setMenu(false);controls.current?.querySelector('button')?.focus()}}
    window.addEventListener('keydown',escape,true)
    return ()=>window.removeEventListener('keydown',escape,true)
  },[menu])
  const hit=!!d.result&&!d.old&&d.result.status==='pass'
  const expand=work.expanded
  return <section className="codePane" data-testid="code-pane" ref={host} style={{'--bottom':(settings.bottom||43)+'%'}}>
    <div className="editorHead" data-testid="editor-header">
      <div className="fileTab"><CppIcon size={18}/><span title={l.file}>{l.file}</span>{d.dirty&&<i/>}</div>
      <span data-testid="cursor" className="cursorInfo" title="Clang · C++17 · UTF-8 · 空格 4">C++17{pos&&<span> · L{pos.lineNumber} C{pos.column}</span>}</span>
      <div className="push"/>
      <div className="headActions">
        <Btn icon={Vs} busy={work.opening} size={16} title="用桌面 VS Code 打开同一份代码" onClick={()=>work.vs()}>VS Code</Btn>
        <Btn icon={WrapText} size={16} title="切换自动换行" className={settings.wrap===false?'':'wrapOn'} onClick={()=>changeSettings({wrap:settings.wrap===false})}/>
        <Btn icon={expand?Minimize2:Maximize2} size={16} title={expand?'退出专注模式':'专注写代码'} onClick={()=>work.setExpanded(!expand)}/>
        <div className="menuAt" ref={controls}><Btn icon={Ellipsis} size={18} title="更多代码操作" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}/>
          {menu&&<div className="popupMenu" onClick={()=>setMenu(false)}>
            <button onClick={()=>work.flush(true)}><Save size={15}/>保存文件<kbd>Ctrl S</kbd></button>
            <button onClick={()=>openModal('history')}><History size={15}/>查看历史版本</button>
            <button onClick={()=>goFile({name:l.file,code:d.code,from:l.title})}><FileCode size={15}/>另存到代码库</button>
            <button onClick={()=>saveDownload(l.file,d.code)}><ArrowDownToLine size={15}/>下载 .cpp</button>
            {!free&&<button onClick={()=>saveDownload(l.id+'-复盘.md',projectReport(l,d,p),'text/markdown')}><ArrowDownToLine size={15}/>导出工程复盘</button>}
            <button onClick={()=>openModal('reset')}><RotateCcw size={15}/>重置为起始代码</button>
          </div>}
        </div>
      </div>
    </div>
    <div className="editZone">
      <Editor handle={work.editor} value={d.code} filename={(d.review?'review/':'')+l.file} font={settings.font||(window.innerWidth<1360?15:16)} wrap={settings.wrap!==false} onChange={work.edit} onCursor={setPos} onSelection={work.setSelection} markers={!d.old&&d.result?.markers?.length?d.result.markers:EMPTY_MARKERS} run={work.run} save={()=>work.flush(true)}/>
      {work.selection?.trim()&&!dismissSel&&(instantHit?<div className="codeInstantCard" data-testid="code-selection-instant">
        <div className="row codeInstantHead">
          <span className="syntaxLangTag"><Zap size={11}/>秒查 · {instantHit.langLabel}</span>
          <b>{instantHit.symbol}</b>
          {syntaxRes.hits.length>1&&<div className="srcInstantAlts">{syntaxRes.hits.slice(0,3).map((h,hi)=><button key={h.id} type="button" className={cx(hi===hitIdx&&'active')} onClick={()=>setHitIdx(hi)}>{h.symbol.slice(0,18)}</button>)}</div>}
          <span className="push"/>
          <button type="button" onClick={()=>showAssist('syntax',work.selection)}>完整语法表</button>
          <button type="button" onClick={()=>showAssist()}>问导师</button>
          <button type="button" className="srcQuickClose" aria-label="关闭速查" onClick={()=>setDismissSel(true)}><X size={12}/></button>
        </div>
        <code>{instantHit.signature}</code>
        <p>{instantHit.meaning}</p>
        {instantHit.pitfall&&<small className="srcInstantPit">避坑：{instantHit.pitfall}</small>}
      </div>:<div className="codeInstantCard compact" data-testid="code-selection-unmatched">
        <div className="row codeInstantHead">
          <small>未命中语法表（已选 {work.selection.trim().length} 字）</small>
          <span className="push"/>
          <button type="button" onClick={()=>showAssist('syntax',work.selection)}><Plus size={11}/>收录进语法表</button>
          <button type="button" onClick={()=>showAssist()}>问导师</button>
          <button type="button" className="srcQuickClose" aria-label="关闭提示" onClick={()=>setDismissSel(true)}><X size={12}/></button>
        </div>
      </div>)}
    </div>
    <div className="actionBar" data-testid="editor-actions">
      <Btn look="primary" data-testid="run-code" className="run" icon={Play} size={16} busy={work.running} disabled={work.pending} onClick={work.run} title="在本地运行 Ctrl+Enter">{work.running?'运行中':free?'运行程序':'运行测试'}<kbd>Ctrl ↵</kbd></Btn>
      <div className="push"/>
      <Btn data-testid="syntax-open" className="syntaxOpen" icon={BookA} size={15} onClick={()=>showAssist('syntax',work.selection)} title="C++ 语法速查"><span>{work.selection?'查选中代码':'语法速查'}</span></Btn>
      {l.gpu?<Btn className={cx('gpuBtn',hit&&'ready')} icon={Cpu} title="选择实验室 GPU，先在本地通过测试" onClick={()=>openModal('gpu')}>GPU 验证<ChevronDown size={13}/></Btn>:null}
      <Btn className="askNow" icon={Sparkles} size={14} title="打开导师对话" onClick={()=>showAssist()}><span>问导师</span></Btn>
    </div>
    <Drag vert onMove={y=>{const r=host.current.getBoundingClientRect();changeSettings({bottom:clamp(Math.round((r.bottom-y)/r.height*100),23,61)})}} reset={()=>changeSettings({bottom:43})}/>
    <Output onJump={onJump}/>
  </section>
}
