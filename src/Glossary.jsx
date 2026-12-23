import {useState} from 'react'
import {BookA,Check,PenLine,Plus,Trash2} from 'lucide-react'
import {Btn,Modal,useStored} from './shared'
import {Field,Flash} from './LibraryDialogs'
const words=[
  ['input projection','输入投影'],['hidden state','隐藏状态'],['projection cache','投影缓存'],['shared memory','共享内存'],
  ['kernel launch','内核启动'],['kernel fusion','内核融合'],['operator fusion','算子融合'],['kernel','内核'],
  ['warp shuffle','线程束内数据交换'],['warp','线程束'],['thread block','线程块'],['reduction','归约'],
  ['inference latency','推理延迟'],['tail latency','尾延迟'],['latency','延迟'],['throughput','吞吐量'],
  ['memory footprint','内存占用'],['peak memory','峰值内存'],['memory bandwidth','内存带宽'],
  ['knowledge distillation','知识蒸馏'],['missing modality','模态缺失'],['missing modalities','模态缺失'],
  ['ablation study','消融实验'],['quantization','量化'],['pruning','剪枝'],['streaming inference','流式推理'],
  ['edge device','边缘设备'],['on-device','端侧'],['edge computing','边缘计算'],['batch size','批大小']
]
export default function Glossary({text}){
  const [custom,save]=useStored('reader-terms',[])
  const [modal,edit]=useState(false),[term,setTerm]=useState(''),[meaning,setMeaning]=useState('')
  const dictionary=[...custom,...words.filter(([en])=>!custom.some(([x])=>x.toLowerCase()===en))]
  const input=text.replace(/\s+/g,' ').toLowerCase()
  const matches=dictionary.filter(([en])=>input.includes(en.toLowerCase())).sort(([x],[y])=>y.length-x.length)
    .filter(([en],i,all)=>!all.slice(0,i).some(([word])=>word.toLowerCase().includes(en.toLowerCase())))
  const remove=key=>save(v=>v.filter(([en])=>en!==key))
  const add=()=>{
    const en=term.trim(),zh=meaning.trim()
    if(!en||!zh)return
    save(v=>[[en,zh],...v.filter(([w])=>w.toLowerCase()!==en.toLowerCase())])
    setMeaning('');setTerm('')
  }
  return <div className="termBox">
    <div className="row"><BookA size={15}/><b>术语对照</b><span className="push"/><Btn size={14} icon={PenLine} onClick={()=>edit(true)}>管理术语</Btn></div>
    {matches.length>0?matches.map(([en,zh])=><div key={en} className="termLine"><code>{en}</code><span>{zh}</span></div>):<small>划选文字后显示匹配术语。译文供参考，请对照原文。</small>}
    {modal&&<Modal title="我的术语表" icon={BookA} onClose={()=>edit(false)} foot={<Btn look="primary" icon={Check} onClick={()=>edit(false)}>完成</Btn>}>
      <div className="deskForm">
        <div className="formPair even"><Field label="英文术语"><input maxLength={90} value={term} onChange={e=>setTerm(e.target.value)}/></Field><Field label="中文释义"><input maxLength={120} value={meaning} onChange={e=>setMeaning(e.target.value)}/></Field></div>
        <Btn look="soft" icon={Plus} disabled={!term.trim()||!meaning.trim()} onClick={add}>添加或更新</Btn>
        <Flash>自定义释义保存在这台电脑的当前浏览器中，优先于内置术语。这里只显示对照，不会改动原文和机器译文。</Flash>
        <div>{dictionary.map(([en,zh])=><div className="termLine" key={en}><code>{en}</code><span>{zh}</span>
          <Btn icon={PenLine} title={'编辑术语 '+en} onClick={()=>{setTerm(en);setMeaning(zh)}}/>
          {custom.some(([x])=>x===en)?<Btn icon={Trash2} title={'移除自定义术语 '+en} onClick={()=>remove(en)}/>:<small>内置</small>}
        </div>)}</div>
      </div>
    </Modal>}
  </div>
}
