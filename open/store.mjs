import {existsSync,mkdirSync,readFileSync,copyFileSync,renameSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {home,practice} from './paths.mjs'

for(const dir of [home,practice])mkdirSync(dir,{recursive:true})
export const digest=s=>createHash('sha256').update(s,'utf8').digest('hex').slice(0,24)
export function atomic(file,string,backup=false){
  mkdirSync(dirname(file),{recursive:true})
  const tmp=file+'.'+randomUUID()+'.tmp'
  writeFileSync(tmp,string,{flag:'wx',encoding:'utf8',mode:0o600})
  if(backup&&existsSync(file))copyFileSync(file,file+'.bak')
  renameSync(tmp,file)
}
const file=join(home,'progress.json')
export const state=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{notes:{},noteMeta:{},pages:{},saved:[],settings:{}}
export const commit=()=>atomic(file,JSON.stringify(state,null,2),true)
