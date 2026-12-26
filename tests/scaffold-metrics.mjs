import assert from 'node:assert/strict'
import {existsSync, mkdirSync, mkdtempSync, writeFileSync} from 'node:fs'
import {join, dirname} from 'node:path'
import {spawnSync} from 'node:child_process'
import {packCases} from '../content/pack-port.mjs'
import {root, childEnv, python} from '../core/paths.mjs'
import {FRAMEWORK_SCAFFOLDS as templates,OPTIMIZATION_LADDER as ladder} from '../src/heteroEngine.js'

const cpu=process.argv.includes('--cpu')
const env={...childEnv(),CUDA_VISIBLE_DEVICES:'',OMP_NUM_THREADS:'1',MKL_NUM_THREADS:'1',OPENBLAS_NUM_THREADS:'1'}
const runtime=cpu?env.EDGELAB_TORCH_PYTHON||join(root,'.local','tools','torch-cpu',...(process.platform==='win32'?['Scripts','python.exe']:['bin','python'])):python
const dir=join(root,'tests','output')
mkdirSync(dir,{recursive:true})
const cwd=mkdtempSync(join(dir,'teaching-'))
function execute(cmd,args){
  const r=spawnSync(cmd,args,{cwd,env,windowsHide:true,encoding:'utf8',timeout:120000})
  assert.equal(r.status,0,r.error?.message||r.stderr.slice(-800))
  return r.stdout
}
const py=args=>execute(runtime,['-I','-B','-X','utf8',...args])
const files=new Map(templates.flatMap(t=>t.files.map(f=>[f.path,f.content])))
for(const item of ladder)files.set(item.filename,item.starterCode)
for(const [name,body] of files){
  assert.match(name,/^[\w./-]+$/)
  assert.ok(!name.includes('..')&&!name.startsWith('/'))
  mkdirSync(dirname(join(cwd,name)),{recursive:true})
  writeFileSync(join(cwd,name),body)
}
const engine=files.get('deploy_trt/export_and_bench.sh')
assert.match(engine,/--noCudaGraph/)
assert.match(engine,/--noDataTransfers --useCudaGraph/)
assert.doesNotMatch(engine,/--fp16|--int8/)
assert.match(files.get('deploy_trt/export_onnx.py'),/np\.testing\.assert_allclose/)
assert.match(files.get('triton_ops/fused_rmsnorm_silu.py'),/torch\.testing\.assert_close/)
assert.match(files.get('cpp_cuda_app/src/main.cu'),/std::sort/)
assert.match(files.get('custom_ext/fused_scale.cu'),/CUDAGuard guard/)
for(const l of ladder){
  assert.doesNotMatch(l.starterCode,/ms \/ 200|P50: [0-9]/)
  assert.match(l.starterCode,/percentile/)
}
if(runtime)py(['-c','import ast, pathlib\nfor file in pathlib.Path(".").rglob("*.py"): ast.parse(file.read_text("utf8"))'])
const bash=process.platform==='win32'?'C:/Program Files/Git/bin/bash.exe':'/bin/bash'
if(existsSync(bash)){
  for(const f of files.keys())if(f.endsWith('.sh'))execute(bash,['--noprofile','--norc','-n',f])
  // Stub the CLI in-process. Exercise both sets of flags without a GPU.
  writeFileSync(join(cwd,'fake.onnx'),'test')
  for(const [help,on,off] of [
    ['--noCudaGraph --includeDataTransfers','--iterations=500','--iterations=500 --noCudaGraph'],
    ['--useCudaGraph --noDataTransfers','--iterations=500 --noDataTransfers --useCudaGraph','--iterations=500 --noDataTransfers']
  ]){
    const cmd='function trtexec() { if [[ $1 == --help ]]; then echo "'+help+'"; else echo "cmd $*"; fi; }\nsource deploy_trt/export_and_bench.sh fake.onnx'
    const steps=execute(bash,['--noprofile','--norc','-c',cmd]).trim().split(/\r?\n/).filter(s=>s.startsWith('cmd '))
    assert.equal(steps.length,4)
    assert.ok(steps[1].endsWith(off))
    assert.ok(steps[2].endsWith(on))
    assert.match(steps[3],/--exportProfile=/)
  }
}
if(cpu){
  console.log(py([join(root,'tests','run_probe.py'),JSON.stringify(packCases)]).trim().split('\n').at(-1))
  // These are this repo's static teaching templates. Never run submitted sources.
  const sizes=[['--M','16','--K','32','--runs','8'],['--B','1','--T','2','--D','8'],[],[]]
  const runs=ladder.map((row,i)=>[row.filename,...sizes[i]])
  for(const [i,argv] of runs.entries()){
    const output=py(argv)
    if(i<2){
      assert.match(output,/Device: cpu/)
      const value=key=>Number(output.match(new RegExp(key+': ([0-9.]+) ms'))?.[1])
      assert.ok(value('P50')>0&&value('P95')>=value('P50'),output)
    }else{
      assert.doesNotMatch(output,/P50:|Achieved_BW:|Speedup:/)
      assert.match(output,/Skipped: CUDA unavailable/)
    }
  }
  const report=py(['deploy_trt/export_onnx.py'])
  assert.match(report,/PyTorch vs ORT CPU .*max abs err/)
  console.log(report.trim().split('\n').at(-1))
}
console.log('Deployment templates | syntax, version flags, measurement boundaries',cpu?'and CPU demonstrations OK':'OK')
