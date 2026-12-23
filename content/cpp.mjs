import {demoSource} from './cpp-program.mjs'
import warm from './cpp-warm.mjs'
import borrowing from './cpp-borrow.mjs'
import lifetime from './cpp-lifetime.mjs'
import containers from './cpp-containers.mjs'
import ownership from './cpp-ownership.mjs'
import generic from './cpp-generic.mjs'

export const cppUnits=['函数和循环热身','值、引用与指针','对象与生命周期','容器和算法','所有权与移动','泛型与工程练习']
const registry=new Map()
const create=(d,unit)=>{
  const {inputs,ref,examples,probe,code,steps,output,headers='',blank,...lesson}=d
  const params=Object.keys(inputs)
  const signature='double observe('+params.map(n=>'int '+n).join(', ')+')'
  const harness='\n#line 1 "observe.cpp"\n'+signature+' {\n'+probe.trimEnd()+'\n}\n'
  const tests=examples.map((args,i)=>({args,expected:ref(...args),hidden:i>=3}))
  const starter=code.trim()+'\n'
  const program=demoSource(d)
  if(!/^cpp_[a-z_]+$/.test(d.id)||registry.has(d.id))throw Error('Invalid C++ lesson ID')
  registry.set(d.id,{inputs,ref,program,output})
  return {...lesson,unit,stage:unit,cpp:true,params,name:'observe',file:d.id+'.cpp',signature,harness,tests,starter,steps,headers,
    blank:blank?blank.trim()+'\n':starter,domains:inputs,
    cta:d.cta||'定位 TODO，试着自己改一处',mins:d.mins||12,
    concept:d.scene,objective:d.goal,reason:d.reason||d.tips[0],tag:'C++17',gpu:false,lines:null,viz:'cpp',terms:d.terms||[]}
}
export const cppLessons=[warm,borrowing,lifetime,containers,ownership,generic].flatMap((chapter,i)=>chapter.map(d=>create(d,i)))
export function publicCpp(){
  return cppLessons.map(({tests,blank,...l})=>({...l,total:tests.length,tests:tests.slice(0,3),canTest:true}))
}
export const findCpp=id=>cppLessons.find(l=>l.id===id)
export const cppReference=(id,args)=>registry.get(id).ref(...args)
export function cppVariant(id,seed){
  const {inputs,ref}=registry.get(id)
  let n=(seed^0xa43b195d)>>>0
  const args=Object.values(inputs).map(([min,max])=>{
    n=(Math.imul(n,1664525)+1013904223)>>>0
    return min+Math.floor((n/4294967296)*(max-min+1))
  })
  return {args,expected:ref(...args),hidden:true,variant:true}
}
export function demoCase(id){
  const d=registry.get(id)
  if(!d)throw Error('这节课没有独立演示。')
  return {source:d.program,lesson:{id:'demo_'+id,name:'demo',tests:[{args:[],expected:d.output}],signature:'double demo()',reason:'演示输出与推演不符，请刷新后重试。'}}
}
