import {startCards,placementVersion,validAnswers} from '../content/cpp-start.mjs'
import {state,commit} from './store.mjs'

export function readPlacement(){
  const data=state.placement
  if(data!==undefined&&(!data||data.version!==placementVersion||!Number.isSafeInteger(data.revision)||
    data.revision<1||!validAnswers(data.answers))){
    // A newer or unreadable record must never be overwritten by an old tab.
    return {unsupported:true,version:placementVersion,revision:0,answers:[],correct:0,gaps:[],at:null}
  }
  const {revision=0,answers=[],at=null}=data||{}
  const gaps=startCards.slice(0,answers.length).filter((c,i)=>answers[i]!==c.value).map(c=>c.id)
  return {version:placementVersion,revision,answers,at,correct:answers.length-gaps.length,
    gaps,complete:answers.length===startCards.length}
}

export function placementRequest(input){
  const current=readPlacement()
  if(input.op==='read')return {record:current}
  if(current.unsupported||input.version!==placementVersion)throw Error('小测版本不同。请保留现有进度，并刷新 EdgeLab。')
  if(!Number.isSafeInteger(input.base)||input.base<0)throw Error('缺少小测的有效修订号。')
  if(input.base!==current.revision)return {record:current,conflict:true}
  let answers
  switch(input.op){
    case 'append':
      if(input.index!==current.answers.length||current.complete)throw Error('题号与当前进度不一致。')
      answers=[...current.answers,input.value]
      break
    case 'import':
      if(current.revision!==0||!input.answers?.length)throw Error('已有本机进度或没有可导入的答案。')
      answers=input.answers
      break
    case 'reset':
      // Persist an empty revision so stale browser caches cannot resurrect a reset.
      answers=[]
      break
    default:throw Error('小测操作无法识别。')
  }
  if(!validAnswers(answers))throw Error('答案必须来自本题选项，也可以选择还不确定。')
  const old=state.placement
  state.placement={version:placementVersion,revision:current.revision+1,at:Date.now(),answers}
  try{commit()}catch(e){
    if(old===undefined)delete state.placement
    else state.placement=old
    throw e
  }
  return {record:readPlacement()}
}
