import {judge} from './judge.mjs'
import {labSample} from '../content/cpp-labs.mjs'

export async function experiment(id,picks){
  const {lesson,source,value,reason}=labSample(id,picks)
  const result=await judge(lesson,source)
  if(value===null&&result.status==='compile'){
    const error=result.raw?.split(/\r?\n/).find(s=>s.includes('error:'))?.split('error:').slice(1).join('error:').trim()
    if(error)return {accepted:false,reason,error:error.slice(0,300)}
  }
  if(value!==null&&result.status==='pass')return {accepted:true,value:result.cases[0].actual,reason}
  throw Error('实际编译结果与课程预期不符，请检查本地编译器。')
}
