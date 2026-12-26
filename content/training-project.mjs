import {days,phases,dayNumber} from './edge-plan.mjs'

export const trainingId='edgelab-edge30'
export const trainingName='30 天端侧推理实战'
const phaseFor=n=>phases.find(p=>n>=p.start&&n<=p.end).name
export const taskId=n=>'edge30_day_'+dayNumber(n)

export function trainingSpec(){
  return {
    id:trainingId,name:trainingName,isDefault:false,
    field:'端侧推理与云边协同',focus:'用电脑完成一个可复现的双传感器分类项目，保留切换设备时的对照条件。',
    stack:'PyTorch、ONNX Runtime、C++17',hardware:'通用 CPU。Jetson 与树莓派到手后再实测。',
    background:'从张量和 C++ 基础开始，逐步学会调试、部署与解释实验。',
    weeks:5,dailyMins:120,goal:'30 个练习日，交付一份可复跑的推理工程、一份对照实验和三分钟的技术演示。',
    plan:days.map(d=>({id:taskId(d.num),phase:phaseFor(d.num),title:d.title,deliverable:d.proof,done:false})),
    lessonIds:[...new Set(days.flatMap(d=>d.links.filter(k=>k.startsWith('cpp_'))))],
    experiments:[
      {id:'edge30_baseline',name:'在工程目录建立 CPU 基线',objective:'验证八个函数与导出模型的结果',
        metrics:'最大绝对误差、分类翻转、分组正确数',cmd:'python run.py --out runs/base',status:'todo'},
      {id:'edge30_buffer',name:'控制变量比较特征缓冲区',objective:'比较 fresh 和 reuse，核对逐个请求的原始记录',
        metrics:'同一会话的 P50、P95，单位 ms',cmd:'python edge_probe.py runs/base --out runs/probe.json',status:'todo'},
    ],
    sources:[],
    interviews:[
      ['缺失还是实测零','两路读数都填了零，模型如何分辨缺失？',['按位置保留标记','举一个真实零的反例','解释两路全缺时的策略']],
      ['小模型的开销','为什么参数量很小，延迟仍可能不低？',['区分计算、调度和内存开销','先固定输入与权重','用单因素实验验证假设']],
      ['输出对照','分类相同是不是就能发布部署模型？',['比较相同输入的原始分数','检查临界样本和分类翻转','说明测试集的覆盖边界']],
      ['端云取舍','云端计算更快就一定值得卸载吗？',['把传输、往返与排队都计入','只用请求到达时可知的信息','说明断网时的回退策略']],
    ].map(([title,q,points],i)=>({id:'edge30_interview_'+i,title,q,points})),
  }
}

// Reinsert missing exercises before the next original task. The relative
// order, names and completion of all remaining tasks belong to the learner.
export function restoreTrainingTasks(plan){
  const result=plan.slice()
  const original=trainingSpec().plan
  let next=result.length
  for(const task of original.reverse()){
    const found=result.findIndex(t=>t.id===task.id)
    if(found<0)result.splice(next,0,task)
    else next=found
  }
  return result
}

// The editable project owns sequence, labels, deliverables and completion.
// Stable task IDs keep lessons and notebook entries attached after reordering.
const byId=new Map(days.map(day=>[taskId(day.num),day]))
export function trainingDays(project){
  return project.plan.map((item,index)=>{
    const day=byId.get(item.id)
    const extra={links:[],steps:['写下问题的输入、输出和假设。','完成这个自定义任务。','换一组边界条件验证刚才的结果。','说出一个局限和下一步。']}
    return {...(day||extra),id:item.id,title:item.title,proof:item.deliverable||day?.proof||'写下验证结果和一个仍需解决的问题。',
      num:index+1,lessonDay:day?.num,phase:item.phase||'自定义',done:Boolean(item.done)}
  })
}
