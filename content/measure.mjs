// Shared by the local service, UI and numeric regression tests.
export const platforms=['Jetson','树莓派','RTX 3060','RTX 4090','RTX 4070 SUPER','L20','本机 CPU','其他设备','教学样例']
export const methods=['端到端墙钟','纯推理墙钟','CUDA 事件']
export const blank={platform:platforms[0],method:methods[0],unit:'ms',power:'',seconds:'',a:'',b:'',memo:''}
const split=/[,，、\s;；]+/
const good=x=>/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x)&&+x>=1e-12&&+x<=1e12
export function parseSeries(text){
  if(typeof text!=='string'||!text.trim()||text.length>55000)return null
  const t=text.trim().split(split).filter(Boolean)
  if(t.length>5000||!t.length||!t.every(good))return null
  const raw=t.map(Number),ordered=[...raw].sort((a,b)=>a-b)
  const rank=p=>ordered[Math.ceil(p*ordered.length/100)-1]
  return {raw,ordered,n:ordered.length,p50:rank(50),p95:rank(95),p99:rank(99)}
}
const clean=v=>Number.isFinite(v)?Number(v.toPrecision(14)):v
const percent=(a,b)=>a>0?clean(100*(1-b/a)):null
function aligned(ids,a,b){
  if(!Array.isArray(ids)||!a||!b||ids.length!==a.n||ids.length!==b.n||
    !ids.every(v=>typeof v==='string'&&v.length<=80&&v.trim()===v&&v!==''&&!/[\p{Cc}\p{Cf}]/u.test(v))||
    new Set(ids).size!==ids.length||JSON.stringify(ids).length>105000)return null
  const rows=ids.map((id,i)=>({id,x:a.raw[i],y:b.raw[i],diff:clean(b.raw[i]-a.raw[i])}))
  const slower=rows.filter(t=>t.diff>0).sort((l,r)=>r.diff-l.diff)
  const faster=rows.filter(t=>t.diff<0).length
  return {n:rows.length,faster,slower:slower.length,same:rows.length-faster-slower.length,worst:slower.slice(0,5)}
}
export function evaluate(form){
  const a=parseSeries(form.a),b=parseSeries(form.b),p=String(form.power||'').trim(),s=String(form.seconds||'').trim()
  const powerOk=!p&&!s||good(p)&&good(s)
  const energy=b&&s&&p&&powerOk?clean(+p*+s*1000/b.n):null
  const diffs=a&&b?Object.fromEntries(['p50','p95','p99'].map(k=>[k,percent(a[k],b[k])])):null
  const pairs=aligned(form.windowIds,a,b)
  const warnings=[]
  if(form.windowIds!==undefined&&!pairs)warnings.push('窗口编号须非空、唯一且与两组样本一一对应。单个编号最多 80 字符，请缩短过长的编号。')
  if(!a||!b)warnings.push('两组都需要有效的正数样本。')
  if(a&&b&&a.n!==b.n)warnings.push('两组样本数不一致，只能描述分布，请检查漏窗。')
  if(a&&b&&Math.min(a.n,b.n)<20)warnings.push('不足 20 个样本的一组，最近秩 P95 与 P99 都是最大值。')
  else if(a&&b&&Math.min(a.n,b.n)<100)warnings.push('不足 100 个样本的一组，最近秩 P99 就是最大值。')
  if(diffs&&diffs.p50>0&&diffs.p95<0)warnings.push('中位数降低，但 P95 变慢了。请分开报告典型延迟和尾延迟。')
  if(!powerOk)warnings.push('功率和时长须同时为正数，也可同时留空。')
  const desc=(v,label)=>label+(v?' '+v.n+' 窗，P50 '+v.p50+'，P95 '+v.p95+'，P99 '+v.p99:'待填写')
  const report=[form.platform+' · '+form.method+' · '+form.unit+' · 最近秩',desc(a,'基线'),desc(b,'优化'),
    diffs&&'P50 降幅 '+diffs.p50.toFixed(2)+'%，P95 降幅 '+diffs.p95.toFixed(2)+'%',
    energy!==null&&'优化组平均整板能耗 '+energy+' mJ/窗（'+p+' W，'+s+' s）',
    pairs&&('按窗口编号对齐 '+pairs.n+' 组，其中 '+pairs.faster+' 组变快、'+pairs.slower+' 组变慢、'+pairs.same+' 组持平。'),
    ...warnings,form.memo].filter(Boolean).join('\n')
  return {a,b,diffs,energy,powerOk,warnings,report,pairs}
}
export function checkedForm(raw){
  if(!raw||typeof raw!=='object'||!platforms.includes(raw.platform)||!methods.includes(raw.method)||!['ms','μs'].includes(raw.unit))throw Error('设备、单位或计时方式与实验格式不符。')
  const form={...blank}
  for(const k of Object.keys(blank)){
    const value=raw[k]??''
    if(!['string','number'].includes(typeof value))throw Error('请核对实验字段。')
    form[k]=String(value)
  }
  if(form.memo.length>1600||form.seconds.length>40||form.power.length>40)throw Error('实验说明或功耗信息过长。')
  if(raw.windowIds!==undefined)form.windowIds=raw.windowIds
  const res=evaluate(form)
  if(!res.a||!res.b||!res.powerOk||form.windowIds!==undefined&&!res.pairs)throw Error(res.warnings.join(' '))
  return form
}
export function changeUnit(form,unit){
  if(unit===form.unit)return form
  if(!['ms','μs'].includes(unit))throw Error('仅支持毫秒或微秒。')
  const mapped={...form,unit}
  for(const key of ['a','b']){
    if(!form[key].trim())continue
    const row=parseSeries(form[key])
    if(!row)throw Error('请先修正样本，再切换计时单位。原始数值已保留。')
    const values=row.raw.map(n=>clean(unit==='ms'?n/1000:n*1000))
    mapped[key]=values.join(' ')
    if(!parseSeries(mapped[key]))throw Error('换算后超出本页数值或长度范围。原始数值已保留。')
  }
  return mapped
}
const trim=s=>s.trim().replace(/^"([^"]*)"$/,'$1').trim()
export const csvTemplate='window_id,baseline_ms,optimized_ms\nw001,3.2,2.4\nw002,3.4,2.8\nw003,3.9,4.1\n'
export function fromFile(text,current=blank){
  const body=text.replace(/^\uFEFF/,'').trim()
  if(!body||body.length>340000)throw Error('文件为空或过大，请最多导入 5,000 行。')
  if(body.startsWith('{')){
    let data
    try{data=JSON.parse(body)}catch{throw Error('JSON 内容不完整，请检查导出的文件。')}
    return checkedForm(data.form)
  }
  const [head,...rows]=body.split(/\r?\n/)
  const sep=head.includes('\t')?'\t':head.includes(';')?';':','
  const h=head.split(sep).map(x=>trim(x).toLowerCase().replaceAll('µ','u').replaceAll('μ','u').replace(/\s/g,''))
  const left=h.map(k=>/^(?:baseline|before|基线|原始)_(us|ms)$/.exec(k))
  const right=h.map(k=>/^(?:optimized|after|优化)_(us|ms)$/.exec(k))
  const i=left.findIndex(Boolean),j=right.findIndex(Boolean)
  const id=h.findIndex(k=>['window_id','window','id','窗口'].includes(k))
  if(h.filter(k=>['window_id','window','id','窗口'].includes(k)).length>1)throw Error('CSV 请只保留一列窗口编号。')
  if(i<0||j<0||left.filter(Boolean).length!==1||right.filter(Boolean).length!==1)throw Error('CSV 需有 baseline_ms、optimized_ms 两列，微秒用 _us。可以下载模板。')
  if(left[i][1]!==right[j][1])throw Error('两列时延单位不一致。请将同一文件统一成 ms 或 μs。')
  if(!rows.length||rows.length>5000)throw Error('CSV 需要 1–5,000 行数据。')
  const seen=new Set(),a=[],b=[]
  for(const [n,row] of rows.entries()){
    const parts=row.split(sep).map(trim)
    const title='CSV 第 '+(n+2)+' 行'
    if(parts.length!==h.length||!good(parts[i])||!good(parts[j]))throw Error(title+'存在空值、非正数或列数错误。')
    if(id!==-1){
      if(!parts[id]||seen.has(parts[id]))throw Error(title+'的窗口编号为空或重复。')
      seen.add(parts[id])
    }
    a.push(parts[i]);b.push(parts[j])
  }
  return checkedForm({...blank,method:current.method,platform:current.platform,unit:left[i][1]==='ms'?'ms':'μs',a:a.join(' '),b:b.join(' '),...(id<0?{}:{windowIds:[...seen]})})
}
export function toJSON(form){
  const {a,b,energy,diffs,warnings,report,pairs}=evaluate(checkedForm(form))
  const stats=({n,p50,p95,p99})=>({n,p50,p95,p99})
  return JSON.stringify({format:'edgelab-perf-v2',form,a:stats(a),b:stats(b),diffs,energy,warnings,report,pairs},null,2)
}

