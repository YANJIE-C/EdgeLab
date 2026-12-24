import {useCatalog,useNavigation,usePracticeState,useJournalState} from './contexts'
import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowDownToLine,ArrowUpRight,BookOpen,ChevronDown,ChevronRight,CircleAlert,CloudOff,Code2,Copy,Ellipsis,FileCode2,FilePlus2,FileText,Folder,FolderOpen,FolderPlus,History,PanelLeft,PenLine,Play,Plus,Puzzle,RefreshCw,Save,Search,Sparkles,SquareTerminal,Trash2,Upload,WrapText,X} from 'lucide-react'
import {api,Btn,Busy,CppIcon,cx,Drag,saveDownload,useStored,Vs} from './shared'
import Editor from './Editor'
import CodeDialogs from './CodeDialogs'
import {useFiles,inside,isCpp,language,nameOf,parentOf} from './useFiles'

const demoCode='#include <algorithm>\n#include <iomanip>\n#include <iostream>\n#include <vector>\n\n// Sample data only. Replace these numbers with your own timings.\nint main() {\n    std::vector<double> ms = {1.52, 1.08, 1.13, 1.28, 1.15};\n    std::sort(ms.begin(), ms.end());\n    const size_t middle = ms.size() / 2;\n    const double p50 = ms.size() % 2 ? ms[middle]\n        : (ms[middle - 1] + ms[middle]) / 2.0;\n    std::cout << std::fixed << std::setprecision(2);\n    std::cout << "P50 = " << p50 << " ms\\n";\n    return 0;\n}\n'
const labelFor=path=>({cpp:/\.cuh?$/i.test(path)?'CUDA C++':'C++',javascript:/\.json$/i.test(path)?'JSON':'JavaScript',typescript:'TypeScript',markdown:'Markdown',python:'Python',go:'Go',java:'Java',rust:'Rust',yaml:'YAML',plaintext:'文本'})[language(path)]
const allowed=/\.(?:cpp|c|cc|cxx|h|hh|hpp|cu|cuh|py|js|ts|rs|go|java|json|md|txt|yaml|yml|cmake)$/i
// Keep separate conversations for different files without sending a file path as a topic.
function fileScope(path){
  const bytes=new TextEncoder().encode(path)
  let a=0,b=1
  for(const v of bytes){a=(Math.imul(a,31)+v)>>>0;b=(Math.imul(b,131)+v)>>>0}
  return 'file-'+a.toString(36)+'-'+b.toString(36)
}
function FileIcon({path}){
  if(/\.cuh?$/i.test(path))return <Code2 size={16} className="cudaFile"/>
  if(language(path)==='cpp')return <CppIcon size={16}/>
  if(/\.(?:md|txt)$/i.test(path))return <FileText size={16} className="textFile"/>
  return <FileCode2 size={16} className={/\.py$/i.test(path)?'pyFile':'codeFile'}/>
}
function FileTree({desk,importFile,copyCourse}) {
  const {data}=useCatalog()
  const {goLesson}=useNavigation()
  const {active,folder,point,collapsed,fold,menu,action,db,query,matches,search,side,refresh,show,create,open}=desk
  const [dragging,drag]=useState(null),[target,hover]=useState(null),[lessons,see]=useState(false)
  const [expanded,expand]=useState(true)
  const pick=entry=>{
    if(!entry.folder)return open(entry.path,entry.line)
    point(entry.path)
    fold(prev=>prev.includes(entry.path)?prev.filter(f=>f!==entry.path):[...prev,entry.path])
    menu('')
  }
  const accept=path=>({
    onDragOver:e=>{if(dragging?.path&&!inside(path,dragging.path)){e.preventDefault();hover(path)}},
    onDragLeave:e=>{if(!e.currentTarget.contains(e.relatedTarget))hover(null)},
    onDrop:e=>{
      if(!dragging)return
      e.preventDefault();hover(null);drag(null)
      if(parentOf(dragging.path)!==path&&!inside(path,dragging.path))show({op:'move',parent:path,entry:dragging})
    }
  })
  const order=(a,b)=>Number(b.folder)-Number(a.folder)||a.name.localeCompare(b.name,'zh-CN',{numeric:true})
  const branch=(dir,depth=0)=>{
    const entries=(query?matches:db.rows.filter(r=>parentOf(r.path)===dir)).sort(order)
    return entries.map(e=>{
      const openFolder=e.folder&&!collapsed.includes(e.path),F=openFolder?FolderOpen:Folder
      const selected=e.path===(e.folder?folder:active?.path)
      return <div key={e.path} className="codeBranch">
        <div className={cx('codeNode',selected&&'selected',target===e.path&&'dropOver')} style={{'--depth':Math.min(depth,7)}}
          draggable onDragStart={ev=>{ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('application/x-edgelab-file','file');drag(e)}}
          onDragEnd={()=>{drag(null);hover(null)}} {...(e.folder?accept(e.path):{})}
          onContextMenu={ev=>{ev.preventDefault();menu(e.path)}}>
          <button className="nodeKey" title={e.path} onClick={()=>pick(e)}>
            <span className="twisty">{e.folder&&(openFolder?<ChevronDown/>:<ChevronRight/>)}</span>
            {e.folder?<F className="folderIcon" size={16}/>:<FileIcon path={e.path}/>}
            <span>{e.name}{query&&<small>{e.line?'L'+e.line+' · '+e.snippet:e.path}</small>}</span>
            {active?.path===e.path&&active.dirty&&<i/>}
          </button>
          <Btn icon={Ellipsis} size={15} className="nodeMore" title={'管理 '+e.name} onClick={()=>menu(action===e.path?'':e.path)}/>
        </div>
        {action===e.path&&<div className="branchActions">
          {e.folder&&<><button onClick={()=>create(false,e.path)}><FilePlus2 size={14}/>新建文件</button><button onClick={()=>create(true,e.path)}><FolderPlus size={14}/>新建子文件夹</button></>}
          <button onClick={()=>show({op:'move',entry:e})}><PenLine size={14}/>重命名或移动</button>
          <button className="dangerText" onClick={()=>show({op:'trash',entry:e})}><Trash2 size={14}/>移入回收站</button>
        </div>}
        {!query&&openFolder&&branch(e.path,depth+1)}
      </div>
    })
  }
  return <aside className="fileRail">
    <header className="row"><h2>代码库</h2><div className="push"/>
      <Btn icon={FilePlus2} title="新建文件" onClick={()=>create(false)}/>
      <Btn icon={FolderPlus} title="新建文件夹" onClick={()=>create(true)}/>
      <Btn icon={Upload} title="导入代码文件" onClick={importFile}/>
      <Btn icon={RefreshCw} title="刷新文件树" onClick={()=>refresh()}/>
      <Btn icon={X} title="关闭文件树" className="drawerClose" onClick={()=>side(false)}/>
    </header>
    <div className="fileSearch searchBox"><Search size={15}/><input aria-label="搜索代码库" placeholder="搜索文件名和代码" value={query} onChange={e=>search(e.target.value)}/>
      {query&&<Btn icon={X} size={14} title="清空文件搜索" onClick={()=>search('')}/>}</div>
    <div className="fileTree scroll">
      <div className={cx('codeRoot',target===''&&'dropOver')} {...accept('')}>
        <button onClick={()=>expand(!expanded)} aria-label={expanded?'收起我的代码':'展开我的代码'}>{expanded?<ChevronDown size={14}/>:<ChevronRight size={14}/>}</button>
        <button onClick={()=>{search('');point('');expand(true);menu('')}} className={!folder?'mint':''}>我的代码<small>{db.rows.filter(e=>!e.folder).length}</small></button>
      </div>
      {(expanded||query)&&branch('')}
      {query&&!matches.length&&<p className="railHint">没有匹配项</p>}
      {!query&&!db.rows.length&&<p className="railHint">从这里建立项目文件夹，或把现有练习另存进来。</p>}
      {!!(db.skipped||db.cut)&&<p className="railHint">已略过特殊文件或超出读取范围的内容。</p>}
      {data.lessons?.length>0&&<div className="linkedPractice">
        <button className="row" onClick={()=>see(!lessons)}>{lessons?<ChevronDown size={14}/>:<ChevronRight size={14}/>}课程练习<small>{data.lessons.length}</small></button>
        {lessons&&<><p className="railHint">点击题目回到实训台，点击右侧按钮保存独立副本。</p>
          {[...data.lessons,data.free].map(l=><div key={l.id} className="row"><button title={l.title} onClick={()=>goLesson(l.id)}><CppIcon size={15}/>{l.title}</button>
            <Btn title={'另存 '+l.title} icon={Copy} size={14} onClick={()=>copyCourse(l)}/></div>)}</>}
      </div>}
    </div>
    <footer className="fileRailBottom">
      <Btn icon={Trash2} onClick={()=>show({op:'bin'})}>回收站 <small>{db.trash.length}</small></Btn>
      <div className="push"/><Btn title="在根目录新建" icon={Plus} size={16} onClick={()=>create(false,'')}/>
    </footer>
  </aside>
}
function StartFiles({desk,importFile,copyCourse}){
  const {lesson}=useCatalog()
  const {work}=usePracticeState()
  const {db,folder,create,open}=desk
  const recent=db.rows.filter(r=>!r.folder).sort((a,b)=>b.modified-a.modified).slice(0,5)
  return <div className="fileStart scroll">
    <div className="fileIntro">
      <div className="codeGlyph"><FileCode2 size={30}/></div>
      <h1>我的代码</h1><p>{folder?'当前文件夹　'+folder:'在这里写独立程序、整理项目，或保存练习副本。'}</p>
      <div className="fileQuick">
        <button onClick={()=>create(false)}><FilePlus2/>新建代码文件<ArrowUpRight/></button>
        <button onClick={()=>create(true)}><FolderPlus/>新建项目文件夹<ArrowUpRight/></button>
        <button onClick={importFile}><Upload/>导入本机代码<ArrowUpRight/></button>
        {work?.doc&&lesson&&<button onClick={()=>copyCourse(lesson)}><BookOpen/>复制当前练习<ArrowUpRight/></button>}
      </div>
      <div className="fileStartLower">
        <section><h3>最近修改</h3>{recent.length?recent.map(r=><button key={r.path} onClick={()=>open(r.path)}><FileIcon path={r.path}/><span>{r.name}<small>{parentOf(r.path)||'我的代码'}</small></span></button>):<p>保存后，最近修改的文件会出现在这里。</p>}</section>
        <section className="tryCpp"><div className="row"><CppIcon size={18}/>C++17 · 试跑</div>
          <h3>计算推理延迟的 P50</h3>
          <p>用五次示例耗时计算中位数。改动输入，观察排序和统计结果。</p>
          <pre><span>ms</span> = {'{'}1.52, 1.08, 1.13, 1.28, 1.15{'}'}</pre>
          <Btn icon={Play} look="soft" onClick={()=>create(false,folder,{name:'latency.cpp',code:demoCode})}>创建示例</Btn>
        </section>
      </div>
    </div>
  </div>
}

