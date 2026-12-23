import {browser} from './browser.mjs'
import assert from 'node:assert/strict'

process.env.EDGELAB_ZOTERO_PORT='23998'
const {page:p,session,snap,issues,close}=await browser(17484)
const widths=[320,340,360,390,412,460,511,610,611,720,740,741,768,804,910,980,1010,1110,1111,1135,1200,1280,1310,1366,1440,1536,1920]
/* global document, innerWidth */
const inspect=async (name)=>{
  const errors=await p.evaluate(()=>{
    const sel=['[data-testid=studio-header]','[data-testid=header-actions]','[data-testid=workspace-nav]','.vaultTrail','.vaultControls','.vaultToolbar','.vaultGrid','.vaultRecord','.libraryDesk .paperRow','.inspectHead','.inspectActions','.inspectPage','.fileRail>header','.studioHeader','.codeStatus','.codeConsole header','.fileIntro','[data-testid=dialog-body]','.vaultTree','.fileTree','.vaultStatus','.connectionCard','.fileDesk','.libraryDesk','.translationPanel','.scopeSelector','.paperInspector>.scroll']
    const head=document.querySelector('.vaultGrid')?.getBoundingClientRect()
    const title=document.querySelector('.vaultGrid .titleColumn')?.getBoundingClientRect()
    const clip=document.querySelector('.vaultGrid .attachmentColumn')?.getBoundingClientRect()
    if(head?.width&&clip?.width&&Math.abs(title.y-clip.y)>4)return ['wrapped header']
    return Array.from(document.querySelectorAll(sel.join(','))).flatMap(el=>{
      const r=el.getBoundingClientRect()
      if(!r.width||r.right<0||r.left>innerWidth)return []
      const error=Math.round(Math.max(el.scrollWidth-el.clientWidth,r.right-innerWidth,-r.left))
      return error>1?[el.className+':'+error]:[]
    })
  })
  if(errors.length)problems.push([name,...new Set(errors)])
}
const problems=[]
const nav=label=>p.locator('[data-testid=workspace-nav]').getByText(label,{exact:true}).click()
const size=async w=>{await p.setViewportSize({width:w,height:w<980?820:840});await p.waitForTimeout(65)}
try {
  const {api}=await session()
  const cat=await api('organize',{scope:'local',rev:0,op:'collectionAdd',title:'非常长的分类名称，用来检查多个宽度的显示效果和截断'})
  await api('organize',{scope:'local',rev:cat.rev,op:'itemAdd',parent:cat.key,data:{title:'An example of an extremely long title that should wrap to two lines on a narrow screen and remain readable in the inspector',authors:'Example author name',tags:['cuda','流式计算'],abstract:'模拟数据，用于检查三栏布局。'}})
  await nav('论文库')
  await p.locator('.folderTarget').first().click()
  for(const w of widths){
    await size(w)
    await inspect('list '+w)
    if(w<=740){
      await p.locator('.paperRow').first().click()
      await inspect('inspect '+w)
      if(w===390)await snap('narrow-detail')
      await p.getByTitle('返回文献列表').click()
    }
    if(w===390||w===741||w===1111)await snap('narrow-list-'+w)
    if(w<=1110){
      await p.getByTitle('展开分类栏').click()
      await inspect('tree '+w)
      await p.getByTitle('收起分类栏').click()
    }
  }
  await nav('代码库')
  await p.getByRole('button',{name:'创建示例'}).click()
  await p.getByRole('button',{name:'保存副本'}).click()
  await p.locator('.fileBuffer .view-lines').waitFor()
  for(const w of widths){
    await size(w)
    await inspect('code '+w)
    if(w<=1110){
      await p.getByTitle('打开文件树').click()
      await inspect('files '+w)
      await p.getByTitle('关闭文件树').click()
    }
    if(w===390||w===1111)await snap('narrow-code-'+w)
  }
  if(problems.length)console.log('layout',JSON.stringify(problems).slice(0,1500))
  assert.equal(problems.length,0)
  assert.deepEqual(issues,[])
  console.log('Library, inspector, code explorer, editor, navigation widths passed:',widths.length)
}finally{await close()}