export function teachingForm(){
  const base=Array.from({length:20},(_,i)=>i+1)
  return {...blank,platform:'教学样例',a:base.join(' '),b:base.map(t=>t>18?40:t/2).join(' '),
    power:'4',seconds:'2',windowIds:base.map(t=>'win-'+String(t).padStart(2,'0')),
    memo:'合成样例，用于练习识别尾延迟。未使用任何板卡或真实模型。'}
}
export function toReport(form){
  const {a,b,energy,pairs,diffs,warnings}=evaluate(checkedForm(form))
  const short=n=>+n.toPrecision(8)
  const pct=n=>n===0?'持平':(n>0?'下降 ':'上升 ')+Math.abs(n).toFixed(2)+'%'
  const text=t=>t.replace(/[\\\x60*_<>\[\]!#|]/g,'\\$&')
  return [
    '# 端侧推理延迟对照','',form.platform+' · '+form.method+' · '+form.unit+' · 基线 '+a.n+' 窗，优化 '+b.n+' 窗','',
    '## 实验条件','',form.memo?form.memo.split('\n').map(s=>'> '+text(s)).join('\n'):'尚未填写。请补充模型、数据顺序、批量、精度、预热、功耗模式和输出一致性。','',
    '## 分位数','',
    '| 分位数 | 基线 | 优化 | 延迟变化 |','| --- | ---: | ---: | ---: |',
    ...['p50','p95','p99'].map(k=>'| '+k.toUpperCase()+' | '+short(a[k])+' | '+short(b[k])+' | '+pct(diffs[k])+' |'),'',
    '两组分别排序后取最近秩。排名相同的两个数可能来自不同窗口。','',
    ...(energy===null?[]:['优化组平均整板能耗为 '+short(energy)+' mJ/窗，按 '+form.power+' W × '+form.seconds+' s × 1000 ÷ '+b.n+' 窗计算，包含空闲功耗。','']),
    '## 逐窗核对','',
    ...(pairs?['按导入编号对齐 '+pairs.n+' 窗，变快 '+pairs.faster+' 窗，持平 '+pairs.same+' 窗，变慢 '+pairs.slower+' 窗。','',
      ...(pairs.slower?['下表按延迟增加量从大到小，最多列出 5 窗。','',
        '| 窗口编号 | 基线 | 优化 | 增加量 |','| --- | ---: | ---: | ---: |',
        ...pairs.worst.map(t=>'| '+text(t.id)+' | '+short(t.x)+' | '+short(t.y)+' | +'+short(t.diff)+' |'),'']:[])]
      :['缺少成对的窗口编号，仅比较分布。','']),
    '## 复核提醒','',...warnings.map(w=>'- '+w),
    '- 确认两组使用相同权重、精度、输入和计时边界，核对输出误差。',
    '- 先回查异常窗口的有效历史长度与缺失掩码，核对设备负载和温度后重复测量。',
    '- 单次对照不足以推断加速原因。保留原始数据和环境记录。',''
  ].join('\n')
}
