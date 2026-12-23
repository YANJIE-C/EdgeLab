import Library from './Library'
import Coach from './Coach'
import ReadingGuide,{localGuide} from './ReadingGuide'
const firstSteps={DEMOBOOK:['打开示例文献',1]}
export default function Papers(){
  return <Library Guide={ReadingGuide} Coach={Coach} firstSteps={firstSteps} localGuide={localGuide}
    defaultPrompt="找出数据集、运行设备、输入缺失方式和计时起止点。哪一个条件与当前方案差异最大？"/>
}
