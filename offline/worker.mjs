import {parentPort} from 'node:worker_threads'
import {fileURLToPath} from 'node:url'

// No fetch, hub downloads, remote custom code, or usage reports from the translator.
globalThis.fetch=async()=>{throw Error('Network unavailable in offline translator')}
const {pipeline,env}=await import('@huggingface/transformers')
env.allowRemoteModels=false
env.allowLocalModels=true
env.localModelPath=fileURLToPath(new URL('./models/',import.meta.url))
env.useFSCache=false
const translate=await pipeline('translation','opus-mt-en-zh',{
  device:'cpu',dtype:'q8',local_files_only:true,
  session_options:{intraOpNumThreads:3,interOpNumThreads:1}
})

function split(text) {
  const segments=[]
  for(const paragraph of text.split(/\n\s*\n/)) {
    const s=paragraph.replace(/([a-z])-\s*\n\s*([a-z])/g,'$1$2').replace(/\s+/g,' ').trim()
    let carry=''
    for(const sentence of s.split(/(?<=[.?!])\s+(?=[A-Z0-9])/)){
      if(carry.length+sentence.length>360&&carry){segments.push(carry);carry=''}
      for(const word of sentence.split(' ')) {
        if(carry.length+word.length>360){if(carry)segments.push(carry);carry=''}
        if(word.length>360)throw Error('Long token')
        carry+=(carry?' ':'')+word
      }
    }
    if(carry)segments.push(carry)
  }
  return segments
}

parentPort.on('message',async text=>{
  try {
    const translated=[]
    for(const segment of split(text)) {
      const length=translate.tokenizer(segment).input_ids.dims.at(-1)
      if(length>380)throw Error('Long input')
      const [row]=await translate(segment,{num_beams:2,max_new_tokens:Math.min(395,Math.max(45,length*3+20)),no_repeat_ngram_size:6})
      if(!row?.translation_text?.trim())throw Error('Empty translation')
      translated.push(row.translation_text.trim())
    }
    parentPort.postMessage({text:translated.join('\n')})
  } catch {parentPort.postMessage({error:'这段文字暂时无法在本机翻译，请缩短到一两句再试。'})}
})
