import {acceptsPreference} from './core/preferences.mjs'
import {readFileSync} from 'node:fs'
import {home,zotero} from './core/paths.mjs'
import {listen} from './core/http.mjs'
import {digest,state,commit} from './core/store.mjs'
import {papers,openPaper,organize,paperAnnotations} from './core/zotero.mjs'
import {offlineAvailable,localTranslation} from './core/translate.mjs'
import {launchEditor,ensureWorkspace} from './core/vscode.mjs'
import {codeFiles} from './core/files.mjs'

const keyPattern=/^[A-Z0-9]{6,12}$/
const stamp=v=>v?digest(v):null
const release=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version
function requireIt(ok){if(!ok)throw Error('内容格式不正确，请刷新后重试。')}
function api(action,p){
  switch(action){
    case 'init':return {...state,spaceId:digest(home),release,noteRevs:Object.fromEntries(Object.entries(state.notes).map(([k,v])=>[k,stamp(v)]))}
    case 'files':return codeFiles(p)
    case 'papers':return papers(!!p.force).then(v=>({...v,offlineTranslator:offlineAvailable()}))
    case 'paper':return openPaper(p.key)
    case 'paper-annotations':return paperAnnotations(p.key)
    case 'organize':return organize(p)
    case 'translate-local':return localTranslation(p)
    case 'zotero':return launchEditor(zotero)
    case 'note':{
      requireIt(typeof p.key==='string'&&/^paper:[A-Z0-9]{6,12}:(?:index|\d{1,5})$/.test(p.key)&&typeof p.value==='string'&&p.value.length<=24000)
      const old=state.notes[p.key]||''
      if(p.base!==stamp(old)&&p.value!==old)return {conflict:true,value:old,rev:stamp(old)}
      if(p.value){
        state.notes[p.key]=p.value
        state.noteMeta[p.key]={title:String(p.meta?.title||'').slice(0,450),at:Date.now()}
      }else{delete state.notes[p.key];delete state.noteMeta[p.key]}
      commit();return {ok:true,rev:stamp(p.value)}
    }
    case 'pin':
      requireIt(keyPattern.test(p.key))
      state.saved=state.saved.filter(k=>k!==p.key)
      if(p.value)state.saved.unshift(p.key)
      commit();return {saved:state.saved}
    case 'page':
      requireIt(keyPattern.test(p.key)&&Number.isInteger(p.page)&&p.page>0&&p.page<50000)
      state.pages[p.key]=p.page;commit();return {ok:true}
    case 'settings':
      if(acceptsPreference('pdfFilter',p.pdfFilter))state.settings.pdfFilter=p.pdfFilter
      if(Number.isFinite(p.paperWidth))state.settings.paperWidth=Math.min(50,Math.max(25,p.paperWidth))
      if(typeof p.wrap==='boolean')state.settings.wrap=p.wrap
      if(Number.isInteger(p.font))state.settings.font=Math.max(12,Math.min(24,p.font))
      commit();return state.settings
    default:throw Error('未识别的操作。')
  }
}
ensureWorkspace()
listen({api,port:Number(process.env.EDGELAB_PORT||17439),version:release,release,app:'EdgeLab Open'})
