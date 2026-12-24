import {useEffect,useState} from 'react'

export const TYPO_KEY='edge:typography'
export const TYPO_EVENT='edgelab:typography'

export const UI_FONTS=[
  {id:'default',name:'系统默认（Inter / 微软雅黑）',stack:'"Inter", "Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Microsoft YaHei UI", system-ui, sans-serif',variable:false},
  {id:'noto-sans',name:'思源黑体（Noto Sans SC · 多字重推荐）',stack:'"Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei UI", sans-serif',variable:true},
  {id:'noto-serif',name:'思源宋体（Noto Serif SC · 出版质感）',stack:'"Noto Serif SC", "Source Han Serif SC", "STZhongsong", "Songti SC", "SimSun", serif',variable:true},
  {id:'zhongsong',name:'华文中宋（偏厚实耐看）',stack:'"STZhongsong", "Noto Serif SC", "Songti SC", "SimSun", serif',variable:false},
  {id:'song',name:'经典宋体（SimSun · 论文纸感）',stack:'"SimSun", "NSimSun", "STSong", "Songti SC", serif',variable:false},
  {id:'yahei',name:'微软雅黑（Microsoft YaHei）',stack:'"Microsoft YaHei", "Microsoft YaHei UI", "PingFang SC", sans-serif',variable:false},
  {id:'dengxian',name:'等线（DengXian · 现代简洁）',stack:'"DengXian", "Noto Sans SC", "Microsoft YaHei UI", sans-serif',variable:false},
  {id:'kaiti',name:'楷体（KaiTi · 柔和护眼）',stack:'"KaiTi", "STKaiti", "Kaiti SC", serif',variable:false},
  {id:'fangsong',name:'仿宋（FangSong · 清朗端正）',stack:'"FangSong", "STFangsong", "FangSong_GB2312", serif',variable:false},
  {id:'heiti',name:'黑体（SimHei · 粗实醒目）',stack:'"SimHei", "Noto Sans SC", "PingFang SC", sans-serif',variable:false},
  {id:'custom',name:'自定义本机字体…',stack:'',variable:false}
]

export const CODE_FONTS=[
  {id:'default',name:'默认等宽（Consolas / Cascadia）',stack:'Consolas, "Cascadia Code", "JetBrains Mono", "Microsoft YaHei UI", monospace'},
  {id:'cascadia',name:'Cascadia Code（清晰多字重）',stack:'"Cascadia Code", "Cascadia Mono", Consolas, "Noto Sans SC", monospace'},
  {id:'cascadia-mono',name:'Cascadia Mono（无连字）',stack:'"Cascadia Mono", Consolas, "Noto Sans SC", monospace'},
  {id:'consolas',name:'Consolas（VS Code 经典）',stack:'Consolas, "Noto Sans SC", "Microsoft YaHei UI", monospace'},
  {id:'mono-serif',name:'等宽代码 + 思源宋体注释',stack:'"Cascadia Mono", Consolas, "Noto Serif SC", "SimSun", monospace'}
]

export const UI_WEIGHTS=[
  {value:350,short:'细',label:'纤细 350'},
  {value:400,short:'标准',label:'标准 400'},
  {value:450,short:'微粗',label:'微粗 450'},
  {value:500,short:'适中',label:'适中 500'},
  {value:600,short:'粗',label:'清晰加粗 600'}
]

export const CODE_WEIGHTS=[
  {value:400,short:'标准',label:'标准 400'},
  {value:500,short:'适中',label:'适中 500'},
  {value:600,short:'加粗',label:'加粗 600'}
]

export const TYPO_PRESETS=[
  {id:'default',label:'默认',patch:{uiFont:'default',customFont:'',uiScale:100,uiWeight:400,codeFont:'default',codeWeight:400,applyTrans:false}},
  {id:'crisp-sans',label:'清晰黑体',patch:{uiFont:'noto-sans',uiScale:105,uiWeight:500,codeFont:'cascadia-mono',codeWeight:500}},
  {id:'book-serif',label:'护眼宋体',patch:{uiFont:'noto-serif',uiScale:110,uiWeight:500,codeFont:'mono-serif',codeWeight:500}},
  {id:'bold-large',label:'大字加粗',patch:{uiFont:'noto-sans',uiScale:115,uiWeight:600,codeFont:'cascadia-mono',codeWeight:600}}
]

export const DEFAULT_TYPO={
  uiFont:'default',
  customFont:'',
  uiScale:100,
  uiWeight:400,
  codeFont:'default',
  codeWeight:400,
  applyTrans:false
}

const VALID_UI_WEIGHTS=new Set(UI_WEIGHTS.map(w=>w.value))
const VALID_CODE_WEIGHTS=new Set(CODE_WEIGHTS.map(w=>w.value))

