// The compiler and the student's program both see virtual files only.
import {parentPort} from 'node:worker_threads'
import {runClang} from '@yowasp/clang'
import {WASI, OpenFile, File, ConsoleStdout} from '@bjorn3/browser_wasi_shim'

function harness(lesson) {
  let out = '\n#line 1 "tests.cpp"\nextern "C" double evaluate(int i) {\n switch(i){\n'
  for (const [i,test] of lesson.tests.entries()) {
    out += 'case '+i+': {\n'
    let args = test.args.map((v,j)=>{
      if(!Array.isArray(v)) return String(v)
      out += 'const double arg'+j+'[] = {'+(v.length?v.join(','):'0')+'};\n'
      return 'arg'+j
    })
    out += 'return static_cast<double>('+lesson.name+'('+args.join(',')+')); }\n'
  }
  return out+'}\n return 0;\n}\n'
}

let last
async function run({lesson,code,stdin}) {
  let err='', output='', bytes=0
  const practice = lesson.id==='playground'
  const source = practice ? code : code+(lesson.harness||'')+harness(lesson)
  const flags = practice?[]:[...(lesson.harness?['-Werror=return-stack-address']:[]),'-mexec-model=reactor','-Wl,--export=evaluate']
  const dec = new TextDecoder(), streamOut=new TextDecoder()
  const collect=b=>{ if(b && err.length<12000)err+=dec.decode(b,{stream:true}).slice(0,12000) }
  let compiled, t0=performance.now()
  try {
    if(last?.source===source && last.practice===practice) {
      compiled=last.compiled
      err=last.err
    } else {
      const files=await runClang(['clang++','-std=c++17','-fno-exceptions','-O1','-Wall','-Wno-unused-parameter',
        '-fno-color-diagnostics','-Werror=return-type','-ferror-limit=4','-Wl,--max-memory=67108864',
        ...flags, 'main.cpp','-o','user.wasm'],{'main.cpp':source},
        {fetchProgress:()=>{},stderr:collect,stdout:collect})
      compiled=await WebAssembly.compile(files['user.wasm'])
      last={source,practice,compiled,err}
    }
  } catch(e) {
    return {status:'compile',raw:err||String(e).slice(0,600)}
  }
  const compileMs=Math.round(performance.now()-t0)
  parentPort.postMessage({phase:'execute'})
  function write(b) {
    bytes+=b.length
    if(bytes>32000)throw Error('输出超过 32 KB，请检查循环或缩短输出。')
    output+=streamOut.decode(b,{stream:true})
  }
  try {
    const fds=[new OpenFile(new File(new TextEncoder().encode(stdin||''))),new ConsoleStdout(write),new ConsoleStdout(write)]
    const wasi=new WASI(['exercise'],[],fds,{debug:false})
    const instance=new WebAssembly.Instance(compiled,{wasi_snapshot_preview1:wasi.wasiImport})
    if(practice){
      const exitCode=wasi.start(instance)
      return {status:exitCode?'runtime':'ok',exitCode,output:output+streamOut.decode(),raw:err,compileMs}
    }
    wasi.initialize(instance)
    const values=lesson.tests.map((t,i)=>instance.exports.evaluate(i))
    return {status:'checked',values,output:output+streamOut.decode(),raw:err,compileMs}
  } catch(e) {
    return {status:'runtime',raw:String(e.message||e).slice(0,256),output,compileMs}
  }
}
parentPort.on('message',async job=>{
  try { parentPort.postMessage(await run(job)) }
  catch(e){parentPort.postMessage({status:'runtime',raw:String(e).slice(0,160)})}
})
