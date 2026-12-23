// Shared by the local HTTP service and client. Only these values are persisted.
const choices={
  theme:['dark','light'],
  pdfFilter:['none','warm','night'],
  sessionMode:['learn','review','interview'],
  drawerOpen:[false,true]
}
export function acceptsPreference(key,value){
  return Object.hasOwn(choices,key)&&choices[key].includes(value)
}

const previous=new Set(['last','station','split','font','bottom','fold','wrap','track','paperWidth','reduce','coachInclude','trainingDay','trainingId','route','lastCpp','lastEdge'])
export function settingsPatch(data){
  if(!data||typeof data!=='object'||Array.isArray(data))return {}
  return Object.fromEntries(Object.entries(data).filter(([key,value])=>
    acceptsPreference(key,value)||(previous.has(key)&&['string','number','boolean'].includes(typeof value)&&String(value).length<=64)
  ))
}
