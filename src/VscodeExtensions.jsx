import {useCallback,useEffect,useState} from 'react'
import {Check,Download,Puzzle,RefreshCw,Search,Trash2} from 'lucide-react'
import {api,Btn,Modal,Vs} from './shared'
import {useNavigation} from './contexts'

export const RECOMMENDED_EXTENSIONS=[
  ['ms-vscode.cpptools','C/C++ 官方语法检查、跳转与调试'],
  ['ms-vscode.cmake-tools','CMake 构建、配置与跨平台工程管理'],
  ['llvm-vs-code-extensions.vscode-clangd','Clangd 极速语义补全与跳转'],
  ['nvidia.nsight-vscode-edition','CUDA 语法高亮与 Nsight 调试支持'],
  ['ms-python.python','Python 科研脚本、训练与数据分析'],
  ['ms-vscode-remote.remote-ssh','Remote - SSH 远程 GPU / Linux 服务器开发'],
  ['usernamehw.errorlens','行内直接高亮编译错误与警告'],
  ['openai.chatgpt','OpenAI Codex 官方 VS Code 集成']
]

export default function VscodeExtensions({onClose}){
  const {tell}=useNavigation()
  const [items,setItems]=useState([]),[loading,setLoading]=useState(true)
  const [busyId,setBusyId]=useState(''),[query,setQuery]=useState(''),[installId,setInstallId]=useState(''),[err,setErr]=useState('')

  const load=useCallback(async()=>{
    setLoading(true);setErr('')
    try{const r=await api('vscode-extensions');setItems(r.extensions||[])}
    catch(e){setErr(e.message)}
    finally{setLoading(false)}
  },[])

  useEffect(()=>{load()},[load])

  const installed=new Set(items.map(x=>x.id.toLowerCase()))
  const missingRec=RECOMMENDED_EXTENSIONS.filter(([id])=>!installed.has(id.toLowerCase()))
  const filtered=items.filter(x=>!query.trim()||x.id.toLowerCase().includes(query.trim().toLowerCase()))

  async function install(id,force=false){
    const target=id.trim()
    if(!target||busyId)return
    setBusyId(target);setErr('')
    try{
      const r=await api('vscode-extension-install',{id:target,force})
      setItems(r.extensions||[])
      if(target===installId.trim())setInstallId('')
      tell((force?'已更新并同步插件：':'已安装并同步到本机 VS Code：')+target,'ok')
    }catch(e){setErr(e.message)}
    finally{setBusyId('')}
  }

  async function installAllMissing(){
    if(busyId||!missingRec.length)return
    setErr('')
    let okCount=0
    for(const [id] of missingRec){
      setBusyId(id)
      try{
        const r=await api('vscode-extension-install',{id,force:false})
        setItems(r.extensions||[])
        okCount++
      }catch(e){
        setErr(id+' 安装失败：'+e.message)
        break
      }
    }
    setBusyId('')
    if(okCount)tell('已向本机 VS Code 安装并同步 '+okCount+' 个推荐插件。','ok')
  }

  async function remove(id){
    if(busyId)return
    setBusyId(id);setErr('')
    try{
      const r=await api('vscode-extension-uninstall',{id})
      setItems(r.extensions||[])
      tell('已从本机 VS Code 移除插件：'+id)
    }catch(e){setErr(e.message)}
    finally{setBusyId('')}
  }

  return <Modal title="VS Code 本地插件同步" icon={Puzzle} onClose={onClose} width={640} foot={<><Btn icon={RefreshCw} busy={loading} onClick={load}>刷新同步</Btn><div className="push"/><Btn look="primary" onClick={onClose}>完成</Btn></>}>
    <div className="vseIntro">
      <Vs size={18}/>
      <p>与本机 VS Code 共用同一插件目录（<code>~/.vscode/extensions</code>）：这里安装/更新会直接写入本机 VS Code；仓库内置了 <code>.vscode/extensions.json</code> 与 <code>plugins/vscode/</code> 推荐配置，开箱即可一键同步。</p>
    </div>
    <form className="row vseInstall" onSubmit={e=>{e.preventDefault();install(installId,false)}}>
      <input aria-label="输入 VS Code 插件 ID" placeholder="输入插件 ID 安装，例如 ms-vscode.cpptools" value={installId} onChange={e=>setInstallId(e.target.value)} disabled={!!busyId}/>
      <Btn icon={Download} look="primary" busy={!!busyId&&busyId===installId.trim()} disabled={!installId.trim()||!!busyId} onClick={()=>install(installId,false)}>安装并同步</Btn>
    </form>
    <div className="vseRecommend">
      <div className="row">
        <small>工科研发默认推荐插件包（C++ / CUDA / Python / Remote-SSH / Codex）</small>
        <div className="push"/>
        {missingRec.length>0&&<Btn size={12} look="soft" icon={Download} disabled={!!busyId||loading} onClick={installAllMissing}>一键安装缺失（{missingRec.length}）</Btn>}
      </div>
      <div className="vseRecList">
        {RECOMMENDED_EXTENSIONS.map(([id,desc])=>{
          const has=installed.has(id.toLowerCase())
          return <div key={id} className="vseRecRow">
            <div><code>{id}</code><small>{desc}</small></div>
            {has?<span className="vseDone"><Check size={13}/>已安装</span>:
              <Btn size={13} look="soft" icon={Download} busy={busyId===id} disabled={!!busyId} onClick={()=>install(id,false)}>安装</Btn>}
          </div>
        })}
      </div>
    </div>
    {err&&<p className="notice warn">{err}</p>}
    <div className="row vseFilter">
      <b>本机已安装（{items.length}）</b>
      <label className="vseSearch"><Search size={13}/><input aria-label="筛选已装插件" placeholder="筛选插件 ID…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    </div>
    <div className="vseList scroll" data-testid="vscode-ext-list">
      {loading&&!items.length?<p className="dim">正在读取本机 VS Code 已装插件…</p>:
        !filtered.length?<p className="dim">没有匹配的插件。</p>:
        filtered.map(ext=><div className="vseRow" key={ext.id}>
          <div className="vseMeta"><code>{ext.id}</code>{ext.version&&<small>v{ext.version}</small>}</div>
          <Btn size={13} icon={RefreshCw} title="检查并更新到最新版" busy={busyId===ext.id} disabled={!!busyId} onClick={()=>install(ext.id,true)}>更新</Btn>
          <Btn size={13} icon={Trash2} title="卸载此插件" disabled={!!busyId} onClick={()=>remove(ext.id)}/>
        </div>)}
    </div>
  </Modal>
}
