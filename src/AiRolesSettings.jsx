import {RefreshCw,Sparkles} from 'lucide-react'
import {Btn,cx} from './shared'
import {AI_ROLES,useAiRoles} from './aiRoles'
import {effortNames,sync,useAccount} from './features/mentor/session'

export default function AiRolesSettings({autoSync=true}){
  const {roles,setRole}=useAiRoles()
  const chatgptAcc=useAccount('chatgpt',autoSync)
  const codexAcc=useAccount('codex',autoSync)
  const geminiAcc=useAccount('gemini',autoSync)
  const accounts={chatgpt:chatgptAcc,codex:codexAcc,gemini:geminiAcc}
  const loading=Boolean(chatgptAcc?.loading||codexAcc?.loading||geminiAcc?.loading)

  return <div className="aiRolesBlock" data-testid="ai-roles-settings">
    <div className="typoSettingsHead">
      <Sparkles size={15}/>
      <b>AI 默认模型分配（导师 / 重构 / 实验报告）</b>
      <Btn icon={RefreshCw} className="mini" busy={loading} onClick={()=>{sync('chatgpt',true);sync('codex',true);sync('gemini',true)}}>刷新模型</Btn>
    </div>
    <p className="aiRolesHint">为不同工作流指定默认的本机引擎与模型，在具体工作台内也可随时临时切换。</p>
    <div className="aiRolesList">
      {AI_ROLES.map(role=>{
        const cfg=roles[role.id]
        const acc=accounts[cfg.provider]?.data
        const models=acc?.models||[]
        const picked=models.find(m=>m.id===cfg.model)
        const efforts=picked?.efforts||[]
        return <div key={role.id} className="aiRoleRow" data-testid={'ai-role-'+role.id}>
          <div className="aiRoleInfo">
            <b>{role.label}</b>
            <small>{role.desc}</small>
          </div>
          <div className="aiRoleControls">
            <div className="aiProvSwitch" role="group" aria-label={role.label+' 默认引擎'}>
              {[['chatgpt','ChatGPT'],['codex','Codex'],['gemini','Gemini']].map(([id,label])=>
                <button key={id} type="button" className={cx(cfg.provider===id&&'active')} aria-pressed={cfg.provider===id}
                  onClick={()=>setRole(role.id,{provider:id})}>{label}</button>
              )}
            </div>
            <select aria-label={role.label+' 默认模型'} value={cfg.model} onChange={e=>setRole(role.id,{model:e.target.value,effort:''})}>
              <option value="">{models.length?'自动（引擎默认模型）':'自动默认（未连本机）'}</option>
              {cfg.model&&!picked&&<option value={cfg.model}>{cfg.model}（已保存）</option>}
              {models.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            {!!efforts.length&&<select className="aiEffortSel" aria-label={role.label+' 推理强度'} value={cfg.effort} onChange={e=>setRole(role.id,{effort:e.target.value})}>
              <option value="">默认强度</option>
              {efforts.map(ef=><option key={ef} value={ef}>{effortNames[ef]||ef}</option>)}
            </select>}
          </div>
        </div>
      })}
    </div>
  </div>
}
