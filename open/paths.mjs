import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {homedir} from 'node:os'
import {existsSync} from 'node:fs'

export const root=fileURLToPath(new URL('../',import.meta.url))
export const home=resolve(process.env.EDGELAB_HOME||join(root,'.local'))
export const practice=process.env.EDGELAB_HOME?join(home,'practice'):join(root,'practice')
const env=process.env,local=env.LOCALAPPDATA||homedir(),programs=env.ProgramFiles||'C:/Program Files'
const first=(...paths)=>paths.find(p=>p&&existsSync(p))
export const vscode=first(env.EDGELAB_VSCODE,join(local,'Programs','Microsoft VS Code','Code.exe'),join(programs,'Microsoft VS Code','Code.exe'),'/usr/bin/code','/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code')
export const zotero=first(env.EDGELAB_ZOTERO,join(programs,'Zotero','zotero.exe'),'/Applications/Zotero.app/Contents/MacOS/zotero','/usr/bin/zotero')
export function childEnv(){
  const p={...env}
  for(const k of Object.keys(p))if(/^(?:ELECTRON_RUN_AS_NODE|NODE_OPTIONS|EDGELAB_|.+_API_KEY)/i.test(k))delete p[k]
  return p
}
