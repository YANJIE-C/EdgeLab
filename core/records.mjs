import {existsSync,readdirSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {home} from './paths.mjs'
import {atomic,digest,read} from './store.mjs'
import {checkedForm,evaluate} from '../content/measure.mjs'

const folder=join(home,'measurements')
const name=/^\d{13}-[a-f0-9]{12}$/
export function getRecord(id){
  if(typeof id!=='string'||!name.test(id))throw Error('无法识别实验编号。')
  const file=join(folder,id+'.json')
  if(!existsSync(file))throw Error('没有找到这份实验记录。')
  const {form,at}=JSON.parse(read(file))
  return {id,at,form:checkedForm(form)}
}
export function listRecords(){
  if(!existsSync(folder))return {items:[],count:0,broken:0}
  const ids=readdirSync(folder).filter(f=>f.endsWith('.json')&&name.test(f.slice(0,-5))).sort().reverse()
  const items=[]
  let broken=0
  for(const file of ids.slice(0,50)){
    try{
      const {id,at,form}=getRecord(file.slice(0,-5))
      const {a,b,diffs}=evaluate(form)
      items.push({id,at,platform:form.platform,method:form.method,unit:form.unit,n:[a.n,b.n],p50:diffs.p50,p95:diffs.p95})
    }catch{broken++}
  }
  return {items,count:ids.length,broken}
}
export function storeRecord(raw,legacy){
  const form=checkedForm(raw)
  const at=Number.isSafeInteger(legacy)&&legacy>1000000000000&&legacy<=Date.now()?legacy:Date.now()
  const id=at+'-'+digest(JSON.stringify(form)).slice(0,12)
  mkdirSync(folder,{recursive:true})
  const file=join(folder,id+'.json')
  if(!existsSync(file))atomic(file,JSON.stringify({at,form},null,2))
  return {id,...listRecords()}
}
