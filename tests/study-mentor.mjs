import assert from 'node:assert/strict'

// Perform a preview only. Intercept provider requests even if a regression
// causes the dialog to try to send, sync or create a chat on its own.
export async function checkStudyMentor(p,open,topic,code){
  const calls=[]
  const fake=async route=>{
    const url=route.request().url().split('/').pop()
    const {provider,op}=route.request().postDataJSON()
    if(url==='mentor-status')return route.fulfill({json:{
      provider,app:'1',cli:'1',at:Date.now(),available:true,logged:true,quota:[],
      models:[{id:'offline',label:'测试',default:true,efforts:[],effort:''}],
    }})
    if(url==='mentor-library'&&op==='list')return route.fulfill({json:{
      projects:[
        {id:'recent',name:'其他项目',workspaceKey:'proj_test',provider},
        {id:'dedicated',name:'专属工程',dedicated:true,provider},
        {id:'test',name:'本地练习',provider},
      ],chats:[],rev:1,connected:true,
    }})
    calls.push([url,op])
    await route.abort()
  }
  const mask='**/api/{mentor-*,project-memory,coach}'
  await p.route(mask,fake)
  try{
    const panel=p.getByTestId('mentor-panel')
    await open.click()
    const input=panel.locator('.composerBox textarea')
    await input.waitFor()
    assert.ok((await input.inputValue()).includes(topic))
    assert.ok((await input.inputValue()).includes('先别给完整实现'))
    assert.equal(await panel.getByTestId('mentor-memory-btn').count(),0)
    assert.equal(await panel.locator('.mentorPath b').innerText(),'本地练习')
    const attach=panel.locator('button.attach')
    assert.equal(await attach.getAttribute('aria-pressed'),'false')
    const preview=panel.locator('.previewText pre')
    await panel.locator('.attachLine').getByText('预览',{exact:true}).click()
    assert.ok(!(await preview.innerText()).includes('【本次材料】'))
    await attach.click()
    assert.ok((await preview.innerText()).includes(code.trim()))
    await attach.click()
    assert.ok(!(await preview.innerText()).includes(code.trim()))
    const draft='我想先自己推导一遍。'
    await input.fill(draft)
    await p.keyboard.press('Escape')
    await panel.waitFor({state:'hidden'})
    await open.click()
    await input.waitFor()
    assert.equal(await input.inputValue(),draft)
    await p.keyboard.press('Escape')
    await panel.waitFor({state:'hidden'})
    assert.deepEqual(calls,[])
  }finally{await p.unroute(mask,fake)}
}
