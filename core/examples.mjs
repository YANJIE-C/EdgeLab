import {hasReference,referenceAnswer} from '../content/lessons.mjs'

const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const isDouble=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e10
const valid=(condition,message)=>{if(!condition)throw Error(message)}
export function customExample(l,args){
  valid(hasReference(l.id),'本课暂时只有题目内置用例。')
  valid(Array.isArray(args)&&args.length===l.params.length,'请填全每一个参数。')
  const types=l.signature.split('(')[1].split(',').map(x=>x.trim())
  for(const [i,type] of types.entries()){
    const v=args[i],name=l.params[i]
    if(type.includes('[]'))valid(Array.isArray(v)&&v.length<=128&&v.every(isDouble),name+' 请填不超过 128 项的数值数组。')
    else if(type.startsWith('int '))valid(Number.isInteger(v)&&v>=-2147483648&&v<=2147483647,name+' 应是有符号 32 位整数。')
    else valid(isDouble(v),name+' 请填有限数值，绝对值不超过 10¹⁰。')
  }
  if(l.cpp)for(const [i,name] of l.params.entries()){
    const [min,max]=l.domains[name]
    valid(args[i]>=min&&args[i]<=max,name+' 的范围是 '+min+' 到 '+max+'。')
  }
  const [a,b,c]=args
  switch(l.id){
    case 'thread_index':
      valid(a>=0&&b>=1&&b<=1024&&c>=0&&c<b,'块号从 0 开始，每块 1–1024 个线程。块内编号不能超出这一块。')
      break
    case 'bounds':valid(b>=0,'数组长度不能为负。');break
    case 'grid_size':valid(a>=0&&b>0,'任务数为非负数，每块线程数须为正数。');break
    case 'layout':valid(a>=0&&b>=0&&b<5&&c>=0&&c<14,'传感器编号非负，帧为 0–4，通道为 0–13。');break
    case 'weights':valid(a>=0&&[8,16,32].includes(b),'参数量须非负。选 8、16 或 32 位。');break
    case 'segments':valid(a>=0&&b>=0&&a<1e6&&a+b<=1e6,'起点和数量须非负，读到的下标要小于 1,000,000。');break
    case 'fusion':valid(a>=0&&b>0,'元素数须非负，阶段数至少为 1。');break
    case 'sensor_mask':case 'reuse':valid(args.every(x=>x===0||x===1),'标志位只能是 0 或 1。');break
    case 'dot_product':valid(c>=0&&c<=Math.min(a.length,b.length),'n 不能超过任一数组的长度，也不能是负数。');break
    case 'softmax':valid(Math.max(Math.abs(a),Math.abs(b))<=1000,'本题自测的两个分数都在 −1000 到 1000 之间。');break
    case 'gru_gate':valid(c>=0&&c<=1,'更新门 z 在 0 到 1 之间。');break
    case 'warp_lane':valid(a>=0&&b>0,'线程号需非负，组宽为正数。');break
    case 'reduction':valid(b>=0&&b<=a.length&&c>=0&&args[3]>c&&args[3]<1000000,'n 不超过数组长度。lane 在 0 到 group−1 之间，组宽小于一百万。');break
    case 'bank':valid(a>=0&&a<2147483647&&b>0&&c>0,'历史长度须非负，隐藏维度和字节数必须为正。');break
    case 'ring':valid(a>=0&&b>=0&&a<c&&b<c&&a+b<=2147483647,'head、index 均应从 0 到 capacity−1，和不能超过 int 范围。');break
    case 'p95':valid(a>=0&&a<=100000,'样本数在 0 到 100,000 之间。');break
    case 'speed':valid(a>0&&b>0,'前后时延都应为正数。');break
    case 'int8':valid(b>0&&Math.abs(a/b)<1e6,'scale 必须为正，缩放后绝对值需小于 1,000,000。');break
    case 'energy':valid(a>=0&&b>=0&&c>=0,'功率、时长与窗口数不能为负。');break
    default:if(!l.cpp)throw Error('当前函数还没有自定义检查器。')
  }
  const expected=referenceAnswer(l.id,args)
  valid(Number.isFinite(expected),'本组输入的结果超出可表示范围。')
  if(l.signature.startsWith('int '))valid(Number.isInteger(expected)&&expected<=2147483647&&expected>=-2147483648,'参考值超出 int 范围，请缩小输入。')
  return {args,expected,personal:true,hidden:false}
}

export function ownCases(l,p){
  if(!p?.examples?.length||!hasReference(l.id))return []
  return p.examples.slice(0,8).flatMap(t=>{try{return [customExample(l,t.args)]}catch{return []}})
}
export function keepExample(l,p,args,add){
  const current=ownCases(l,p).filter(t=>!equal(t.args,args))
  if(add){
    valid(current.length<8,'每题最多保留 8 组自测。先移除一组再添加。')
    current.unshift(customExample(l,args))
  }
  p.examples=current
}
export function includeExamples(active,p){
  for(const row of ownCases(active,p)){
    const i=active.tests.findIndex(t=>equal(t.args,row.args))
    if(i>=0)active.tests[i]={...active.tests[i],...row,variant:false}
    else active.tests.push(row)
  }
  return active
}
export const suiteId=p=>p?.examples?.length?JSON.stringify(p.examples.map(v=>v.args)):''
