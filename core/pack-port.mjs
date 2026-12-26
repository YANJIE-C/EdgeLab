import {compile} from './compiler.mjs'
import {packCases} from '../content/pack-port.mjs'

// Run inside the existing C++17 WebAssembly worker. Only literal fixture
// values enter the harness. The exercise never invokes a native toolchain.
const task={
  id:'pack-port',name:'read_column',
  harness:`
#line 1 "pack-check.cpp"
double read_column(float x0, float x1, float m0, float m1, int col) {
    Row row = pack(Pair{x0,x1}, Pair{m0,m1});
    return row[col];
}
`,
  tests:packCases.flatMap(({x,mask})=>[0,1,2,3].map(i=>({args:[...x,...mask,i]}))),
}

export async function checkPort(code){
  const r=await compile(task,code)
  if(r.status!=='checked'){
    const marker=r.markers?.find(m=>m.severity==='error')
    return {ok:false,message:r.hint||'这次编译没有完成。保留 Pair、Row 和 pack 的定义，再试一次。',
      raw:marker?.message||r.raw?.slice(0,350),line:marker?.line,column:marker?.column}
  }
  const checks=[]
  for(const [i,{x,mask,expected,name}] of packCases.entries()){
    const actual=r.values.slice(4*i,4*i+4).map(v=>Number.isFinite(v)?v:String(v))
    const col=expected.findIndex((n,j)=>actual[j]!==n)
    if(col!==-1)return {ok:false,checks,actual,expected,inputs:{x,mask},
      message:name+'。第 '+(col+1)+' 列不符。'+(col<2?'检查每一路读数与对应标记的运算。':'最后两列只由在线状态决定。')}
    checks.push(name)
  }
  return {ok:true,checks,message:'7 条记录的 28 个值都符合约定。这里验证的是 C++ 输出，性能需要在目标设备单独测。'}
}