function Terminal({desk}){
  const {result:r,stdin,setInput,setBottom,bottom,running,active:d}=desk
  const ready=isCpp(d.path),ok=r?.status==='ok'
  const goTo=marker=>{
    const e=desk.handle.current
    e?.setPosition({lineNumber:marker.line,column:marker.column});e?.revealLineInCenter(marker.line);e?.focus()
  }
  return <section className="codeConsole">
    <header className="row">
      {[['output','输出'],['input','标准输入'],['errors','诊断'+(r?.markers?.length?' '+r.markers.length:'')]].map(([id,t])=>
        <button key={id} className={cx('consoleTab',bottom===id&&'on')} onClick={()=>setBottom(id)}>{t}</button>)}
      <span className="push"/>{r&&<small className={ok?'mint':'dangerText'}>{ok?'运行成功':'请检查代码'}</small>}
      <Btn title="收起输出面板" size={15} icon={ChevronDown} onClick={()=>setBottom('')}/>
    </header>
    <div className="consoleContent scroll">
      {bottom==='input'?<textarea className="mono" aria-label="代码库标准输入" maxLength={12000} value={stdin} placeholder="输入测试数据后按 Ctrl + Enter 运行" onChange={e=>setInput(e.target.value)}/>:
        running?<Busy>正在本机编译运行，首次加载可能稍慢…</Busy>:
        !ready?<div className="consoleHelp"><CloudOff size={17}/>这类文件可编辑、保存和用 VS Code 打开。内置运行支持含 main 的单文件 C++17，不执行系统命令。</div>:
        bottom==='errors'?<>
          {r?.markers?.map((m,i)=><button key={i} className="codeMarker" onClick={()=>goTo(m)}><CircleAlert size={15}/><b>第 {m.line} 行</b><span>{m.message}</span></button>)}
          {!r?.markers?.length&&<p>{r?'没有可定位的编译诊断。':'运行代码后，这里会显示编译诊断。'}</p>}
          {r?.raw&&<pre>{r.raw}</pre>}
        </>:!r?<div className="consoleHelp"><SquareTerminal size={17}/>按 Ctrl + Enter 编译运行。程序需要 main 函数，可在「标准输入」填写数据。</div>:
        <>
          {r.stdin!==stdin&&<p className="goldText">标准输入已变化，请重新运行。</p>}
          {r.hint&&<p className={ok?'':'dangerText'}>{r.hint}</p>}
          <pre className="programOutput">{r.output||(ok?'程序运行结束，没有标准输出。':r.raw||'')}</pre>
          {r.markers?.length>0&&<button className="markerLink" onClick={()=>setBottom('errors')}>查看 {r.markers.length} 条编译诊断并定位行号 <ArrowUpRight size={13}/></button>}
          {ok&&<small>退出代码 {r.exitCode||0} · 本机 C++17 / WASI</small>}
        </>}
    </div>
  </section>
}

