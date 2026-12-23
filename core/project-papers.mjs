import {basename} from 'node:path'
import {manuscript} from './paths.mjs'

// Optional starter PDF. Never search a user's other project folders.
export const files=manuscript?{DEMOBOOK:manuscript}:{}
export const own=manuscript?[{
  key:'DEMOBOOK',title:basename(manuscript,'.pdf'),authors:'',date:'',venue:'本机选读',abstract:'',
  collections:[],tags:['选读'],pdfs:[{key:'DEMOBOOK',title:'选读材料'}],local:true
}]:[]
