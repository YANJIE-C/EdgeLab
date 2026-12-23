import {BookOpen,BookOpenText,ExternalLink} from 'lucide-react'
import {Btn,Modal,two} from './shared'
const reading=[
  ['AdaModalX','先看输入迟到时，它如何决定何时启动推理。抄下实验中对“缺失”和“异步”的定义。','https://www.computer.org/csdl/journal/tm/5555/01/11733699/2kwZ1Lzegh2','adamodalx'],
  ['Fast Multimodal Edge Inference via Selective Feature Distillation','将端侧计算、网络传输、服务端开销分栏记录。教师较弱时，哪一步仍能迁移？','https://doi.org/10.1109/TMC.2025.3580102','selective feature distillation'],
  ['Reinforcement Learning-Based Edge-Assisted Inference With Multimodal Data','先画出状态、动作与代价，对照仅做本地推理、等待和发往云端的简单规则。','https://doi.org/10.1109/TMC.2025.3627276','edge-assisted inference with multimodal'],
  ['AMRE · Adaptive Multilevel Redundancy Elimination','观察作者怎样减少输入冗余，再设计一条无云参与的纯端侧基线。','https://doi.org/10.1109/TMC.2025.3549422','multilevel redundancy elimination'],
  ['鞋垫传感器的实时活动识别 · Kong 等','找出硬件、计时范围和能量测量方法。想一想如何替换为 Jetson 和树莓派上的对照。','https://www.computer.org/csdl/journal/tm/5555/01/11746068/2kNp4ZCuWME','insole']
]
export const localGuide={}
export default function ReadingGuide({close,items,read}){
  return <Modal icon={BookOpenText} title="TMC 选读 · 从实验问题开始" onClose={close} wide>
    <p className="introText">这是五篇端侧方向的参考读物。先带着问题读摘要、方法和实验，再判断与你的系统是否可比。有本地条目就直接打开，其余链接前往出版页。</p>
    <div className="readingList">{reading.map(([t,q,url,key],i)=>{
      const item=items.filter(v=>v.title.toLowerCase().includes(key)&&v.pdfs.length).sort((a,b)=>a.title.length-b.title.length)[0]
      return <div key={i}><strong>{two(i+1)}</strong><div><h3>{t}</h3><p>{q}</p>
        <div className="row">{item&&<Btn look="soft" icon={BookOpen} onClick={()=>{close();read(item,item.pdfs[0])}}>在文献库读</Btn>}
          <a className="btn" href={url} target="_blank" rel="noreferrer">出版记录<ExternalLink size={13}/></a></div>
      </div></div>
    })}</div>
  </Modal>
}
