// Read-only handoff check. Compare the complete working tree with the fork
// point so uncommitted edits are considered but upstream changes are not.
import {execFileSync} from 'node:child_process'
import {lstatSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024})
const branch=git('branch','--show-current').trim()
const base=git('merge-base','HEAD','origin/main').trim()
const names=(...args)=>git(...args).split('\0').filter(Boolean)
const untracked=names('ls-files','--others','--exclude-standard','-z')
const changes=new Set([...names('diff','--name-only','--no-renames','-z',base),...untracked])
const outside=[...changes].filter(n=>!(/^(src\/|docs\/reviews\/|tests\/(?:.*-ui|.*layout|.*visual|panels|read)\.mjs$)/.test(n)))
function ids(s){return new Set([...s.matchAll(/data-testid\s*=\s*["']([a-zA-Z0-9_-]+)["']/g)].map(t=>t[1]))}
const from=ids(git('grep','-h','-E','data-testid',base,'--','src'))
const files=new Set([...names('ls-files','-z','--','src'),...untracked.filter(p=>p.startsWith('src/'))])
const now=new Set()
for(const p of files){
  if(!/\.[cm]?[jt]sx?$/.test(p))continue
  if(!lstatSync(p,{throwIfNoEntry:false})?.isFile())continue
  for(const k of ids(readFileSync(p,'utf8')))now.add(k)
}
const missing=[...from].filter(k=>!now.has(k))
const summary={branch,forkPoint:base.slice(0,12),filesChanged:changes.size,needsOwnerReview:outside,baselineSelectors:from.size,currentSelectors:now.size,missing}
console.log(JSON.stringify(summary,null,2))
if(branch!=='gemini/frontend'&&!branch.startsWith('gemini/'))console.log('当前目录不是 Gemini 分支，检查仅供维护者参考。')
if(outside.length||missing.length){
  console.error('请在交接中说明跨目录修改或选择器变更，先约定相应测试。')
  process.exitCode=1
}
