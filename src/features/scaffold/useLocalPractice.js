import {useState} from 'react'

// Unsubmitted work stays in this browser. The local service stores only
// submitted attempts and saved notes, using an independent revision per day.
export function useLocalPractice(space,id,record,initial,field='code'){
  const key='edgelab:practice:v1:'+space+':'+id
  const rev=record?.rev??0
  const fresh={text:initial,rev}
  const [entry,set]=useState(()=>{
    try{
      const item=JSON.parse(localStorage.getItem(key))
      if(item&&Number.isSafeInteger(item.rev)&&typeof item.text==='string'&&item.text.length<=(field==='note'?1600:4000))return item
    }catch{/* Keep editing in memory if the browser refuses storage. */}
    return fresh
  })
  const [stored,report]=useState(true)
  function cache(next){
    set(next)
    try{localStorage.setItem(key,JSON.stringify(next));report(true)}
    catch{report(false)}
  }
  function saved(item){
    set({rev:item.rev,text:item[field]})
    try{
      const local=JSON.parse(localStorage.getItem(key))
      if(local?.rev===entry.rev&&(local.text===item[field]||local.text===entry.text))localStorage.removeItem(key)
    }catch{/* A stale backup can be resolved on next load. */}
  }
  return {text:entry.text,rev,stale:entry.rev!==rev,stored,saved,
    edit:text=>cache({text,rev:entry.rev}),
    keep:()=>cache({text:entry.text,rev}),
    load:()=>saved(record||{rev,[field]:initial})}
}
