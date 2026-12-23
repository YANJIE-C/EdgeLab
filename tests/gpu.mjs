import {strict as assert} from 'node:assert'
import {library} from '../content/lessons.mjs'
import {deviceCode,compileCuda,bridge,validateGpu,stations} from '../core/gpu.mjs'
import {solve} from './solutions.mjs'

for (const l of library.filter(v=>v.gpu)) {
  const code=solve(l),device=deviceCode(l,code)
  assert.equal(device.blocks*device.width,device.tests.length)
  const ptx=await compileCuda(device.source)
  assert(ptx.includes('.entry edgelab('))
}
const l=library[0]
for (const body of ['for(;;){}','int* x;return *x;','return other();','return threadIdx.x;','int v=0;while(1)v++;return v;','#include <stdio.h>','return 0;} int f(){return 1;','return "no";','return (int) &blockId;']) {
  assert.throws(()=>deviceCode(l,l.signature+'{'+body+'}'))
}
console.log('16 local GPU compiles and scalar restrictions passed.')
const selected=process.argv.slice(2)
for(const target of stations.filter(v=>selected.includes(v.id))){
  const info=await bridge(target.id,{op:'status'})
  console.log(target.id,info.name,info.message||'ok',info.util,info.free)
  if(!info.ok||info.util>=20||info.free<8192)continue
  const report=await validateGpu(target.id,l,solve(l))
  console.log(report.name,report.pass,report.values?.length,report.message,report.error)
  if(report.ok){
    assert.deepEqual(report.values,Array.from({length:24},(_,i)=>i))
    assert.equal(report.pass,true)
  }
}
