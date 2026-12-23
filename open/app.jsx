import {useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AlertTriangle,BookOpen,Check,FolderCode,Save,X} from 'lucide-react'
import {LabProviders} from './contexts'
import {api,Btn,cx,Empty,Mark,Modal} from './shared'
import {useJournal} from './useJournal'
import Library from './Library'
import CodeLibrary from './CodeLibrary'
import './styles/tokens.css'
import './base.css'
import './workbench.css'
import './pages.css'
import './adaptive.css'
import './library.css'
import './files.css'
import './open.css'

function App({initial}){
  const [view,show]=useState('papers'),[seen,visit]=useState(false)
  const [saved,pins]=useState(initial.saved)
  const [notice,display]=useState(null),[fileState,setFileState]=useState('ready')
  const fileSync=useRef(null),timer=useRef()
  function tell(text,kind='ok'){
    display({text,kind});clearTimeout(timer.current)
    timer.current=setTimeout(()=>display(null),kind==='ok'?3000:6000)
  }
  const journal=useJournal(initial,tell)
  const {settings,notes,pages,saveNote,rememberPage,changeSettings}=journal
  const go=tab=>{if(tab==='files')visit(true);else fileSync.current?.();show(tab)}
  const pin=async key=>{
    try{pins((await api('pin',{key,value:!saved.includes(key)})).saved)}catch(e){tell(e.message,'warn')}
  }
  const sync=async()=>{
    const ok=await journal.flush()
    if(ok&&(!fileSync.current||await fileSync.current(false)))tell('已保存到本机。')
  }
  const data={...initial,lessons:[]}
  const scopes={
    catalog:{data},journal:{journal,settings,notes,pages,saveNote,rememberPage,changeSettings,pin,saved},
    navigation:{tell,view,setFileState,fileSync},practice:{}
  }
  const state=view==='files'&&fileState!=='ready'?fileState:journal.status
  const status={saved:'已保存',editing:'正在编辑',saving:'正在保存',conflict:'版本冲突',error:'保存失败',ready:'本地模式'}
  return <LabProviders scopes={scopes}><div data-testid="studio" className="app openApp">
    <header data-testid="studio-header" className="top">
      <button className="brand" onClick={()=>go('papers')}><Mark size={30}/><span>Edge<span>Lab</span> <small>Open</small></span></button>
      <nav data-testid="workspace-nav">{[['papers',BookOpen,'论文库'],['files',FolderCode,'代码库']].map(([k,Icon,name])=><button key={k} className={view===k?'active':''} onClick={()=>go(k)}><Icon size={16}/>{name}</button>)}</nav>
      <div data-testid="header-actions" className="topRight"><Btn icon={Save} onClick={sync}>{status[state]}</Btn></div>
    </header>
    <main><div className="view" hidden={view!=='papers'}><Library/></div><div className="view" hidden={view!=='files'}>{seen&&<CodeLibrary/>}</div></main>
    {journal.problem&&<Modal title="另一窗口也改过这份笔记" lock width={740} foot={<>
      <Btn onClick={()=>journal.resolve('remote')}>使用磁盘版</Btn><Btn onClick={()=>journal.resolve('local')}>使用当前版本</Btn><Btn look="primary" onClick={()=>journal.resolve('merge')}>合并两份</Btn>
    </>}><div className="comparePair"><pre className="scroll">{journal.problem.remote}</pre><pre className="scroll">{notes[journal.problem.key]}</pre></div></Modal>}
    {notice&&<div className={cx('toast',notice.kind)} role="status" onClick={()=>display(null)}>{notice.kind==='ok'?<Check size={16}/>:<AlertTriangle size={16}/>}{notice.text}<X size={13}/></div>}
  </div></LabProviders>
}
const root=createRoot(document.getElementById('root'))
api('init').then(data=>root.render(<App initial={data}/>)).catch(e=>root.render(<Empty title="本机服务尚未就绪">{e.message}</Empty>))
