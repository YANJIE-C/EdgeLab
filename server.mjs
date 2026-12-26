import {engineeringDemos} from './content/engineering-demos.mjs'
import {runFile} from './core/compiler.mjs'
import {readPlacement,placementRequest} from './core/placement.mjs'
import {settingsPatch} from './core/preferences.mjs'
import {listen} from './core/http.mjs'
import {randomBytes} from 'node:crypto'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {codex,vscode,zotero,manuscript,home} from './core/paths.mjs'
import {state,progress,commit,summary,codeState,fileOf,history,saveFile,reveal,beginReview,finishReview,saveResult,checkpoint,atomic,digest} from './core/store.mjs'
import {refresh,removePersonal} from './core/catalog.mjs'
import {lookup,free,publicLessons,units,version} from './content/lessons.mjs'
import {publicCpp,cppUnits,demoCase} from './content/cpp.mjs'
import {personalized,newQuiz} from './core/adapt.mjs'
import {customExample,keepExample,suiteId} from './core/examples.mjs'
import {judge} from './core/judge.mjs'
import {experiment} from './core/cpp-lab.mjs'
import {validateGpu,deviceCode,bridge,stations,enabled} from './core/gpu.mjs'
import {materials} from './core/materials.mjs'
import {getRecord,listRecords,storeRecord} from './core/records.mjs'
import {openVS,ensureWorkspace,workspace,updatePending,listExtensions,installExtension,uninstallExtension} from './core/vscode.mjs'
import {listHosts,listTree,readTargetFile,writeTargetFile,makeTargetDir,pickLocalDir,execCommand,installSshKey} from './core/runner.mjs'
import {configureDesktopOps,getOpsResourceStatus,pickDesktopOpsPath,runOpsAction} from './core/desktopOps.mjs'
import {offlineAvailable,localTranslation} from './core/translate.mjs'
import {codeFiles} from './core/files.mjs'
import {papers,openPaper,organize,paperAnnotations} from './core/zotero.mjs'
import {openApp} from './core/child.mjs'
import {reply} from './core/coach.mjs'
import {mentorStatus} from './core/mentor-status.mjs'
import {mentorStore} from './core/mentor-store.mjs'
import {paperXray} from './core/paper-xray.mjs'
import {scaffold} from './core/scaffold.mjs'
import {draft,accept} from './core/author.mjs'
import {createDesktopShortcut} from './core/shortcut.mjs'
import {handleProjectMemory} from './core/project-memory.mjs'

const port=Number(process.env.EDGELAB_PORT||17640)

const release='1.4.0',spaceId=digest(home)
const stamp=value=>value?digest(value):null
function saveText(p,isInput=false){
  const key=p.key,value=p.value
  requireIt((isInput||notePattern.test(key))&&typeof value==='string'&&value.length<=(isInput?12000:24000),'请缩短要保存的文本。')
  const current=(isInput?state.input:state.notes[key])||''
  if('base' in p&&p.base!==stamp(current)&&value!==current)return {conflict:true,value:current,rev:stamp(current)}
  if(isInput)state.input=value
  else{
    state.noteMeta??={}
    if(value){
      state.notes[key]=value
      const meta=state.noteMeta[key]??={}
      if(typeof p.meta?.title==='string')meta.title=p.meta.title.trim().slice(0,440)
      meta.at=Date.now()
    }else{delete state.notes[key];delete state.noteMeta[key]}
  }
  commit()
  return {ok:true,rev:stamp(value)}
}

