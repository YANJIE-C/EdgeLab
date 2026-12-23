import {homedir} from 'node:os'
import {join} from 'node:path'
import {readFileSync,lstatSync,writeFileSync,unlinkSync} from 'node:fs'
import {randomBytes} from 'node:crypto'

const custom = Number(process.env.EDGELAB_ZOTERO_PORT)
export const port = Number.isInteger(custom) && custom >= 1024 && custom < 65536 ? custom : 23119
export const loopback = 'http://127.0.0.1:' + port
const allowed = new Set(['status','trash','translate','pdf2zh','collectionAdd','collectionEdit','collectionTrash','collectionRestore','assign','itemAdd','itemEdit','itemTrash','itemRestore'])
const isolated = !!process.env.EDGELAB_HOME && !(port >= 23180 && port <= 23199)
export async function zoteroCommand(p) {return invoke(p)}
async function invoke(p,staged=false) {
  if(process.env.EDGELAB_TEAM_PREVIEW==='1')throw Error('协作预览已禁用外部文库。')
  if (!allowed.has(p.op) && !(staged && p.op==='importPDF')) throw Error('不支持此 Zotero 操作。')
  if (!['status','trash'].includes(p.op) && p.confirmed !== true) throw Error('请先确认本次操作。')
  const offline = '未连接 EdgeLab for Zotero。请打开 Zotero，启用本地 API 和桥接插件后刷新。'
  if (isolated) throw Error('隔离模式下已关闭个人文库的桥接操作。')
  let token
  try {
    token = JSON.parse(readFileSync(join(homedir(),'.edgelab-zotero','bridge-'+port+'.json'),'utf8')).token
    if (!/^[a-f0-9]{64}$/i.test(token)) throw Error()
  } catch {throw Error(offline)}
  let reply
  try {
    const r = await fetch(loopback+'/edgelab/v1',{
      method:'POST', redirect:'error', headers:{'Content-Type':'application/json','X-EdgeLab-Bridge':token},
      body:JSON.stringify(p), signal:AbortSignal.timeout(p.op === 'translate'?75000:p.op === 'importPDF'?90000:p.op === 'status'?3500:18000)
    })
    reply = await r.json()
  } catch(e) {
    throw Error(e.name === 'TimeoutError'?'Zotero 响应超时。操作可能已提交，请先刷新核对，避免重复。':offline)
  }
  if (!reply?.ok) throw Error(reply?.error || offline)
  return reply.result
}
export async function bridgeStatus(){
  try {return {...await zoteroCommand({op:'status'}),connected:true}}
  catch {return {connected:false}}
}

export async function importZotero(bytes,{name,owner,ownerVersion,parent,parentRev,confirmed}){
  if (isolated||confirmed!==true) throw Error('请确认将文件复制到 Zotero。')
  if (!(await bridgeStatus()).importPDF) throw Error('请启用支持文件导入的 EdgeLab for Zotero 插件。')
  if (!Buffer.isBuffer(bytes)||bytes.length>134217728||!bytes.subarray(0,1024).includes('%PDF-'))throw Error('PDF 文件无效。')
  const dir=join(homedir(),'.edgelab-zotero')
  if(lstatSync(dir).isSymbolicLink())throw Error('临时目录不可用。')
  const stage=randomBytes(24).toString('hex')
  const file=join(dir,'pdf-'+stage+'.pdf')
  writeFileSync(file,bytes,{mode:0o600,flag:'wx'})
  try{
    return await invoke({op:'importPDF',name,owner,ownerVersion,parent,parentRev,confirmed:true,stage},true)
  }finally{
    try{unlinkSync(file)}catch{}
  }
}
