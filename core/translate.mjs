import {Worker} from 'node:worker_threads'
import {existsSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {root} from './paths.mjs'

const dir=join(root,'offline'),model=join(dir,'models','opus-mt-en-zh')
const files={
  'config.json':1503,'generation_config.json':293,'tokenizer.json':6380952,'tokenizer_config.json':282,
  'onnx/decoder_model_merged_quantized.onnx':60212804,'onnx/encoder_model_quantized.onnx':52899742
}
export function offlineAvailable(){
  try{
    return existsSync(join(dir,'worker.mjs'))&&existsSync(join(dir,'node_modules','@huggingface','transformers','package.json'))&&
      existsSync(join(model,'revision.txt'))&&Object.entries(files).every(([name,size])=>statSync(join(model,name)).size===size)
  }catch{return false}
}
let instance,job=false,timer
export async function closeTranslator(){
  clearTimeout(timer)
  const w=instance
  instance=null
  if(w)await w.terminate()
}
export async function localTranslation({text}) {
  if(typeof text!=='string'||!text.trim()||text.length>1600||text.includes('\0'))throw Error('请选取 1 至 1600 个字符的英文。')
  if(!offlineAvailable())throw Error('尚未安装离线英译中模型，请检查语言包。')
  if(job)throw Error('本机正在处理另一段翻译，请稍后再试。')
  clearTimeout(timer)
  job=true
  try{
    instance??=new Worker(new URL('../offline/worker.mjs',import.meta.url),{execArgv:[],env:{...Object.fromEntries(Object.entries(process.env).filter(([name])=>/^(SYSTEMROOT|WINDIR|TEMP|TMP|PATH|USERPROFILE|LOCALAPPDATA)$/i.test(name))),HF_HUB_OFFLINE:'1',HF_HUB_DISABLE_TELEMETRY:'1',TRANSFORMERS_OFFLINE:'1'}})
    const w=instance
    w.ref()
    return await new Promise((resolve,reject)=>{
      let done=false
      function finish(result,failed=false){
        if(done)return
        done=true
        clearTimeout(deadline)
        w.off('error',fail);w.off('exit',fail);w.off('message',finish)
        if(failed)closeTranslator()
        else {
          w.unref()
          timer=setTimeout(closeTranslator,180000)
          timer.unref()
        }
        if(result.error)reject(Error(result.error))
        else resolve({text:result.text})
      }
      function fail(){finish({error:'本机翻译组件无法启动，请检查离线语言包是否完整。'},true)}
      const deadline=setTimeout(()=>finish({error:'离线翻译用时过长，请缩短选段。'},true),85000)
      w.once('error',fail);w.once('exit',fail);w.once('message',finish)
      w.postMessage(text.trim())
    })
  }finally{job=false}
}
