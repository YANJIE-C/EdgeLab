import assert from 'node:assert/strict'
import {materials} from '../core/materials.mjs'
const {source,data}=materials()
assert(source.example&&data.example)
const lines=source.code.split('\n')
assert.equal(lines.length,128)
assert.equal(source.guide.length,12)
assert.match(lines[11],/blockIdx\.x.*threadIdx\.x/)
assert.match(lines[90],/ring\[newest \* width \+ j\]/)
assert.match(lines[108],/__shfl_down_sync/)
assert.deepEqual(data,materials().data)
assert.equal(data.model.length,10)
for(const r of data.model)assert(r.gpu50<=r.gpu95&&r.cpu50<=r.cpu95&&r.params>0)
for(const backend of ['cpu','gpu','events']){
  const groups=data.groups.filter(r=>r.backend===backend)
  assert.equal(groups.filter(r=>r.dataset==='short').length,2)
  for(const m of data.means){
    const rows=groups.filter(r=>r.valid_steps===m.valid_steps&&r.dataset!=='short')
    assert.equal(rows.length,3)
    assert.equal(rows.reduce((sum,r)=>sum+r.condition_windows,0),m.condition_windows)
    for(const k of ['off','on']){
      const mean=rows.reduce((sum,r)=>sum+r['p50_'+k+'_us'],0)/3
      assert(Math.abs(m[backend+'_'+k+'_us']-mean)<1e-8)
    }
    const pct=(1-m[backend+'_on_us']/m[backend+'_off_us'])*100
    assert(Math.abs(m[backend+'_p50_drop_pct']-pct)<0.001)
  }
}
console.log('Teaching data | source links, 3 timing methods, 6 history lengths, 3 equal groups and 1 short sequence')
