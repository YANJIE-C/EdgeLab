import {useCatalog,useNavigation} from '../contexts'
import {useState} from 'react'
import {ArrowDownToLine,ArrowRight,BookOpenCheck,FileCode,RefreshCw,Repeat2} from 'lucide-react'
import {api,Btn,CopyButton,Empty,saveDownload,Switcher,whenDue} from '../shared'

export default function Review(){
  const {data,stats,rec,refresh}=useCatalog()
  const {goLesson,tell}=useNavigation()
  const [filter,set]=useState(rec.undone.length?'errors':rec.due.length?'due':rec.decisions.length?'decisions':'all')
  const [text,setText]=useState('')
  const ids=data.lessons.filter(l=>stats.progress[l.id]?.attempts)
  const list=filter==='all'?ids:filter==='decisions'?rec.decisions:filter==='due'?rec.due:ids.filter(l=>stats.progress[l.id].lastMistake)
  async function exportLog(){
    try{const r=await api('snapshot');setText(r.body);saveDownload('EdgeLab-学习记录.md',r.body);tell('已导出学习记录，不含私密笔记与源码。')}
    catch(e){tell(e.message,'warn')}
  }
  const next=rec.next,p=stats.progress[next.id]
  return <section className="reviewCenter">
    <div className="statsNumbers">{[[rec.done+'/'+data.lessons.length,'已通过'],[ids.filter(l=>stats.progress[l.id]?.independent).length,'独立完成'],[rec.due.length,'到期复习'],[ids.filter(l=>stats.progress[l.id].gpu).length,'已上真卡']].map(([n,t])=><div key={t}><b>{n}</b>{t}</div>)}</div>
    <div className="recommended"><div><small>此刻建议 · {rec.reason}</small><h3>{next.title}</h3><p>{p?.lastMistake&&!p?.cleared?p.lastMistake.tip:next.objective}</p></div>
      <Btn look="primary" icon={ArrowRight} onClick={()=>goLesson(next.id,!!p?.cleared)}>{p?.cleared?'开始默写':'继续练习'}</Btn></div>
    <Switcher value={filter} items={[[ 'all','练习记录'],['errors','曾经出错'],['due','今日复习'],['decisions','场景错题'+(rec.decisions.length?' '+rec.decisions.length:'')]]} onChange={set}/>
    <div data-testid="progress-rows" className="progressRows">
      {list.length?list.map(l=>{
        const p=stats.progress[l.id]
        if(filter==='decisions')return <div key={l.id}>
          <div><b>{l.title}</b><small>{l.quiz[0]}</small></div>
          <span>选错 {p.decision.mistakes} 次</span>
          <Btn look="outline" onClick={()=>goLesson(l.id,false,'case')}>重新判断</Btn>
        </div>
        return <div key={l.id}>
          <div><b>{l.title}</b><small>{p.attempts} 次提交 · {p.fails} 次失误 · {p.help} 次提示 · {p.independent} 次独立通过{p.lastSoftHint?' · 上次轻引导通过':''}</small>
            {filter==='errors'&&<p>{p.lastMistake.tip}</p>}</div>
          <span>{p.cleared?whenDue(p.next):'待修正'}</span>
          <Btn icon={FileCode} title="查看练习" onClick={()=>goLesson(l.id)}/>
          <Btn look="outline" icon={Repeat2} onClick={()=>goLesson(l.id,true)}>默写</Btn>
        </div>
      }):<Empty icon={BookOpenCheck} title={filter==='all'?'从一次运行开始积累记录':'当前列表为空'}/>}
    </div>
    <details className="generated"><summary>进度如何变化，怎样继续加课</summary>
      <p>第一次通过后，明天复习。默写时会保留之前的答案，重新提供起始代码。第一遍独立通过且没有展开提示，间隔依次延长至 3、7、14、30 天。复习时只看 L1 且一次通过，沿用原间隔，标为轻引导通过。看过 L2、L3 或本轮失败后再通过，间隔回到 1 天。重复提交同一轮已经通过的答案不再延长间隔。</p>
      <p>每题最多保留三组曾错输入，自动重测。点“生成一道变式”会优先找出只改一个参数的相邻题。复习时部分参数的范围会扩大。仅统计本程序记录的提交和提示，无法判断是否看过别处的答案。</p>
      <p>把导出的记录给 Codex，可以按薄弱点继续出新题。在 content/updates 放入符合约定的 JSON 课程包后，点下方刷新即可加载。进度按固定题号保留。</p>
    </details>
    {data.catalog.errors.map(e=><p key={e} className="notice warn">{e}</p>)}
    <div className="reviewActions"><Btn icon={RefreshCw} onClick={refresh}>刷新课程包</Btn><div className="push"/>{text&&<CopyButton text={text} label="复制学习记录"/>}<Btn icon={ArrowDownToLine} look="outline" onClick={exportLog}>导出学习记录</Btn></div>
  </section>
}