function sanitizeFontName(raw){
  return String(raw||'').replace(/["'\\;{}<>]/g,'').trim().slice(0,64)
}

export function normalizeTypography(raw){
  const src=raw&&typeof raw==='object'?raw:{}
  const uiFont=UI_FONTS.some(f=>f.id===src.uiFont)?src.uiFont:DEFAULT_TYPO.uiFont
  const codeFont=CODE_FONTS.some(f=>f.id===src.codeFont)?src.codeFont:DEFAULT_TYPO.codeFont
  const uiScale=Math.min(130,Math.max(85,Math.round((Number(src.uiScale)||100)/5)*5))
  const uiWeight=VALID_UI_WEIGHTS.has(Number(src.uiWeight))?Number(src.uiWeight):DEFAULT_TYPO.uiWeight
  const codeWeight=VALID_CODE_WEIGHTS.has(Number(src.codeWeight))?Number(src.codeWeight):DEFAULT_TYPO.codeWeight
  const customFont=sanitizeFontName(src.customFont)
  const applyTrans=Boolean(src.applyTrans)
  return {uiFont,customFont,uiScale,uiWeight,codeFont,codeWeight,applyTrans}
}

export function isDefaultTypography(cfg){
  return cfg.uiFont==='default'&&!cfg.customFont&&cfg.uiScale===100&&cfg.uiWeight===400&&
    cfg.codeFont==='default'&&cfg.codeWeight===400&&!cfg.applyTrans
}

export function resolveStacks(cfg){
  const uiEntry=UI_FONTS.find(f=>f.id===cfg.uiFont)||UI_FONTS[0]
  const uiStack=cfg.uiFont==='custom'&&cfg.customFont
    ?`"${cfg.customFont}", "Noto Sans SC", "Microsoft YaHei UI", system-ui, sans-serif`
    :(uiEntry.stack||UI_FONTS[0].stack)
  const codeEntry=CODE_FONTS.find(f=>f.id===cfg.codeFont)||CODE_FONTS[0]
  return {uiStack,codeStack:codeEntry.stack,variableUi:uiEntry.variable}
}

export function loadTypography(){
  try{
    const text=localStorage.getItem(TYPO_KEY)
    return text?normalizeTypography(JSON.parse(text)):{...DEFAULT_TYPO}
  }catch{
    return {...DEFAULT_TYPO}
  }
}

export function applyTypography(input){
  const cfg=normalizeTypography(input)
  const root=document.documentElement
  const {uiStack,codeStack,variableUi}=resolveStacks(cfg)
  const custom=!isDefaultTypography(cfg)

  if(custom){
    root.dataset.typoCustom='1'
    root.style.setProperty('--font-sans',uiStack)
    root.style.setProperty('--font-display',uiStack)
    root.style.setProperty('--font-mono',codeStack)
  }else{
    delete root.dataset.typoCustom
    root.style.removeProperty('--font-sans')
    root.style.removeProperty('--font-display')
    root.style.removeProperty('--font-mono')
  }

  root.style.setProperty('--text-scale',String(cfg.uiScale/100))
  if(cfg.uiScale!==100)root.dataset.typoScaled='1'
  else delete root.dataset.typoScaled

  root.style.setProperty('--ui-weight',String(cfg.uiWeight))
  root.style.setProperty('--ui-strong-weight',String(cfg.uiWeight>=500?700:600))
  if(cfg.uiWeight!==400)root.dataset.typoWeight=String(cfg.uiWeight)
  else delete root.dataset.typoWeight

  // Allow CSS weight synthesis when user selects thicker weights on non-variable Windows CJK fonts.
  if(!variableUi&&cfg.uiWeight>=450)root.dataset.typoSynth='1'
  else delete root.dataset.typoSynth
  if(!variableUi&&(cfg.uiWeight===450||cfg.uiWeight===500))root.dataset.typoSynthMid=String(cfg.uiWeight)
  else delete root.dataset.typoSynthMid

  root.style.setProperty('--code-weight',String(cfg.codeWeight))
  if(cfg.codeWeight!==400)root.dataset.typoCodeWeight=String(cfg.codeWeight)
  else delete root.dataset.typoCodeWeight

  if(cfg.applyTrans)root.style.setProperty('--trans-font',uiStack)
  else root.style.removeProperty('--trans-font')

  return cfg
}

export function saveTypography(next){
  const cfg=applyTypography(next)
  try{
    if(isDefaultTypography(cfg))localStorage.removeItem(TYPO_KEY)
    else localStorage.setItem(TYPO_KEY,JSON.stringify(cfg))
  }catch{
    // Ignore storage quota or private-mode restrictions; in-memory state still updates live.
  }
  window.dispatchEvent(new CustomEvent(TYPO_EVENT,{detail:cfg}))
  return cfg
}

export function useTypography(){
  const [typo,setTypo]=useState(()=>loadTypography())
  useEffect(()=>{
    const sync=e=>setTypo(normalizeTypography(e.detail||loadTypography()))
    const onStorage=e=>{if(e.key===TYPO_KEY)setTypo(applyTypography(loadTypography()))}
    window.addEventListener(TYPO_EVENT,sync)
    window.addEventListener('storage',onStorage)
    return()=>{
      window.removeEventListener(TYPO_EVENT,sync)
      window.removeEventListener('storage',onStorage)
    }
  },[])
  const update=patch=>setTypo(prev=>saveTypography({...prev,...patch}))
  const reset=()=>setTypo(saveTypography(DEFAULT_TYPO))
  return {typo,update,reset,isCustom:!isDefaultTypography(typo)}
}
