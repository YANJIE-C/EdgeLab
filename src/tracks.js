import {recommend} from './shared'

export function joinTracks(payload){
  const edge=payload.lessons
  const cpp=(payload.cpp||[]).map(l=>({...l,unit:payload.units.length+l.stage}))
  return {...payload,edge,cpp,units:[...payload.units,...(payload.cppUnits||[])],lessons:[...edge,...cpp]}
}
export const linkedId=data=>{
  const id=/^#learn\/([a-zA-Z0-9_-]+)$/.exec(location.hash)?.[1]
  return id&&[...data.lessons,data.free].find(v=>v.id===id)?.id
}
export function firstLesson(data,settings){
  const saved=[...data.lessons,data.free].find(v=>v.id===settings.last)
  const active=Object.values(data.progress).some(p=>p.attempts||p.review)
  const intro=data.cpp.find(l=>l.id==='cpp_ref')?.id
  return linkedId(data)||(!settings.route&&!active&&(saved?.unit===0||!saved)?intro:null)||saved?.id||intro||data.edge[0].id
}
export function trackId(data,settings,isCpp){
  const track=isCpp?data.cpp:data.edge
  const saved=isCpp?settings.lastCpp:settings.lastEdge
  return track.find(l=>l.id===saved)?.id||track.find(l=>l.id===settings.last)?.id||
    (isCpp&&track.find(l=>l.id==='cpp_ref')?.id)||track[0]?.id
}
export function placement(data,settings,id){
  const cpp=data.cpp.some(l=>l.id===id)
  const p={last:id}
  if(id!==data.free.id){
    p.route=cpp?'cpp':'edge'
    p[cpp?'lastCpp':'lastEdge']=id
    const other=cpp?'lastEdge':'lastCpp'
    if(!settings[other]&&(cpp?data.edge:data.cpp).some(l=>l.id===settings.last))p[other]=settings.last
  }
  if(Object.entries(p).some(([k,v])=>settings[k]!==v))return p
}
export function recommendation(data,track,lesson,progress){
  const all=recommend(data.lessons,progress)
  const local=recommend(track,progress)
  const decisions=data.cpp.filter(l=>progress[l.id]?.decision?.correct===false)
  let {next,reason}=local
  if(track===data.cpp){
    const pos=Math.max(0,track.indexOf(lesson))
    const order=[...track.slice(pos),...track.slice(0,pos)]
    if(!local.due.length&&!local.undone.length&&!track.some(l=>progress[l.id]?.review&&!progress[l.id]?.roundDone)){
      const fresh=order.find(l=>!progress[l.id]?.cleared)
      if(fresh){
        next=fresh
        reason=next===lesson?'先推演，再写进编辑器':'沿 C++ 路线继续练习'
      }
    }
  }
  return {...all,next,reason,decisions,trackDone:local.done}
}
