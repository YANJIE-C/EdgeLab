// Shared scientific productivity utilities:
// 1. Publication-ready IEEE/ICME LaTeX table & crisp SVG export
// 2. Experiment Run A vs Run B parameter, metric delta & log diff comparator
// 3. Weekly Group-Meeting Digest Markdown synthesizer

const LOWER_BETTER_RE=/latency|time|ms|us|μs|p50|p90|p95|p99|rmse|mae|mse|loss|err|error|vram|mem|mib|mb|gb|param|flop|mac|power|watt|energy|jitter|overhead|cost|时延|延迟|耗时|误差|显存|功耗|开销/i
const HIGHER_BETTER_RE=/acc|f1|nse|kge|r2|r\^2|auc|map|iou|psnr|ssim|fps|qps|throughput|speedup|hit|util|recall|prec|score|gain|精度|吞吐|加速比|命中率|得分/i

export function inferLowerBetter(metricName=''){
  const s=String(metricName||'')
  if(HIGHER_BETTER_RE.test(s)&&!LOWER_BETTER_RE.test(s))return false
  if(LOWER_BETTER_RE.test(s))return true
  return false
}

export function escapeLatex(s=''){
  return String(s)
    .replace(/\\/g,'\\textbackslash{}')
    .replace(/([%&#_{}$])/g,'\\$1')
    .replace(/~/g,'\\textasciitilde{}')
    .replace(/\^/g,'\\textasciicircum{}')
}

function fmtNum(v){
  if(!Number.isFinite(v))return '—'
  if(Math.abs(v)>=1000)return v.toFixed(1)
  if(Math.abs(v)>=10)return v.toFixed(2)
  if(Math.abs(v)>=1)return v.toFixed(3).replace(/0$/,'')
  return v.toFixed(4).replace(/0+$/,'').replace(/\.$/,'')
}

export function chartToLatex(chart,{overrides={},caption='',label='tab:ablation'}={}){
  if(!chart?.labels?.length||!chart?.series?.length)return ''
  const colCount=chart.series.length
  const colSpec='l'+'c'.repeat(colCount)
  const cap=escapeLatex(caption||chart.title||'Experimental Comparison Results')
  const xHead=escapeLatex(chart.xLabel||'Method')

  const colDirs=chart.series.map(s=>s.name in overrides?Boolean(overrides[s.name]):inferLowerBetter(s.name+' '+(chart.unit||'')))

  // Rank each column to bold best and underline second-best
  const bestIdx=[],secondIdx=[]
  chart.series.forEach((s,si)=>{
    const lower=colDirs[si]
    const indexed=s.values.map((v,ri)=>({v,ri})).filter(x=>Number.isFinite(x.v))
    indexed.sort((a,b)=>lower?(a.v-b.v):(b.v-a.v))
    bestIdx[si]=indexed[0]?.ri??-1
    secondIdx[si]=indexed.length>=3?(indexed[1]?.ri??-1):-1
  })

  const headerCells=[
    `\\textbf{${xHead}}`,
    ...chart.series.map((s,si)=>{
      const arrow=colDirs[si]?'$\\downarrow$':'$\\uparrow$'
      const hasOwnUnit=/\([^)]+\)\s*$/.test(s.name)
      const unit=chart.unit&&!hasOwnUnit&&!s.name.includes(chart.unit)?` (${escapeLatex(chart.unit)})`:''
      return `\\textbf{${escapeLatex(s.name)}${unit}} ${arrow}`
    })
  ].join(' & ')

  const bodyRows=chart.labels.map((lb,ri)=>{
    const cells=[
      escapeLatex(lb),
      ...chart.series.map((s,si)=>{
        const raw=fmtNum(s.values[ri])
        if(ri===bestIdx[si])return `\\textbf{${raw}}`
        if(ri===secondIdx[si])return `\\underline{${raw}}`
        return raw
      })
    ]
    return '    '+cells.join(' & ')+' \\\\'
  })

  return [
    '% Requires \\usepackage{booktabs} in preamble (IEEEtran / ICME compatible)',
    '\\begin{table}[t]',
    '  \\centering',
    `  \\caption{${cap}}`,
    `  \\label{${label}}`,
    `  \\begin{tabular}{${colSpec}}`,
    '    \\toprule',
    '    '+headerCells+' \\\\',
    '    \\midrule',
    ...bodyRows,
    '    \\bottomrule',
    '  \\end{tabular}',
    '\\end{table}'
  ].join('\n')
}

export function buildPublicationSvg(svgEl){
  if(!svgEl)return ''
  const clone=svgEl.cloneNode(true)
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg')
  const vb=clone.getAttribute('viewBox')||'0 0 540 230'
  const [, , w, h]=vb.split(/\s+/).map(Number)
  clone.setAttribute('width',String((w||540)*2))
  clone.setAttribute('height',String((h||230)*2))

  // Inject crisp publication stylesheet and solid white background
  const bg=document.createElementNS('http://www.w3.org/2000/svg','rect')
  bg.setAttribute('x','0');bg.setAttribute('y','0')
  bg.setAttribute('width',String(w||540));bg.setAttribute('height',String(h||230))
  bg.setAttribute('fill','#ffffff')
  clone.insertBefore(bg,clone.firstChild)

  const palette=['#c62828','#1565c0','#2e7d32','#ef6c00','#6a1b9a','#00838f']
  const styleMap={
    'var(--accent)':palette[0],
    'var(--info)':palette[1],
    'var(--success)':palette[2],
    'var(--warning)':palette[3],
    'var(--text-secondary)':'#222222',
    'var(--border-subtle)':'#d0d4da',
    'var(--surface-elevated)':'#ffffff',
    'var(--accent-soft)':'rgba(198,40,40,0.06)'
  }
  clone.querySelectorAll('*').forEach(node=>{
    for(const attr of ['fill','stroke']){
      const val=node.getAttribute(attr)
      if(val&&styleMap[val])node.setAttribute(attr,styleMap[val])
    }
    if(node.tagName==='text'){
      node.setAttribute('font-family','Times New Roman, SimSun, serif')
    }
  })
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+clone.outerHTML
}

export function extractMetricsFromLog(text){
  const out={}
  const lines=String(text||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  for(const line of lines){
    // Matches "P50: 12.4 ms" or "NSE = 0.875" or "macro_f1: 81.48%"
    const m=line.match(/^([A-Za-z\u4e00-\u9fa5][A-Za-z0-9_\u4e00-\u9fa5 /()-]{0,26})\s*[:=]\s*(-?\d+(?:\.\d+)?)\s*([%a-zA-Zμ/]*)$/)
    if(!m)continue
    const key=m[1].trim(),val=Number(m[2]),unit=m[3]||''
    if(Number.isFinite(val)&&!(key in out))out[key]={value:val,unit}
  }
  return out
}

function tokenizeCmd(cmd=''){
  return String(cmd||'').trim().split(/\s+/).filter(Boolean)
}

export function diffRuns(runA,runB){
  if(!runA||!runB)return null
  const tokA=tokenizeCmd(runA.cmd),tokB=tokenizeCmd(runB.cmd)
  const setA=new Set(tokA),setB=new Set(tokB)
  const removedArgs=tokA.filter(t=>!setB.has(t))
  const addedArgs=tokB.filter(t=>!setA.has(t))

  const mA=extractMetricsFromLog(runA.stdout||'')
  const mB=extractMetricsFromLog(runB.stdout||'')
  const keys=[...new Set([...Object.keys(mA),...Object.keys(mB)])]
  const metrics=keys.map(k=>{
    const a=mA[k]?.value,b=mB[k]?.value
    const unit=mB[k]?.unit||mA[k]?.unit||''
    const lower=inferLowerBetter(k+' '+unit)
    const hasBoth=Number.isFinite(a)&&Number.isFinite(b)
    const delta=hasBoth?(b-a):null
    const pct=hasBoth&&Math.abs(a)>1e-9?((b-a)/Math.abs(a))*100:null
    const speedup=hasBoth&&lower&&b>1e-9?(a/b):null
    const improved=hasBoth?(lower?b<a:b>a):null
    return {key:k,unit,a,b,delta,pct,speedup,lower,improved}
  })

  const durA=Number(runA.durationMs)||0,durB=Number(runB.durationMs)||0
  const durPct=durA>0?((durB-durA)/durA)*100:null

  const linesA=String(runA.stdout||'').split(/\r?\n/)
  const linesB=String(runB.stdout||'').split(/\r?\n/)
  const setLinesA=new Set(linesA),setLinesB=new Set(linesB)
  const onlyA=linesA.filter(l=>l.trim()&&!setLinesB.has(l)).slice(0,25)
  const onlyB=linesB.filter(l=>l.trim()&&!setLinesA.has(l)).slice(0,25)

  return {removedArgs,addedArgs,metrics,durA,durB,durPct,onlyA,onlyB}
}

export function buildWeeklyDigest(proj,{memoryMd='',days=7}={}){
  if(!proj)return ''
  const now=Date.now()
  const cutoff=days>0?now-days*86400*1000:0
  const spanLabel=days>0?`近 ${days} 天`:'全部阶段'
  const dateStr=new Date().toISOString().slice(0,10)

  const planDone=(proj.plan||[]).filter(x=>x.done)
  const planTodo=(proj.plan||[]).filter(x=>!x.done)
  const exps=proj.experiments||[]
  const runs=(proj.runs||[]).filter(r=>!cutoff||(r.at||0)>=cutoff)
  const reports=(proj.expReports||[]).filter(r=>!cutoff||(r.at||0)>=cutoff)
  const anchors=proj.paperAnchors||[]

  const lines=[
    `# 组会科研进展周报 · ${proj.name||'当前研究项目'}`,
    `> 日期：${dateStr} ｜ 周期：${spanLabel} ｜ 方向：${proj.field||'工科研究'}（${proj.focus||''}）`,
    '',
    '## 一、本周核心进展（阶段任务与实验状态）',
    `- **阶段进度**：已完成 ${planDone.length} / ${(proj.plan||[]).length} 项任务；实验计划已完成 ${exps.filter(e=>e.status==='done').length} / ${exps.length} 组。`
  ]

  if(planDone.length){
    lines.push(...planDone.slice(0,6).map(p=>`  - [x] **${p.phase?p.phase+' · ':''}${p.title}**${p.deliverable?'（产出：'+p.deliverable+'）':''}`))
  }

  lines.push('','## 二、实测实验记录与核心指标')
  if(runs.length){
    lines.push(`共记录 **${runs.length}** 次实验运行：`,'')
    lines.push('| 实验名称 / 命令 | 环境 | 退出码 | 耗时 (s) | 关键实测指标 |')
    lines.push('| --- | --- | --- | --- | --- |')
    for(const r of runs.slice(0,8)){
      const mp=extractMetricsFromLog(r.stdout||'')
      const summary=Object.entries(mp).slice(0,3).map(([k,v])=>`${k}=${v.value}${v.unit}`).join(', ')||'见日志'
      const title=String(r.name||r.cmd||'run').replace(/\|/g,'/').slice(0,34)
      const env=String(r.target||r.mode||'local').replace(/\|/g,'/').slice(0,22)
      lines.push(`| ${title} | ${env} | ${r.code??0} | ${((r.durationMs||0)/1000).toFixed(2)} | ${summary} |`)
    }
  }else if(proj.chart?.labels?.length){
    const ch=proj.chart
    lines.push(`当前核心对比图表：**${ch.title}**`,'')
    lines.push('| '+(ch.xLabel||'方法')+' | '+ch.series.map(s=>s.name).join(' | ')+' |')
    lines.push('| --- | '+ch.series.map(()=>'---').join(' | ')+' |')
    ch.labels.forEach((lb,i)=>{
      lines.push(`| ${lb} | ${ch.series.map(s=>fmtNum(s.values[i])).join(' | ')} |`)
    })
  }else{
    lines.push('- 本周期暂无新增运行记录（可在实验台运行后点「记入本次实验」自动汇总）。')
  }

  if(reports.length||proj.reportMd){
    lines.push('','## 三、关键实验分析与结论摘录')
    const srcRep=reports[0]?.md||proj.reportMd
    lines.push(srcRep.trim().slice(0,900))
  }

  if(anchors.length){
    lines.push('','## 四、论文公式 ↔ 源码核对锚点')
    for(const a of anchors.slice(0,8)){
      lines.push(`- **${a.paperTitle||'论文'} (P.${a.page})** → \`${a.filename}:L${a.startLine}-${a.endLine}\`：${a.note||a.quote?.slice(0,80)||''}`)
    }
  }

  const pitfalls=String(memoryMd||'').split(/\n(?=###\s)/).filter(b=>/报错|坑点|失败|异常|问题/.test(b)).slice(-3)
  lines.push('','## 五、遇到的问题与踩坑归档')
  if(pitfalls.length){
    lines.push(...pitfalls.map(p=>p.trim().slice(0,360)))
  }else{
    lines.push('- 暂无归档报错（实验台或实训台报错时可一键「归档坑点到项目记忆」自动汇总到此处）。')
  }

  lines.push('','## 六、下周行动计划')
  const nextItems=[
    ...exps.filter(e=>e.status!=='done').slice(0,3).map(e=>`- [ ] 执行实验：**${e.name}**${e.metrics?'（验证指标：'+e.metrics+'）':''}`),
    ...planTodo.slice(0,3).map(p=>`- [ ] 推进阶段任务：**${p.title}**`)
  ]
  if(nextItems.length)lines.push(...nextItems)
  else lines.push('- [ ] 整理消融对比表并导出 IEEE/ICME LaTeX 表格。')

  return lines.join('\n')
}
