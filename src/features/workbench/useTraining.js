import {useEffect,useMemo,useRef,useState} from 'react'
import {useProjects} from '../../projectsStore'
import {trainingDays,trainingId} from '../../../content/training-project.mjs'

// Project selection is native to the workbench. The bookmark points to a
// stable task, not a row number, so edits to the plan do not move progress.
export function useTraining(space,deepLesson){
  const {active}=useProjects()
  const project=active.id===trainingId?active:null
  const handlers=useRef({})
  const key='edgelab:training-day:'+space
  const [reference,regular]=useState(!!deepLesson)
  const [task,bookmark]=useState(()=>{
    try{return localStorage.getItem(key)}catch{return null}
  })
  useEffect(()=>{if(!project)regular(false)},[project])
  return useMemo(()=>{
    if(!project)return null
    const days=trainingDays(project)
    const day=days.find(d=>d.id===task)||days.find(d=>!d.done)||days[0]
    // Saving a note already flushed the editor. Its busy state can still be
    // visible to the previous render until React commits the new snapshot.
    const resumeSaved=id=>{
      bookmark(id)
      regular(false)
      try{localStorage.setItem(key,id)}catch{/* In-memory progress is still usable. */}
      if(location.hash.startsWith('#learn/'))history.replaceState(null,'','#learn')
      return true
    }
    const choose=async id=>{
      if(!days.some(d=>d.id===id))return false
      if(id===day?.id&&!reference&&handlers.current.today)return handlers.current.today()
      if(await handlers.current.beforeLeave?.()===false)return false
      return resumeSaved(id)
    }
    return {project,days,day,choose,resumeSaved,regular,active:!reference,handlers}
  },[key,project,reference,task])
}
