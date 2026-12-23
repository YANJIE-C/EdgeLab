import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {homedir} from 'node:os'
import {existsSync,readdirSync} from 'node:fs'

export const root=fileURLToPath(new URL('../',import.meta.url))
export const home=resolve(process.env.EDGELAB_HOME||join(root,'.local'))
export const practice=process.env.EDGELAB_HOME?join(home,'practice'):join(root,'practice')
const env=process.env, user=homedir(), deps=join(user,'.cache/codex-runtimes/codex-primary-runtime/dependencies')
function which(...paths){return paths.filter(Boolean).find(p=>existsSync(p))}
export const python=which(env.EDGELAB_PYTHON,join(deps,'python/python.exe'))
export const shell=which(env.EDGELAB_PWSH,join(deps,'native/powershell/pwsh.exe'),'C:/Program Files/PowerShell/7/pwsh.exe')
export const vscode=which(env.EDGELAB_VSCODE,join(env.LOCALAPPDATA||user,'Programs/Microsoft VS Code/Code.exe'),'C:/Program Files/Microsoft VS Code/Code.exe')
export const zotero=which(env.EDGELAB_ZOTERO,'C:/Program Files/Zotero/zotero.exe','C:/Program Files (x86)/Zotero/zotero.exe')
export const manuscript=which(env.EDGELAB_PAPER)
const ext=join(user,'.vscode/extensions')
export const codex=which(env.EDGELAB_CODEX,...(existsSync(ext)?readdirSync(ext):[]).filter(n=>n.startsWith('openai.chatgpt-')).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true})).map(n=>join(ext,n,'bin/windows-x86_64/codex.exe')))
export function childEnv(){
  const p={...env}
  for(const key of Object.keys(p))if(/^ELECTRON_RUN_AS_NODE|^CODEX_THREAD|^CODEX_APP_SERVER|^CODEX_INTERNAL|^OPENAI_API_KEY|^CODEX_API_KEY|^NODE_OPTIONS/i.test(key))delete p[key]
  return p
}
