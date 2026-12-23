// Build and boot an isolated classroom. No external model or device test is needed.
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const port=Number(process.env.EDGELAB_TEAM_PORT||17641)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('预览端口无效。')
process.env.EDGELAB_HOME=fileURLToPath(new URL('../.local/team-preview/',import.meta.url))
process.env.EDGELAB_TEAM_PREVIEW='1'
process.env.EDGELAB_ZOTERO_PORT='23998'
process.env.EDGELAB_NO_MENTOR_SYNC='1'
process.env.EDGELAB_PORT=String(port)
for(const k of ['EDGELAB_GPU_BRIDGE','EDGELAB_PAPER','EDGELAB_PREVIEW'])delete process.env[k]
await import('./build.mjs')
console.log('独立预览 · 只用示例数据 · Ctrl+C 停止')
console.log('http://127.0.0.1:'+port+'/#learn/cpp_ref')
await import('../server.mjs')
