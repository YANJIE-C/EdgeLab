// Build a new, public-candidate SOURCE tree only. Never copy a workspace or use git add .
import {mkdirSync,mkdtempSync,readFileSync,lstatSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const root=fileURLToPath(new URL('../',import.meta.url))
const files=new Map()
function source(path){
  let dir=root
  for(const part of path.split('/')){
    if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$|^\.gitignore$/.test(part))throw Error('Unsafe source filename')
    dir=join(dir,part)
    if(lstatSync(dir).isSymbolicLink())throw Error('Link rejected in '+path)
  }
  const st=lstatSync(dir)
  if(!st.isFile()||st.size>900000||st.nlink!==1)throw Error('Unexpected file '+path)
  return new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(dir)).replaceAll('\r\n','\n')
}
function add(path,content=source(path)){
  if(files.has(path)||/^\W{2}|(?:^|\/)(?:\.\.|\.local|dist|practice|node_modules|models)(?:\/|$)/.test(path))throw Error('Unexpected destination '+path)
  const scrub=content.replaceAll('127.0.0.1','loopback')
  const privatePattern=/\0|[A-Z]:[\\/]+(?:Users|Work)[\\/]+|\/(?:home|Users)\/[A-Za-z][A-Za-z0-9_]+\/|(?:[0-9]{1,3}\.){3}[0-9]{1,3}(?!\d)|(?:ssh-|BEGIN [A-Z ]*PRIVATE KEY)|(?:\bgh[pousr]_|sk-proj-)[a-z0-9_-]{12,}|SENSORLAB|私人资料|未公开研究|论文草稿|私人项目|本机连接配置|4070\s*(?:super|ti)|\bL20\b|thread_index|project_replay/i
  const hit=privatePattern.exec(scrub)
  if(hit)throw Error('Review '+path+' line '+scrub.slice(0,hit.index).split('\n').length+' before distribution')
  files.set(path,content.trimEnd()+'\n')
}
const manifest=JSON.parse(source('package.json'))
const version=manifest.version
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid version')
add('package.json',JSON.stringify({
  name:'edgelab-open',version,type:'module',private:true,engines:{node:'>=22'},
  scripts:{build:'node tools/build.mjs',start:'node server.mjs',test:'node tests/check.mjs && node tests/bridge.mjs',lint:'eslint src core tools tests server.mjs offline/worker.mjs --max-warnings 0'},
  dependencies:manifest.dependencies,devDependencies:manifest.devDependencies,
},null,2))
add('.gitignore',source('.gitignore')+'\n.env\n.env.*\n*.pdf\n*.zip\n*.sqlite*\n.edgelab-zotero/\n.vscode/\n.DS_Store\n*.key\n*.pem\n')
for(const f of ['pnpm-lock.yaml','eslint.config.mjs','tools/build.mjs','tools/build-bridge.ps1','tools/backup.ps1','bridge/manifest.json','bridge/bootstrap.js','tests/bridge.mjs','offline/package.json','offline/pnpm-lock.yaml','offline/worker.mjs','offline/fetch_model.py'])add(f)
for(const name of 'Annotations.jsx LibraryDialogs.jsx CodeLibrary.jsx CodeDialogs.jsx PaperReader.jsx Translation.jsx Glossary.jsx PdfView.jsx contexts.jsx usePreference.js shared.jsx useFiles.js useJournal.js styles/tokens.css base.css workbench.css pages.css adaptive.css library.css files.css mark.svg'.split(' '))add('src/'+name)
add('src/Library.jsx',source('src/Library.jsx').replace('TMC 选读','选读指南'))
add('src/Editor.jsx',source('src/Editor.jsx').replace('SENSORLAB 代码阅读器','源码阅读器'))
add('src/index.html',source('src/index.html').replace(/<title>[^<]+<\/title>/,'<title>EdgeLab Open · 论文与代码</title>'))
for(const name of 'compiler worker http files preferences zotero shelf bridge translate'.split(' '))add('core/'+name+'.mjs')
add('core/project-papers.mjs','export const own=[]\nexport const files={}\n')
for(const file of ['src/app.jsx','src/open.css','core/paths.mjs','core/store.mjs','core/vscode.mjs','server.mjs','tests/check.mjs','README.md','PUBLISHING.md'])add(file,source('open/'+file.split('/').at(-1)))
const releases=join(root,'build.tmp')
mkdirSync(releases,{recursive:true})
if(lstatSync(releases).isSymbolicLink())throw Error('Unsafe output')
const target=mkdtempSync(join(releases,'EdgeLab-Open-'+version+'-preview-'))
function write(path,content){
  const f=join(target,path)
  mkdirSync(dirname(f),{recursive:true})
  writeFileSync(f,content,{flag:'wx'})
}
const hashes=[]
for(const [path,content] of [...files].sort()){
  write(path,content)
  hashes.push(createHash('sha256').update(content).digest('hex')+'  '+path)
}
write('SHA256SUMS',hashes.join('\n')+'\n')
console.log(target)
