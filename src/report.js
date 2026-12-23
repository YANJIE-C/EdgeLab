import {observationSource} from '../content/cpp-program.mjs'
const inline=v=>String(v??'').replace(/[\r\n\t]+/g,' ').replace(/[\\\x60*_<>\[\]|!#]/g,'\\$&')
const block=(v,lang='')=>{
  const fence='~'.repeat(Math.max(4,...(v.match(/~+/g)||[]).map(s=>s.length+1)))
  return [fence+lang,v.trimEnd(),fence].join('\n')
}
export function projectReport(l,doc,p,now=new Date()){
  const r=doc.old||doc.dirty?null:doc.result
  const gpu=r?.status==='pass'&&p.gpu?.rev===doc.rev?p.gpu:null
  const label={pass:'全部通过',fail:'存在未通过的用例',compile:'编译失败',runtime:'运行异常',timeout:'达到运行限制'}
  const lines=['# '+inline(l.title)+' · 工程复盘','',
    now.toLocaleDateString('zh-CN')+' · EdgeLab · '+(doc.review?'默写版':'练习版')+' · '+inline(l.file),'',
    '## 我解决的问题','',inline(l.request),'']
  if(l.cpp)lines.push('## 原理与适用范围','',inline(l.why),'',inline(l.choice),'',inline(l.limit),'',
    '## 测试观察方式','',inline(l.observe),'',block(observationSource(l),'cpp'),'',
    '## 场景判断','',inline(l.quiz[0]),'',p.decision?'最近一次'+(p.decision.correct?'判断正确':'需要复习')+'。'+inline(l.quiz[p.decision.pick+1]):'还没判断。','')
  if(l.lines)lines.push('可对照 SENSORLAB 教学示例 stream.cu 第 '+l.lines.join('–')+' 行。','')
  lines.push('## 我的实现','',block(doc.code,'cpp'),'','## 本次核验','',
    '本机 Clang C++17 / WASI · '+(label[r?.status]||'当前代码有待测试')+'。','')
  if(r?.cases?.length){
    lines.push('通过 '+r.passed+' / '+r.cases.length+' 组。'+(l.cpp?'输入与返回值按测试观察函数排列。':'输入按函数参数顺序排列。'),'',
      '| 输入 | 期望 | 实际 | 结果 |','| --- | ---: | ---: | --- |',
      ...r.cases.map(t=>'| '+inline(JSON.stringify(t.args))+' | '+inline(t.expected)+' | '+inline(t.actual??'无')+' | '+(t.pass?'通过':'待修正')+' |'),'')
  }
  const old=r?.cases?.filter(t=>t.replay)||[]
  if(old.length)lines.push('### 错例回放','',...old.map(t=>'- '+inline(JSON.stringify(t.args))+' 曾返回 '+inline(t.replay.actual??'非有限值')+'，本次返回 '+inline(t.actual??'非有限值')+'，期望为 '+inline(t.expected)+'。'),'')
  if(r?.hint)lines.push('调试建议  '+inline(r.hint),'')
  if(gpu)lines.push('同一份代码已在 '+inline(gpu.name)+' 验证 '+gpu.count+' 组输入，通过时间为 '+new Date(gpu.at).toLocaleString('zh-CN')+'。','')
  lines.push('以上记录只核对这段练习的输出，不能据此推断完整模型的性能或板端功耗。','',
    '## 我如何排查问题','',
    '累计提交 '+(p.attempts||0)+' 次，其中 '+(p.fails||0)+' 次未通过。累计查看 '+(p.help||0)+' 条分步提示。','')
  if(p.lastMistake?.tip)lines.push('最近一次出错时的提示为「'+inline(p.lastMistake.tip)+'」。','')
  lines.push('- 最小失败输入和我最初的判断','- 我做了哪些修改，为什么有效','- 还有哪个边界条件值得补测','',
    '## 面试追问','',inline(l.interview),'','我的回答','')
  return lines.join('\n')
}