function FileTabs({desk}){
  const {tabs,active:d,open,closeTab}=desk
  const tab=useRef(null)
  useLayoutEffect(()=>{
    const el=tab.current,bar=el?.parentElement
    if(!bar)return
    if(el.offsetLeft<bar.scrollLeft)bar.scrollLeft=el.offsetLeft
    if(el.offsetLeft+el.offsetWidth>bar.scrollLeft+bar.clientWidth)bar.scrollLeft=el.offsetLeft+el.offsetWidth-bar.clientWidth
  },[d.path,tabs])
  return <div className="fileTabs" aria-label="已打开的文件" onWheel={e=>{
    if(Math.abs(e.deltaY)>Math.abs(e.deltaX))e.currentTarget.scrollLeft+=e.deltaY
  }}>
    {(tabs.includes(d.path)?tabs:[...tabs,d.path]).map(path=>{
      const selected=d.path===path
      const repeated=tabs.some(k=>k!==path&&nameOf(k)===nameOf(path))
      return <div key={path} className={cx('fileTab',selected&&'current')} ref={selected?tab:null}>
        <button className="chooseFileTab" title={path} aria-label={'切换文件 '+path} aria-pressed={selected} onClick={()=>open(path)}>
          <FileIcon path={path}/><strong>{nameOf(path)}{repeated&&<small>{parentOf(path)||'我的代码'}</small>}</strong>{selected&&d.dirty&&<i/>}
        </button>
        <button className="closeFileTab" title={'关闭文件 '+path} aria-label={'关闭文件 '+path} onClick={()=>closeTab(path)}><X size={14}/></button>
      </div>
    })}
  </div>
}