const teamPreview=process.env.EDGELAB_TEAM_PREVIEW==='1'
const content=materials()
let catalog=refresh()
ensureWorkspace()
const requireIt=(val,msg='请求参数不正确。')=>{if(!val)throw Error(msg)}
function catalogInfo(){
  return {lessons:publicLessons(),cpp:publicCpp(),cppUnits,free,units,version,catalog}
}
const notePattern=/^(?:code|interview|paper|reading|plan|source|lab):[a-zA-Z0-9_-]{1,58}(?::[a-zA-Z0-9_-]{1,12})?$/
const fileKey=/^[A-Z0-9]{6,12}$/
async function api(action,p,signal,emit) {
  if(teamPreview&&(['mentor-send','coach','vs','vscode-extensions','vscode-extension-install','vscode-extension-uninstall','create-shortcut','exp-hosts','exp-tree','exp-read','exp-write','exp-mkdir','exp-pick-dir','exp-exec','exp-install-key','exp-ops-config','exp-ops-pick','exp-ops-status','exp-ops-action','delete-lesson','zotero','device','gpu'].includes(action)||
    action==='draft'&&p.mode==='codex'||action==='organize'&&p.scope!=='local')){
    throw Error('协作预览已隔离外部操作。请改用本机练习和示例材料。')
  }
  const l=lookup(p.id),r=!!p.review
  if(['lesson','save','history','check','hint','review','original','gpu','preview','quiz','try-example','keep-example'].includes(action)){
    requireIt(l,'课程已更新，请重新载入页面。')
    if(!['lesson','history','original','review','quiz'].includes(action))requireIt(!!state.progress[l.id]?.review===r,'练习已在其他窗口切换，请重新载入。')
  }
  switch(action){
    case 'mentor-status':return mentorStatus(p)
    case 'mentor-library':return mentorStore.library(p,signal)
    case 'mentor-send':return mentorStore.send(p,signal,emit)
    case 'paper-xray':return paperXray(p)
    case 'scaffold':return scaffold(p,signal)
    case 'project-memory':return handleProjectMemory(p)
    case 'create-shortcut':return createDesktopShortcut()
    case 'shutdown':{
      requireIt(p.stop===true)
      setTimeout(()=>{server.close(()=>process.exit(0))},180)
      return {ok:true}
    }
    case 'placement':return placementRequest(p)
    case 'init': return {placement:readPlacement(),...catalogInfo(),...summary(),...content,spaceId,release,noteMeta:state.noteMeta||{},noteRevs:Object.fromEntries(Object.entries(state.notes).map(([k,v])=>[k,stamp(v)])),input:state.input||'',inputRev:stamp(state.input),tags:state.tags||{},settings:settingsPatch(state.settings),notes:state.notes,saved:state.saved,pages:state.pages,stations,
      system:{teamPreview,vscode:!teamPreview&&!!vscode,workspace,updatePending:updatePending(vscode),codex:!teamPreview&&!!codex,zotero:!teamPreview&&!!zotero,manuscript:!!manuscript,nvrtc:!teamPreview&&enabled}}
    case 'refresh':catalog=refresh();return catalogInfo()
    case 'draft':return draft(p,signal)
    case 'accept':{const id=accept(p.key);catalog=refresh();return {id,...catalogInfo()}}
    case 'delete-lesson':{const res=removePersonal(p.id);catalog=refresh();return {...res,...catalogInfo()}}
    case 'lesson':return {...codeState(l,!!state.progress[l.id]?.review),...summary(),...(l===free?{input:state.input||''}:{})}
    case 'save':return saveFile(l,r,p.code,p.rev,!!p.manual)
    case 'history':return {versions:history(l,r)}
    case 'hint':requireIt(Number.isInteger(p.count)&&p.count>=0&&p.count<=l.tips.length);return reveal(l,p.count)
    case 'review':requireIt(l!==free);return beginReview(l)
    case 'original':return finishReview(l)
    case 'try-example':{
      const {code,rev}=codeState(l,r,false)
      requireIt(p.rev===rev,'练习有新的修改，请重新加载。')
      const row=customExample(l,p.args)
      const result=await judge({...l,exploring:true,tests:[row]},code)
      return {result,rev,example:row}
    }
    case 'keep-example':{
      requireIt(l!==free&&typeof p.add==='boolean')
      const t=progress(l.id)
      keepExample(l,t,p.args,p.add)
      commit()
      return summary()
    }
    case 'check': {
      const {code,rev}=codeState(l,r,false)
      requireIt(p.rev===rev,'文件刚刚发生变化，请先同步最新代码。')
      const suite=suiteId(state.progress[l.id])
      const active=l===free?l:personalized(l,progress(l.id),randomBytes(4).readUInt32LE())
      const result=await judge(active,code,p.stdin||'')
      if(l===free)result.inputRev=stamp(p.stdin||'')
      return {result,...saveResult(l,r,rev,result,Date.now(),suite)}
    }
    case 'cpp-lab':return experiment(p.id,p.picks)
    case 'engineering-run':{
      requireIt(typeof p.id==='string'&&Object.hasOwn(engineeringDemos,p.id)&&Object.keys(p).length===1,'请选择本课已有的对照程序。')
      const demo=engineeringDemos[p.id]
      const result=await runFile(demo.code,'')
      if(result.status!=='ok')throw Error(result.hint||'本机编译未完成，请稍后再试。')
      const output=result.output.trim()
      return {output,matched:output===demo.expected}
    }
    case 'cpp-demo':{
      requireIt(l?.cpp,'这节课没有独立演示。')
      const {source,lesson}=demoCase(l.id)
      const result=await judge(lesson,source)
      requireIt(result.status==='pass',result.hint||'演示运行失败，请刷新后重试。')
      return {value:result.cases[0].actual,ms:result.compileMs}
    }
    case 'decision':{
      requireIt(l?.cpp&&[1,3].includes(p.pick),'请选择本节课的一种方案。')
      const t=progress(l.id),old=t.decision,correct=p.pick===1
      t.decision={pick:p.pick,correct,attempts:(old?.attempts||0)+1,mistakes:(old?.mistakes||0)+Number(!correct),at:Date.now()}
      commit()
      return summary()
    }
    case 'quiz': {
      requireIt(l!==free)
      const seed=randomBytes(4).readUInt32LE()
      return newQuiz(l,state.progress[l.id],seed)
    }
    case 'settings':{
      const patch=settingsPatch(p)
      if(Object.entries(patch).some(([k,v])=>state.settings[k]!==v)){
        Object.assign(state.settings,patch)
        commit()
      }
      return settingsPatch(state.settings)
    }
    case 'note':return saveText(p)
    case 'input':return saveText(p,true)
    case 'tag':{
      requireIt(typeof p.key==='string'&&/^[a-z][a-z\d_]{1,45}$/.test(p.key)&&!Object.hasOwn(Object.prototype,p.key)&&['done','again'].includes(p.value))
      state.tags??={}
      state.tags[p.key]=p.value
      commit()
      return {ok:true}
    }
    case 'pin':{
      requireIt(fileKey.test(p.key))
      state.saved=state.saved.filter(k=>k!==p.key)
      if(p.value)state.saved.unshift(p.key)
      commit();return {saved:state.saved}
    }
    case 'page':{
      requireIt(fileKey.test(p.key)&&Number.isInteger(p.page)&&p.page>0&&p.page<50000)
      state.pages[p.key]=p.page
      commit();return {ok:true}
    }
    case 'snapshot':{
      const body=checkpoint()
      atomic(join(home,'学习记录.md'),body)
      return {body}
    }
    case 'vs':{
      requireIt(p.source||l)
      return openVS(l,!!state.progress[l?.id]?.review,p.line,!!p.source)
    }
    case 'vscode-extensions':return listExtensions()
    case 'vscode-extension-install':return installExtension(p.id,!!p.force)
    case 'vscode-extension-uninstall':return uninstallExtension(p.id)
    case 'exp-hosts':return listHosts()
    case 'exp-tree':return listTree(p)
    case 'exp-read':return readTargetFile(p)
    case 'exp-write':return writeTargetFile(p)
    case 'exp-mkdir':return makeTargetDir(p)
    case 'exp-pick-dir':return pickLocalDir(p)
    case 'exp-exec':return execCommand(p,signal,emit)
    case 'exp-install-key':return installSshKey(p)
    case 'exp-ops-config':return configureDesktopOps(p)
    case 'exp-ops-pick':return pickDesktopOpsPath()
    case 'exp-ops-status':return getOpsResourceStatus(p.stationId)
    case 'exp-ops-action':return runOpsAction(p)
    case 'zotero':return openApp(zotero)
    case 'papers':return {...await papers(!!p.force),offlineTranslator:offlineAvailable()}
    case 'translate-local':return localTranslation(p)
    case 'organize':return organize(p)
    case 'files':return codeFiles(p)
    case 'practice-copy':{
      requireIt(l)
      const review=!!state.progress[l.id]?.review
      return {code:existsSync(fileOf(l,review))?codeState(l,review,false).code:l.starter}
    }
    case 'paper':return openPaper(p.key)
    case 'paper-annotations':return paperAnnotations(p.key)
    case 'records':return listRecords()
    case 'store-record':return storeRecord(p.form,p.legacy)
    case 'get-record':return getRecord(p.key)
    case 'device':return bridge(p.station,{op:'status'})
    case 'preview':
    case 'gpu':{
      requireIt(l.gpu,'本课使用本地 C++17。')
      const {code,rev,result}=codeState(l,r)
      requireIt(p.rev===rev&&result?.status==='pass','请先在本地运行当前代码并通过测试。')
      if(action==='preview'){
        const {source,blocks,width}=deviceCode(l,code)
        return {source,blocks,width}
      }
      requireIt(stations.some(s=>s.id===p.station))
      const info=await validateGpu(p.station,l,code)
      if(info.ok && info.pass){
        const t=progress(l.id)
        t.gpu={at:info.at,name:info.name,count:info.cases.length,rev}
        commit()
      }
      return {device:info,...summary()}
    }
    case 'coach':return reply(p.prompt,signal)
    default:throw Error('功能未找到。')
  }
}
const server=listen({port,api,version,release,streaming:['mentor-send','exp-exec']})
