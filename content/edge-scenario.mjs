// Deliberately synthetic, unrelated to local PC measurements. In this small
// example edge time and payload are known, actual queue delay is hidden.
export const scenario={mbps:32,rtt:8,estimated:3,online:true}
export const deadlineMs=30
const requests=[
  // local ms, total payload kB (decimal), actual queue ms
  [24,16,3], [18,12,9], [32,20,1], [25,48,1], [19,8,16],
  [35,36,6], [28,24,4], [17,16,0], [30,12,0], [39,28,19],
  [20,20,8], [21,32,0], [34,36,2], [25,44,7], [28,80,24],
  [23,24,2], [37,24,4], [20,12,0], [34,32,6], [25,40,1],
]
export function percentile(values,q){
  const sorted=[...values].sort((a,b)=>a-b),pos=(sorted.length-1)*q
  const lo=Math.floor(pos),hi=Math.ceil(pos)
  return sorted[lo]+(sorted[hi]-sorted[lo])*(pos-lo)
}
export function simulate({mbps,rtt,estimated,online}){
  const rows=requests.map(([edge,kb,queue])=>{
    const transfer=8*kb/mbps
    const common=transfer+rtt+4
    const estimate=common+estimated
    const toCloud=online&&estimate<edge
    const cloud=online?common+queue:null
    return {edge,kb,queue,cloud,transfer,estimate,toCloud,choice:toCloud?cloud:edge}
  })
  const summary=['edge','cloud','choice'].map(key=>{
    const times=rows.map(r=>r[key]).filter(t=>t!==null)
    const sent=key==='edge'?0:key==='cloud'?times.length:rows.filter(r=>r.toCloud).length
    return {key,sent,missed:rows.length-times.filter(t=>t<=deadlineMs).length,
      p50:times.length?percentile(times,0.5):null,p95:times.length?percentile(times,0.95):null}
  })
  return {rows,summary}
}
