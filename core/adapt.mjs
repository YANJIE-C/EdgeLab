import {includeExamples} from './examples.mjs'
import {version,extend,extraCase} from '../content/lessons.mjs'

const key=v=>JSON.stringify(v)
// Stored projections of previous inputs never include code or a nested history.
function memories(lesson,progress){
  if(progress?.recall?.version!==version||progress.recall.signature!==lesson.signature)return []
  return progress.recall.items.filter(m=>m.args.length===lesson.params.length&&
    (m.variant||lesson.tests.some(t=>key(t.args)===key(m.args)&&m.expected===t.expected)))
}
export function rememberFailures(lesson,p,result,now){
  const wrong=result.cases?.filter(t=>!t.pass)
  if(!wrong?.length)return
  const found=[wrong[0],wrong.find(t=>t.variant&&t!==wrong[0])].filter(Boolean)
  const items=memories(lesson,p)
  for(const t of found.reverse()){
    const hit=items.findIndex(m=>key(m.args)===key(t.args))
    if(hit>=0)items.splice(hit,1)
    items.unshift({args:t.args,expected:t.expected,actual:t.actual,at:now,variant:!!t.variant})
  }
  p.recall={version,signature:lesson.signature,items:items.slice(0,3)}
}

export function personalized(lesson,p,seed){
  const active=extend(lesson,seed,p.cleared?1+p.interval:0)
  for(const old of memories(lesson,p)){
    const i=active.tests.findIndex(t=>key(t.args)===key(old.args))
    const replay={at:old.at,actual:old.actual}
    if(i>=0)active.tests[i]={...active.tests[i],replay}
    else active.tests.push({args:old.args,expected:old.expected,hidden:true,variant:true,replay})
  }
  return includeExamples(active,p)
}
export function newQuiz(lesson,p,seed){
  const level=p?.cleared?1+p.interval:0
  const base=memories(lesson,p)[0]
  const gen=n=>extraCase(lesson.id,n,level)
  if(!base)return gen(seed)||lesson.tests[seed%lesson.tests.length]
  // Only propose valid combinations. No arbitrary changes to array lengths or masks.
  const pool=new Map()
  for(const next of [...Array.from({length:48},(_,i)=>gen(seed+i*2654435761)),...lesson.tests]){
    if(!next)continue
    const changed=next.args.flatMap((v,i)=>key(v)===key(base.args[i])?[]:[i])
    if(changed.length)pool.set(key(next.args),{...next,relatedTo:{args:base.args,expected:base.expected,changed}})
  }
  const options=[...pool.values()]
  if(!options.length)return lesson.tests[seed%lesson.tests.length]
  const n=Math.min(...options.map(o=>o.relatedTo.changed.length))
  const closest=options.filter(o=>o.relatedTo.changed.length===n)
  return closest[seed%closest.length]
}
