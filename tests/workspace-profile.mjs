// Test-only React renderer listener. No instrumentation is shipped to the user.
import {browser} from './browser.mjs'
import assert from 'node:assert/strict'
process.env.EDGELAB_ZOTERO_PORT='23998'
const {page:p,close,issues}=await browser(17548,false,false,'cpp_ref')
try{
  await p.addInitScript(()=>{
    const stats=globalThis.workload={counts:{},commits:0,names:{}}
    const last=new Map()
    function walk(start,key,first){
      for(let row=start;row;row=row.sibling){
        const k=row.memoizedProps?.['data-workspace']
        const tid=row.memoizedProps?.['data-testid']
        if(row.tag===5&&['course-rail','cpp-trace','studio-header','learning-pane','editor-header'].includes(tid)){
          let found=row.return
          while(found&&![0,15].includes(found.tag))found=found.return
          if(found){
            if(last.get(tid)!==found&&(found.flags&1))stats.counts[tid]=(stats.counts[tid]||0)+1
            last.set(tid,found)
            stats.names[tid]=found.type?.name
          }
        }
        const next=k||key
        let top=first||!!k
        if(next&&top&&[0,15].includes(row.tag)){
          if(last.get(next)!==row&&(row.flags&1))stats.counts[next]=(stats.counts[next]||0)+1
          last.set(next,row)
          stats.names[next]=row.type?.name
          top=false
        }
        if(row.child)walk(row.child,next,top)
      }
    }
    globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__={
      supportsFiber:true,inject:()=>1,onCommitFiberUnmount(){},onPostCommitFiberRoot(){},
      onCommitFiberRoot(id,root){stats.commits++;walk(root.current,null,false)}
    }
  })
  await p.reload()
  const names=['learn','source','lab','papers','interview','files']
  await p.getByTestId('task-brief').waitFor()
  for(const i of [2,3,4,5,6,1]){
    await p.keyboard.press('Alt+'+i)
    await p.locator('[data-workspace="'+names[i-1]+'"]:not([hidden])').waitFor()
    await p.waitForTimeout(310)
  }
  await p.waitForTimeout(520)
  const line=p.getByTestId('code-pane').locator('.monaco-editor .view-lines')
  await line.click({position:{x:25,y:12}})
  await p.keyboard.press('Control+End')
  await p.keyboard.press('Enter')
  const before=await p.evaluate(()=>globalThis.workload)
  await p.keyboard.type('// edit mock text 1234567890',{delay:22})
  await p.waitForTimeout(800)
  const after=await p.evaluate(()=>globalThis.workload)
  const diff=Object.fromEntries(Object.keys(before.counts).map(k=>[k,(after.counts[k]||0)-(before.counts[k]||0)]))
  console.log(JSON.stringify({roots:before.names,initial:before.counts,commits:after.commits-before.commits,renders:diff}))
  assert.equal(Object.keys(before.counts).length,11)
  assert(after.commits-before.commits>=20)
  assert(names.slice(1).every(k=>diff[k]===0))
  for(const id of ['cpp-trace','course-rail','learning-pane','studio-header']){
    assert(diff[id]<=5,id+' redrew '+diff[id]+' times for a single line of typing')
  }
  assert(diff['editor-header']>=10,'the editor did not actually receive the input')
  assert.deepEqual(issues,[])
}finally{await close()}