function Studio({desk}){
  const {settings,changeSettings}=useJournalState()
  const {ask,openModal}=useNavigation()
  const {active:d,status,save,create,handle,type,check,show,openVS,opening,move,result,caret,running,bottom,setBottom}=desk
  const main=useRef(null),[height,resize]=useStored('files-output-height',26)
  const [more,setMore]=useState(false)
  const cpp=isCpp(d.path)
  const copy=()=>create(false,parentOf(d.path),{name:nameOf(d.path).replace(/(\.[^.]+)$/,'-副本$1'),code:d.code,rescue:d.missing||d.conflict||status==='error'?d.path:undefined})
  const explain=()=>{
    const model=handle.current?.getModel()
    const selection=model?.getValueInRange(handle.current.getSelection())
    ask('代码库 · '+nameOf(d.path),[labelFor(d.path),selection?'选中的代码':'当前代码',(selection||d.code).slice(0,6200),result?.hint,result?.raw?.slice(0,1500)].filter(Boolean).join('\n'),{scope:fileScope(d.path)})
  }
  return <>
    <div className="studioHeader">
      <FileTabs desk={desk}/>
      <Btn icon={Save} title="保存当前文件" busy={status==='saving'} onClick={()=>save(true)}/>
      <Btn className="wideCmd" icon={History} title="文件历史" onClick={()=>show({op:'history'})}/>
      {ask&&<Btn className="wideCmd" icon={Sparkles} title="请导师看代码" onClick={explain}/>}
      <Btn icon={Vs} title="用 VS Code 打开当前文件" busy={opening} onClick={openVS}><span>VS Code</span></Btn>
      {cpp&&<Btn icon={Play} look="primary" title="运行当前文件" busy={running} onClick={check}>运行</Btn>}
      <Btn icon={Ellipsis} title="代码库更多操作" onClick={()=>setMore(!more)}/>
      {more&&<><button className="dismissMore" aria-label="收起菜单" onClick={()=>setMore(false)}/><div className="branchActions studioMenu" onClick={()=>setMore(false)}>
        <button onClick={copy}><Copy size={15}/>另存副本</button>
        <button onClick={()=>show({op:'history'})}><History size={15}/>文件历史</button>
        {ask&&<button onClick={explain}><Sparkles size={15}/>请导师看代码</button>}
        {openModal&&<button onClick={()=>openModal('vscode-ext')}><Puzzle size={15}/>VS Code 插件同步</button>}
        <button onClick={()=>changeSettings({wrap:settings.wrap===false})}><WrapText size={15}/>{settings.wrap===false?'开启':'关闭'}自动换行</button>
        <button onClick={()=>saveDownload(nameOf(d.path),d.code)}><ArrowDownToLine size={15}/>下载文件</button>
      </div></>}
    </div>
    <div className="codeCrumbs"><span title={'我的代码 / '+d.path}>{'我的代码 / '+d.path.split('/').join(' / ')}</span><span className="push"/>{cpp&&<small>Ctrl + Enter</small>}</div>
    {(d.conflict||d.missing||status==='error')&&<div className="fileConflict row"><CircleAlert size={16}/><span>{d.conflict?'有另一份修改，自动保存已暂停。':'无法写回原文件，已保留当前草稿。'}</span>
      <span className="push"/>{d.conflict?<Btn onClick={()=>show({op:'conflict'})}>比较版本</Btn>:<Btn onClick={copy}>另存副本</Btn>}</div>}
    <div className={cx('studioBody',!bottom&&'foldedConsole')} ref={main} style={{'--console-height':Math.min(65,Math.max(15,height))+'%'}}>
      <div className="fileBuffer">
        <Editor handle={handle} filename={'library/'+d.path} value={d.code} language={language(d.path)} ariaLabel="代码库编辑器"
          font={settings.font||16} wrap={settings.wrap!==false} onChange={type} onCursor={move} run={check} save={()=>save(true)} markers={result?.markers||[]}/>
      </div>
      {bottom&&<><Drag vert onMove={y=>{const r=main.current.getBoundingClientRect();resize(Math.max(15,Math.min(65,Math.round((r.bottom-y)*100/r.height))))}} reset={()=>resize(26)}/>
        <Terminal desk={desk}/></>}
    </div>
    <footer className="codeStatus">
      <button onClick={()=>setBottom(bottom?'':'output')}><SquareTerminal size={14}/> {bottom?'收起面板':'显示面板'}</button>
      <span className={status==='saved'?'mint':''}>{({editing:'待保存',saving:'保存中',conflict:'版本冲突',saved:'已保存',error:'未保存'})[status]}</span>
      <span className="push"/><span>行 {caret.lineNumber}，列 {caret.column}</span><span className="desktopOnly">{d.eol} · UTF-8{d.bom?' BOM':''}</span><span>{labelFor(d.path)}</span>
    </footer>
  </>
}

