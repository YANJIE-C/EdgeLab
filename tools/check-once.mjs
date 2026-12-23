import {resolve} from 'node:path'
import {allLessons,free} from '../content/lessons.mjs'
import {personalized} from '../core/adapt.mjs'
import {fileOf,read,state} from '../core/store.mjs'
import {judge,closeCompiler} from '../core/judge.mjs'
import {refresh} from '../core/catalog.mjs'
refresh()
const file=resolve(process.argv[2]||'')
const l=[...allLessons(),free].find(t=>[false,true].some(review=>fileOf(t,review).toLowerCase()===file.toLowerCase()))
if(!l){
  console.error('请先打开 EdgeLab 生成的 .cpp 练习文件。')
  process.exit(2)
}
console.log('\nEdgeLab · '+l.title+'    C++17 / WASI\n')
try{
  const r=await judge(l===free?l:personalized(l,state.progress[l.id]||{},Date.now()>>>0),read(file))
  if(r.raw)console.log(r.raw.replaceAll('main.cpp',file))
  if(r.output)console.log(r.output)
  if(r.cases)for(const t of r.cases){
    console.log((t.pass?' ✓  ':' ×  ')+(t.replay?'[曾错] ':'')+(t.personal?'[自测] ':'')+l.name+'('+t.args.map(a=>JSON.stringify(a)).join(', ')+')    预期 '+t.expected+'    返回 '+(t.actual??'NaN'))
  }
  if(r.hint)console.log('\n'+r.hint)
  console.log('\n'+(['pass','ok'].includes(r.status)?'检查通过':'请检查上面的信息')+' · 在实训台点击运行测试记录进度。')
  if(!['pass','ok'].includes(r.status))process.exitCode=1
}finally{await closeCompiler()}
