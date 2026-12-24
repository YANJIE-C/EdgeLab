// EdgeLab environment diagnostic tool (npm run doctor [--json])
// Checks required core dependencies and optional ecosystem integrations
// (VS Code + extensions, Zotero + bridge XPI, Codex, Gemini agy, OpenSSH).
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {codex,home,root,vscode,zotero} from '../core/paths.mjs'
import {listExtensions} from '../core/vscode.mjs'
import {listHosts} from '../core/runner.mjs'

const asJson=process.argv.includes('--json')
const nodeMajor=Number(process.versions.node.split('.')[0])
const distReady=existsSync(join(root,'dist','app.js'))
const depsReady=existsSync(join(root,'node_modules','@yowasp','clang'))&&existsSync(join(root,'node_modules','monaco-editor'))
const zoteroXpi=join(root,'plugins','zotero','EdgeLab-for-Zotero-1.2.1.xpi')
const agyPath=process.env.EDGELAB_AGY||join(home,'tools','agy','agy.exe')
const agyReady=Boolean(agyPath&&existsSync(agyPath))

let zoteroOnline=false
try{
  const port=Number(process.env.EDGELAB_ZOTERO_PORT||23119)
  const res=await fetch(`http://127.0.0.1:${port}/connector/ping`,{signal:AbortSignal.timeout(1200)})
  zoteroOnline=res.ok
}catch{zoteroOnline=false}

let extInfo={installed:0,recommended:0,missing:[]}
try{
  const raw=JSON.parse(readFileSync(join(root,'.vscode','extensions.json'),'utf8'))
  const recs=(raw.recommendations||[]).map(x=>String(x).toLowerCase())
  extInfo.recommended=recs.length
  if(vscode){
    const data=await listExtensions()
    const have=new Set((data.extensions||[]).map(x=>String(x.id||'').toLowerCase()))
    extInfo.installed=recs.filter(id=>have.has(id)).length
    extInfo.missing=recs.filter(id=>!have.has(id))
  }else{
    extInfo.missing=recs
  }
}catch{/* ignore */}

let hostInfo={sshAvailable:false,hosts:[],desktopOps:{available:false,stations:[]}}
try{hostInfo=await listHosts()}catch{/* ignore */}

const report={
  platform:process.platform,
  node:{version:process.versions.node,ok:nodeMajor>=20},
  dependencies:{ok:depsReady},
  build:{ok:distReady},
  cppWasm:{ok:depsReady},
  optional:{
    vscode:{installed:Boolean(vscode),path:vscode||'',extensions:extInfo},
    zotero:{installed:Boolean(zotero),path:zotero||'',apiOnline:zoteroOnline,bundledXpi:existsSync(zoteroXpi)},
    codex:{installed:Boolean(codex),path:codex||''},
    geminiAgy:{installed:agyReady,path:agyReady?agyPath:''},
    ssh:{available:Boolean(hostInfo.sshAvailable),configHosts:(hostInfo.hosts||[]).length},
    desktopOps:{available:Boolean(hostInfo.desktopOps?.available),stations:(hostInfo.desktopOps?.stations||[]).length}
  }
}

if(asJson){
  console.log(JSON.stringify(report,null,2))
  process.exit(report.node.ok&&report.dependencies.ok?0:1)
}

const ok=v=>v?'[OK]  ':'[MISS]'
const opt=v=>v?'[ON]  ':'[OPT] '
console.log('\n=== EdgeLab 环境诊断 (npm run doctor) ===\n')
console.log('核心运行环境（零外置工具即可启动全部核心功能）：')
console.log(`  ${ok(report.node.ok)} Node.js ${report.node.version}（要求 >= 20）`)
console.log(`  ${ok(report.dependencies.ok)} 依赖与内置 C++17 WASM 编译器 (@yowasp/clang + Monaco)`)
console.log(`  ${ok(report.build.ok)} 前端构建产物 dist/app.js${report.build.ok?'':'  -> 运行 npm run build'}`)

console.log('\n可选生态增强（未安装不影响核心使用，按需一键接入）：')
console.log(`  ${opt(report.optional.vscode.installed)} VS Code${report.optional.vscode.installed?`（推荐插件 ${extInfo.installed}/${extInfo.recommended}）`:'（未装时自动使用内置 Monaco 编辑器）'}`)
if(report.optional.vscode.installed&&extInfo.missing.length){
  console.log(`         缺失插件：${extInfo.missing.join(', ')}`)
  console.log('         同步命令：pwsh -File plugins/vscode/install-extensions.ps1 或在 EdgeLab 设置中一键同步')
}
console.log(`  ${opt(report.optional.zotero.installed)} Zotero 7${report.optional.zotero.installed?(zoteroOnline?'（本地 API 已在线）':'（已安装，使用论文库时请启动 Zotero 并开启本地 API）'):'（未装时仍可使用本地书架与示例文库）'}`)
console.log(`         内置桥接插件：plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi ${report.optional.zotero.bundledXpi?'(就绪)':'(缺失)'}`)
console.log(`  ${opt(report.optional.codex.installed)} Codex CLI${report.optional.codex.installed?'（已检测到）':'（未装时可装 VS Code 插件 openai.chatgpt 或 Codex 桌面端）'}`)
console.log(`  ${opt(report.optional.geminiAgy.installed)} Gemini Antigravity CLI${report.optional.geminiAgy.installed?'（已就绪）':'（运行 powershell -File tools/install-agy.ps1 安装）'}`)
console.log(`  ${opt(report.optional.ssh.available)} OpenSSH 远程实验台${report.optional.ssh.available?`（可用，检测到 ${report.optional.ssh.configHosts} 个 ~/.ssh/config 别名）`:'（本机模式无需 SSH）'}`)
if(report.optional.desktopOps.available){
  console.log(`  [ON]   桌面运维集成（已发现 ${report.optional.desktopOps.stations} 台工作站）`)
}

console.log('\n启动命令：npm start  （或 Windows 双击 EdgeLab.cmd）')
console.log('访问地址：http://127.0.0.1:'+(process.env.EDGELAB_PORT||17640)+'/\n')
process.exit(report.node.ok&&report.dependencies.ok?0:1)
