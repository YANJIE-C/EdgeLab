import {useEffect,useRef,useState} from 'react'
import {acceptsPreference} from '../core/preferences.mjs'

function legacyValue(key,old){
  try{
    const value=JSON.parse(localStorage.getItem('edge:'+old))
    if(acceptsPreference(key,value))return value
    if(key==='pdfFilter'&&localStorage.getItem('edge:night-pdf')==='true')return 'night'
  }catch{/* Storage can be disabled in a private view. */}
}

// Existing local preferences remain a fallback until a server value is saved.
// An empty, freshly opened browser must not write defaults into the user's file.
export function usePreference({settings,changeSettings},key,initial,oldKey){
  const [legacy]=useState(()=>oldKey?legacyValue(key,oldKey):undefined)
  const restored=useRef(false)
  const value=acceptsPreference(key,settings[key])?settings[key]:undefined
  useEffect(()=>{
    if(restored.current)return
    restored.current=true
    if(value===undefined&&legacy!==undefined)changeSettings({[key]:legacy})
  },[key,value,legacy,changeSettings])
  return [value??legacy??initial,next=>{
    if(acceptsPreference(key,next)&&next!==value)changeSettings({[key]:next})
  }]
}
