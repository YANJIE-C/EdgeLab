import {useState} from 'react'
import {useCatalog} from '../../contexts'

// Progress is checked by the server. This local bookmark only controls where
// a lesson opens, even when the learner has not edited any code yet.
export function useStudyStep(id,fallback,passed){
  const {data}=useCatalog()
  const key='edgelab:step:v1:'+(data.spaceId||'default')+':'+id
  const [entry,set]=useState(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(key))
      if(saved&&['see','write','recall'].includes(saved.phase)&&
        (saved.phase!=='recall'||passed))return saved
    }catch{/* Storage is optional. */}
    return {phase:fallback,seen:false}
  })
  const save=patch=>{
    const next={...entry,...patch}
    try{localStorage.setItem(key,JSON.stringify(next))}catch{/* Continue in memory. */}
    set(next)
  }
  return [entry.phase,phase=>save({phase}),!!entry.seen,seen=>save({seen})]
}
