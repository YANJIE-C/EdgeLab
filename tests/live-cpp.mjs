// Verify the installed classroom without executing, grading or modifying a student's answer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,root} from '../core/paths.mjs'
import {browser} from './browser.mjs'
const port=Number(process.env.EDGELAB_PORT||17640)
const status=await (await fetch('http://127.0.0.1:'+port+'/health')).json()
assert.equal(status.release,JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version)
const state=()=>readFileSync(join(home,'progress.json'))
const before=state()
const b=await browser(port,true,false,'cpp_ref')
const {page:p,issues}=b
try{
  const other=[]
  await p.route('**/api/**',async route=>{
    const name=new URL(route.request().url()).pathname.split('/').at(-1)
    if(['cpp-demo','lesson','cpp-lab'].includes(name))return route.continue()
    other.push(name)
    return route.abort()
  })
  assert.match(await p.locator('[data-testid=learning-pane] h1').innerText(),/传值与引用/)
  assert.match(await p.locator('.progressDesc').innerText(),/24/)
  assert.equal(await p.locator('.unitName').count(),6)
  assert(await p.locator('[data-testid=syntax-open]').isVisible())
  if(await p.locator('.independentGuide').count())await p.locator('.independentGuide .btn').click()
  await p.getByRole('button',{name:'编译演示',exact:true}).click()
  await p.locator('.traceOK').waitFor({timeout:40000})
  assert.match(await p.locator('.traceOK').innerText(),/实测返回 15/)
  await p.getByRole('button',{name:'原理与边界',exact:true}).click()
  assert.equal(await p.locator('[data-testid=rationale] h3').count(),3)
  await p.locator('[data-testid=lesson-case]').click()
  await p.locator('[data-testid=lab-try] summary').click()
  await p.getByRole('button',{name:'int x',exact:true}).click()
  await p.getByRole('button',{name:'编译这个组合',exact:true}).click()
  await p.locator('.probeOutcome b').waitFor({timeout:30000})
  assert.match(await p.locator('.probeOutcome').innerText(),/返回 12/)
  assert.deepEqual(other,[])
  assert.deepEqual(issues,[])
  assert(before.equals(state()))
  console.log('Live',status.release,'C++ classroom: 24 lessons, theory, demo 15, by-value comparison 12. No submissions or progress changes.')
}finally{await b.close()}
