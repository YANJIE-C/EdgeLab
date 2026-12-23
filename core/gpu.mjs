import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {capture} from './child.mjs'
import {python,root,shell} from './paths.mjs'
import {compare} from './judge.mjs'

export const stations=[
  {id:'lab-a',name:'RTX 3060',site:'示例 A · 本地配置'},
  {id:'lab-b',name:'RTX 4090',site:'示例 B · 本地配置'},
  {id:'lab-c',name:'L20',site:'示例 C · 本地配置'},
  {id:'lab-d',name:'RTX 4070 SUPER',site:'示例 D · 本地配置'}
]
export const enabled=!!(python&&shell&&existsSync(join(root,'.local/nvrtc')))

export function deviceCode(lesson,code){
  if(!lesson.gpu)throw Error('该课在本地运行，暂不支持 GPU 验证。')
  const restrict='为保护共享设备，GPU 只接收题目原函数签名、局部标量、算术、分支和 return。循环、指针、头文件或额外函数请在本机练习。'
  if(code.length>3500||/[\\#]/.test(code))throw Error(restrict)
  const stripped=code.replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g,' ').trim()
  const open=stripped.indexOf('{')
  if(open<0||stripped.slice(0,open).replace(/\s/g,'')!==lesson.signature.replace(/\s/g,'')||!stripped.endsWith('}'))throw Error(restrict)
  const body=stripped.slice(open+1,-1)
  if(!/^[a-zA-Z0-9.+*/%():;?\s&|<>=!{},-]+$/.test(body)||/(?:\+\+|--|->|::|\/\*|\/\/|\.{2}|<<|>>)/.test(body))throw Error(restrict)
  const tokens=body.match(/[A-Za-z]\w*|\d+\.?\d*(?:[Ee][+-]?\d+)?|&&|\|\||==|!=|<=|>=|[-+%*/]=|[^\s]/g)||[]
  const types=['int','double','long','bool','float','unsigned','auto']
  const allowed=new Set([...lesson.params,...types,'true','false','if','else','return','const'])
  const names=new Set(lesson.params)
  let balance=0
  for(const [i,t] of tokens.entries()){
    const prev=tokens[i-1],next=tokens[i+1]
    if(t==='{')balance++
    if(t==='}'&&--balance<0)throw Error(restrict)
    if(t==='.'||t==='&'||t==='|'||t==='_'||t==='['||t===']')throw Error(restrict)
    if(types.includes(prev)&&/^[A-Za-z][A-Za-z0-9]*$/.test(t)&&!allowed.has(t)){
      if(!['=', ';',','].includes(next))throw Error(restrict)
      names.add(t);allowed.add(t)
    }
    if(/^[a-zA-Z]/.test(t)&&!allowed.has(t))throw Error(restrict)
    if(t==='('&&(names.has(prev)||prev===')'))throw Error(restrict)
    if(t==='*' && !(names.has(prev)||prev===')'||/^\d/.test(prev)))throw Error(restrict)
  }
  if(balance||!tokens.includes('return')||tokens.length>300)throw Error(restrict)
  let width=lesson.tests.length,blocks=1
  const params=lesson.params.map((_,j)=>'x['+j+']').join(', ')
  let invoke='  const double* x = out + '+width+' + i * '+lesson.params.length+';\n  out[i] = '+lesson.name+'('+params+');'
  let tests=lesson.tests
  if(lesson.id==='thread_index'){
    blocks=3;width=8
    invoke='  out[i] = globalIndex(blockIdx.x, blockDim.x, threadIdx.x);'
    tests=Array.from({length:24},(_,i)=>({args:[Math.floor(i/8),8,i%8],expected:i}))
  }
  const source='__device__ '+lesson.signature+' {\n'+body.trim()+'\n}\n\nextern "C" __global__ void edgelab(double* out) {\n  int i = blockIdx.x * blockDim.x + threadIdx.x;\n'+invoke+'\n}\n'
  const inputs=lesson.id==='thread_index'?[]:tests.flatMap(t=>t.args)
  return {source,width,blocks,tests,inputs}
}
export async function compileCuda(source) {
  if(!enabled)throw Error('本机 NVRTC 或 PowerShell 7 不可用。查看安装说明后重试。')
  const run=await capture(python,['-I','-B',join(root,'gpu/nvrtc.py')],source,{timeout:12000})
  if(run.code)throw Error('本机 NVIDIA 编译器启动失败。')
  const {ptx,error}=JSON.parse(run.output)
  if(error||!ptx)throw Error('CUDA 编译失败，'+(error||'检查返回类型。'))
  if(/(?:\.extern\s+\.func|call\.uni)/.test(ptx)||ptx.length>60000||!ptx.includes('.entry edgelab('))throw Error('编译后的内核超出本练习支持的范围。')
  return ptx
}
const pending=new Set()
export async function bridge(id,task) {
  if(!stations.some(s=>s.id===id))throw Error('请选择列表中的设备。')
  if(pending.has(id))throw Error('此设备有一个请求正在执行。')
  pending.add(id)
  try {
    const data=Buffer.from(JSON.stringify(task)).toString('base64')
    if(!process.env.EDGELAB_GPU_BRIDGE)throw Error('示例设备未连接。请先配置本机 GPU 桥接程序。')
    const run=await capture(shell,['-NoLogo','-NoProfile','-NonInteractive','-File',process.env.EDGELAB_GPU_BRIDGE,'-StationId',id],data)
    const match=run.output.match(/^EDGELAB_RESULT=(.+)$/m)
    if(!match)throw Error('未连接。请确认已按站点配置 GPU 桥接程序。')
    const info=JSON.parse(match[1])
    const messages={
      busy:'当前显卡繁忙，本次跳过，换一台或稍后再试。',
      driver:'驱动与 NVML 版本不一致，暂时无法执行。',
      smi:'该设备无法读取显卡状态。',cuda:'CUDA 执行未完成。',unavailable:'未获取此设备状态。'
    }
    return {...info,at:Date.now(),id,message:!info.ok?(messages[info.reason]||'显卡不可用。'):undefined}
  }finally{pending.delete(id)}
}
export async function validateGpu(id,lesson,code){
  const {source,blocks,width,tests,inputs}=deviceCode(lesson,code)
  const ptx=await compileCuda(source)
  const device=await bridge(id,{op:'run',ptx,blocks,width,inputs})
  if(!device.ok)return device
  const cases=compare(device.values,tests,/^int\s/.test(lesson.signature))
  return {...device,source,blocks,width,cases,pass:cases.every(c=>c.pass)}
}
