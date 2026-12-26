import assert from 'node:assert/strict'
import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {units} from '../content/scaffold.mjs'
import {checks} from '../content/scaffold-checks.mjs'
import {studyBrowser} from './browser.mjs'
import {checkStudyMentor} from './study-mentor.mjs'

const cpu=process.argv.includes('--cpu')
const {page:p,close,issues,url,snap,session,home}=await studyBrowser(17518)
const {api}=await session()
const id=n=>p.getByTestId(n)
const sc=n=>id('sc-'+n),study=n=>id('study-'+n)
const write=async code=>{
  await sc('editor').locator('.view-lines').click()
  await p.keyboard.press('Control+a')
  await sc('editor').locator('textarea').first().evaluate((target,text)=>{
    const clip=new globalThis.DataTransfer()
    clip.setData('text/plain',text)
    target.dispatchEvent(new globalThis.ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:clip}))
  },code)
}
const reveal=async()=>{
  await p.locator('.studyExtra > summary').click()
  await sc('answer').click()
  await sc('confirm').click()
  await sc('solution').waitFor()
  return sc('solution').locator('pre').innerText()
}
const waitCheck=async()=>{
  const wait=p.waitForResponse(r=>r.url().endsWith('/api/scaffold')&&r.request().postDataJSON()?.op==='check',{timeout:130000})
  await sc('run').click()
  const result=await (await wait).json()
  await sc('run').waitFor()
  return result
}
const save=async()=>{
  await p.keyboard.press('Control+s')
  await p.waitForFunction(()=>globalThis.document.querySelector('[data-testid="sc-save"]')?.innerText.includes('已保存'))
}
const answer=async selected=>{
  await study('pick-'+selected).click()
  await study('reason').locator('.correct').waitFor()
}
const advanced=async key=>{
  await study('lessons').click()
  await sc(key).click()
}
const blocked=[]
await p.route('**/api/{mentor-send,coach,exp-exec,exp-write,exp-hosts,device,gpu,translate}',r=>{
  blocked.push(r.request().url())
  console.log('Unexpected request',r.request().url())
  return r.abort()
})
try{
  await study('preview').waitFor()
  const practice=join(home,'practice')
  if(existsSync(practice))assert.equal(readdirSync(practice).filter(f=>f.endsWith('.cpp')).length,0)
  await study('stage-write').click()
  await sc('editor').waitFor()
  await p.reload()
  await sc('editor').waitFor()
  await study('stage-see').click()
  await study('preview').waitFor()
  assert.equal(await id('workspace-nav').count(),0)
  assert.equal(await sc('editor').count(),0)
  assert.equal(await study('list').count(),0)
  await study('tools').click()
  await p.keyboard.press('Escape')
  assert.equal(await study('tool-list').count(),0)
  await sc('sensor-1').click()
  assert.equal(await sc('sensor-1').getAttribute('aria-pressed'),'true')
  await sc('sensor-1').click()
  assert.match(await sc('demo').innerText(),/缺失/)
  await study('pick-0').click()
  await study('reason').locator('.retry').waitFor()
  assert.match(await study('reason').innerText(),/缺考/)
  await answer(1)
  await study('write').click()
  await sc('editor').locator('.view-lines').waitFor()
  assert.equal(await sc('solution').count(),0)
  assert.equal(await sc('hints').count(),0)
  await p.getByText('这个函数在工程里怎么用？').click()
  assert.match(await p.locator('.scGuide pre').innerText(),/features = pack/)
  await sc('hint').click()
  assert.match(await sc('hints').innerText(),/哪种运算/)
  assert.doesNotMatch(await sc('hints').innerText(),/x \* mask/)
  await sc('start-over').click()
  assert.match(await study('signature').innerText(),/def pack/)
  await sc('undo').click()
  await write('x'.repeat(4001))
  await p.getByRole('alert').filter({hasText:'4000'}).waitFor()
  assert.match(await sc('editor').locator('.view-lines').innerText(),/visible/)
  const incorrect='def pack(x, mask):\n    return torch.cat([x, mask], dim=1)\n'
  await write(incorrect)
  await save()
  const row=(await api('scaffold',{op:'open'})).units[0]
  assert.equal(row.code,incorrect)
  assert.equal(row.quiz,true)
  assert.equal(row.hint,1)
  await p.goto(url+'/#lab/scaffold')
  await p.reload()
  await sc('exercise').waitFor()
  assert.match(await sc('hints').innerText(),/哪种运算/)
  if(cpu){
    const failure=await waitCheck()
    assert.equal(failure.result.ok,false)
    await sc('goto').waitFor()
    assert.deepEqual(await study('mismatch').locator('code.mismatch').allTextContents(),['8','0'])
    await sc('goto').click()
    assert.equal(await sc('editor').locator('textarea').first().evaluate(el=>el===globalThis.document.activeElement),true)
    await snap('scaffold-debug',1440,900,120)
  }
  await reveal()
  await checkStudyMentor(p,sc('ask'),units[0].question,row.code)
  assert.equal((await api('scaffold',{op:'open'})).units[0].code,row.code)
  await write('def pack(x, mask):\n    return torch.cat([x * mask, mask], dim=1)\n')
  const change=['0 0 0 1','4 4 3','74','1.6','会','7','0 1','1 17']
  for (const [i,v] of units.entries()){
    if(i){
      if(!cpu)await advanced('unit-'+v.id)
      await study('preview').waitFor()
      if(v.id==='percentiles'){
        await sc('outlier').fill('41')
        assert.match(await sc('demo').innerText(),/33\.0/)
      }
      await answer(checks[v.id].correct)
      await study('write').click()
      await sc('editor').locator('.view-lines').waitFor()
      const code=await reveal()
      assert.ok(code.startsWith('def '+v.id+'('))
      if(cpu)await write(code)
    }
    assert.equal(await p.locator('.studyHero h1').innerText(),v.title)
    if(cpu){
      const tested=await waitCheck()
      assert.ok(tested.result?.ok,v.id+' '+JSON.stringify(tested))
      await sc('next').waitFor()
      assert.match(await sc('feedback').innerText(),/测试通过/,v.id)
      await sc('next').click()
      await study('recall').waitFor()
      if(!i){
        await study('input').fill('0 0 0 0')
        await study('check').click()
        await study('explain').click()
        await snap('scaffold-recall',1340,854,100)
      }
      await study('input').fill(change[i])
      await study('check').click()
      await study('proof').waitFor()
      await study('continue').click()
      console.log('Classroom',v.id,'CPU + transfer OK')
    }
  }
  if(cpu){
    const pass=(await api('scaffold',{op:'open'})).units
    assert.ok(pass.every(s=>s.passed&&s.quiz&&s.transfer))
    await sc('integrate').click()
    await sc('report').waitFor({timeout:130000})
    assert.match(await sc('report').innerText(),/72 条样本/)
    await snap('scaffold-project-report',1440,1240)
    for(const [key,file] of [['download-own','own'],['sample-confirm','sample']]){
      if(file==='sample')await sc('sample').click()
      const [dl]=await Promise.all([p.waitForEvent('download',{timeout:25000}),sc(key).click()])
      await dl.saveAs(join(home,file+'.zip'))
      const bytes=readFileSync(join(home,file+'.zip'))
      assert.equal(bytes.slice(0,2).toString(),'PK')
    }
    console.log('Classroom ZIPs and result in isolated home',home)
    await p.reload()
    await sc('report').waitFor()
  }
  await advanced('tab-map')
  await sc('map').getByRole('button',{name:'大模型推理'}).click()
  assert.match(await sc('map').innerText(),/llama\.cpp/)
  await sc('map').getByRole('button',{name:'推理性能优化'}).click()
  await sc('map').getByRole('button',{name:'查看分析工具模板'}).click()
  await id('scaffold-studio').waitFor()
  assert.match(await p.locator('.scaffoldMain h3').innerText(),/Nsight/)
  await id('scaffold-begin').click()
  const last=cpu?study('recall'):sc('exercise')
  await last.waitFor()
  await study('tools').click()
  await study('go-learn').click()
  await id('workspace-nav').waitFor()
  await id('study-back').click()
  await last.waitFor()
  for(const theme of ['dark','light']){
    await p.evaluate(mode=>globalThis.document.documentElement.dataset.theme=mode,theme)
    for(const width of [1440,1200,1024,875,800,768,648,430,390,340]){
      await p.setViewportSize({width,height:860})
      for(const mode of ['map','project','code']){
        if(mode==='code')await study('return').click()
        else await advanced('tab-'+mode)
        await (mode==='code'?last:sc(mode)).waitFor()
        await p.waitForTimeout(65)
        const extra=await id('lab-page').evaluate(elem=>elem.scrollWidth-elem.clientWidth)
        assert.ok(extra<=1,theme+' '+width+' '+mode+' '+extra)
      }
    }
  }
  assert.deepEqual(blocked,[])
  assert.deepEqual(issues,[])
  console.log('Scaffold UI | focus on load, restart, navigation, hints, 8 lessons, 60 layouts, no external actions',cpu?'and real CPU + full project':'')
}catch(e){
  await snap('scaffold-failure',null,null,120)
  throw e
}finally{await close()}

// Start a fresh workspace with a separate course and user project fixture.
await import('./training-ui.mjs')
await import('./toolkit-ui.mjs')
await import('./startup-ui.mjs')
