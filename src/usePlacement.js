import {useEffect,useMemo,useRef,useState} from 'react'
import {api} from './shared'
import {useActions} from './contexts'
import {placementVersion,validAnswers} from '../content/cpp-start.mjs'

function prior(key){
  try{
    const raw=localStorage.getItem(key)
    if(!raw)return null
    const answers=JSON.parse(raw)
    if(validAnswers(answers)&&answers.length)return {raw,answers}
  }catch{/* Leave malformed or inaccessible legacy data alone. */}
  return null
}

export function usePlacement(initial,spaceId){
  const key='edge:cpp-start-1-'+spaceId
  const [record,setRecord]=useState(initial)
  const [busy,wait]=useState(false),[problem,warn]=useState(''),[message,report]=useState('')
  const lock=useRef(false)
  const {request}=useActions({request:async (op,details={})=>{
    if(lock.current||record.unsupported)return false
    lock.current=true
    wait(true);warn('');report('')
    const old=!record.revision&&op==='read'?prior(key):null
    try{
      const input=old?{op:'import',answers:old.answers}:{op,...details}
      const reply=await api('placement',{...input,version:placementVersion,base:record.revision})
      setRecord(reply.record)
      if(reply.conflict){
        report('另一窗口已更新小测。已载入较新的进度，本次操作未覆盖它。')
        return false
      }
      if(old){
        // Only remove the exact legacy value after confirmed durable import.
        try{if(localStorage.getItem(key)===old.raw)localStorage.removeItem(key)}catch{/* The saved revision takes precedence. */}
        report('已将原浏览器的小测进度保存到本机学习记录。')
      }
      return true
    }catch(e){
      warn(e.message+' 请重新读取本机记录，确认上一步是否保存。')
      return false
    }finally{lock.current=false;wait(false)}
  }})
  useEffect(()=>{
    if(!initial.revision&&!initial.unsupported&&prior(key))request('read')
  },[initial,key,request])
  return useMemo(()=>({record,busy,problem,message,request}),[record,busy,problem,message,request])
}
