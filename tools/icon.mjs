import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {createRequire} from 'node:module'
import {root} from '../core/paths.mjs'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.EDGELAB_PLAYWRIGHT||join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
const browser=await chromium.launch({headless:true,executablePath:process.env.EDGELAB_EDGE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'})
const page=await browser.newPage()
const svg=readFileSync(join(root,'src/mark.svg'),'utf8').replace('<defs>','<rect x="0" y="0" width="48" height="48" rx="11" fill="#121e27"/><defs>').replace('<path d="M24 2','<g transform="translate(5.3,5.3) scale(.78)"><path d="M24 2').replace('</svg>','</g></svg>')
const sizes=[16,24,32,48,64,128,256],pictures=[]
for(const n of sizes){
  await page.setViewportSize({width:n,height:n})
  await page.setContent('<style>body{margin:0}svg{height:100%;width:100%}</style>'+svg)
  pictures.push(await page.screenshot({omitBackground:true}))
}
await browser.close()
const dir=Buffer.alloc(6+16*sizes.length)
dir.writeUInt16LE(1,2);dir.writeUInt16LE(sizes.length,4)
let offset=dir.length
sizes.forEach((n,i)=>{
  const j=6+16*i
  dir[j]=dir[j+1]=n%256
  dir.writeUInt16LE(1,j+4)
  dir.writeUInt16LE(32,j+6)
  dir.writeUInt32LE(pictures[i].length,j+8)
  dir.writeUInt32LE(offset,j+12)
  offset+=pictures[i].length
})
mkdirSync(join(root,'assets'),{recursive:true})
writeFileSync(join(root,'assets/EdgeLab.ico'),Buffer.concat([dir,...pictures]))
