// Optional, explicit one-time setup. Safe to repeat for the same workspace.
import {setupDesk,deskRoot} from '../core/mentor-projects.mjs'
import {getSession,mentorStatus} from '../core/mentor-status.mjs'
const options=process.argv.slice(2)
const gemini=options.find(x=>x.startsWith('--gemini-project='))?.slice('--gemini-project='.length)
if(!options.length)console.log('用法  node tools/mentor-setup.mjs --codex --gemini\n已在 Antigravity 创建专用项目时，改用 --gemini-project=项目ID\n专用空目录  '+deskRoot)
else{
  let exe
  if(options.includes('--codex')){
    const status=await mentorStatus({provider:'codex'})
    const model=status.models.find(t=>t.default)||status.models[0]
    exe=(await getSession('codex',model?.id)).exe
  }
  const r=await setupDesk({exe,gemini,createGemini:options.includes('--gemini')})
  console.log('已关联的桌面项目',Object.keys(r).filter(k=>r[k]).join(' / '),deskRoot)
}
