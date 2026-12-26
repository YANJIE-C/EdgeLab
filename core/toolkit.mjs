import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {root,childEnv,python} from './paths.mjs'
import {capture} from './child.mjs'
import {runFile} from './compiler.mjs'
import {demos} from '../content/toolkit-demos.mjs'
import {projectFiles} from '../content/toolkit-package.mjs'

const extraPython=join(root,'.local','tools','toolkit',...(process.platform==='win32'?['Scripts','python.exe']:['bin','python']))
const zipper=`import base64, io, json, sys, zipfile
out = io.BytesIO()
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for name, text in json.load(sys.stdin).items():
        z.writestr("edge_toolkit/" + name, text.encode("utf-8"))
print(base64.b64encode(out.getvalue()).decode("ascii"))`
let active=false

// Execution is limited to checked-in fixtures selected by a known ID. Neither
// draft code, command options, file names nor paths come from the requester.
export async function runToolkit(key,archive,runtime,signal){
  if(runtime.disabled||process.env.EDGELAB_TEAM_PREVIEW==='1'||process.env.EDGELAB_NO_RUNNER==='1'){
    throw Error('此环境已关闭本机运行，仍可练习并查看源码。')
  }
  if(!archive&&(typeof key!=='string'||!Object.hasOwn(demos,key)))throw Error('没有这份示例。')
  if(active)throw Error('上一份示例还在运行。请等待完成后再试。')
  active=true
  try{
    const demo=archive?null:demos[key]
    if(demo?.engine==='cpp'){
      const r=await runFile(demo.source,'')
      if(r.status!=='ok')throw Error(r.hint||'本机 C++ 示例运行失败，请重试。')
      return {ok:true,output:r.output.trim()}
    }
    const extra=process.env.EDGELAB_TOOLKIT_PYTHON||extraPython
    const exe=archive?(runtime.available?runtime.path:python):demo.engine==='extra'?extra:runtime.path
    if(!exe||!existsSync(exe)){
      return {ok:false,message:archive?'打包需要本机 Python。可以单独下载每节源码。':
        demo.engine==='extra'?'还未配置脚手架示例环境。可下载工程，按 README 的环境步骤运行。':
        '还未配置 PyTorch 环境。可从分步课的「联调与下载」查看准备步骤。'}
    }
    const env=childEnv()
    for(const k of Object.keys(env))if(/^UV_|^VIRTUAL_ENV$/i.test(k))delete env[k]
    Object.assign(env,{CUDA_VISIBLE_DEVICES:'',OMP_NUM_THREADS:'1',MKL_NUM_THREADS:'1',OPENBLAS_NUM_THREADS:'1'})
    const args=['-I','-B','-X','utf8',...(archive?['-c',zipper]:['-'])]
    const body=archive?JSON.stringify(projectFiles()):demo.source
    const r=await capture(exe,args,body,{timeout:60000,limit:160000,env,signal})
    const output=r.output.trim()
    if(r.code||!output){
      if(archive)throw Error('示例工程打包失败。仍可逐节保存源文件。')
      return {ok:false,message:'示例没有通过自检。请检查依赖版本，或下载工程在本机终端复现。'}
    }
    if(archive)return {ok:true,zip:output}
    const warning=r.err.replaceAll('\0','').includes('Unknown CPU vendor')?'ONNX Runtime 未识别本机 CPU 厂商。本例只检查计算结果。':''
    return {ok:true,output,warning}
  }finally{active=false}
}