export default function CodeLibrary(){
  const {work}=usePracticeState()
  const {lesson}=useCatalog()
  const {tell}=useNavigation()
  const desk=useFiles(),file=useRef(null),root=useRef(null)
  const [rail,resize]=useStored('code-explorer-width',0)
  const {active:d,panel,side,create,folder}=desk
  async function copyCourse(l){
    try{
      const code=lesson?.id===l.id&&work?.doc?work.doc.code:(await api('practice-copy',{id:l.id})).code
      create(false,folder,{name:l.file,code,from:l.title})
    }catch(e){tell(e.message,'warn')}
  }
  async function takeFile(e){
    const f=e.target.files?.[0]
    if(!f)return
    e.target.value=''
    if(!allowed.test(f.name)||f.size>512*1024){tell('请选择不超过 512 KiB 的代码或纯文本文件。','warn');return}
    try{
      const code=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
      if(code.includes('\0'))throw Error()
      create(false,folder,{name:f.name,code:code.replaceAll('\r\n','\n')})
    }catch{tell('仅支持 UTF-8 纯文本。可在 VS Code 中转换编码后再试。','warn')}
  }
  const props={desk,importFile:()=>file.current?.click(),copyCourse}
  return <div className={cx('fileDesk',panel&&'showTree')} ref={root} style={{'--file-size':rail?rail+'px':undefined}}>
    <div className="paneEdge edgeLeft"><Drag title="调整文件栏，双击复原" onMove={x=>resize(Math.round(x-root.current.getBoundingClientRect().left))} reset={()=>resize(0)}/></div>
    <input type="file" hidden ref={file} accept=".c,.cpp,.cc,.cxx,.h,.hpp,.cu,.cuh,.py,.js,.ts,.go,.java,.rs,.md,.json,.txt,.yml,.yaml,.cmake" onChange={takeFile}/>
    <FileTree {...props}/>
    {panel&&<button className="drawerCurtain" aria-label="收起文件栏" onClick={()=>side(false)}/>}
    <section className="codeStudio">
      <div className="fileMobile row"><Btn icon={PanelLeft} title="打开文件树" onClick={()=>side(true)}>文件</Btn><span className="push"/>
        <Btn icon={FilePlus2} title="新建代码文件" onClick={()=>create(false)}/><Btn icon={FolderPlus} title="新建目录" onClick={()=>create(true)}/></div>
      {d?<Studio key={d.path} desk={desk}/>:desk.loading?<Busy>读取文件…</Busy>:<StartFiles {...props}/>}
    </section>
    <CodeDialogs desk={desk}/>
  </div>
}
