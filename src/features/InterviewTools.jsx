import {useEffect,useState} from 'react'
import {ClipboardPlus,FileStack,FlaskConical,RefreshCw} from 'lucide-react'
import {useJournalState,useNavigation} from '../contexts'
import {api,Btn,dateLabel} from '../shared'
import {evaluate} from '../../content/measure.mjs'

const headings=['【1. 问题与场景】','【2. 核心方案与底层原理】','【3. 实测数据与口径】','【4. 适用边界与权衡】']
const skeleton=headings.join('\n\n\n')+'\n'
const limit=23000

// An empty template or an automatically quoted record is not a spoken answer.
export function meaningfulAnswer(text=''){
  return !!text.split('\n').some(line=>{
    const s=line.trim()
    return s&&!headings.includes(s)&&!s.startsWith('【引用实验 · ')
  })
}

function quote({id,at,form}){
  const {a,b,pairs,warnings}=evaluate(form)
  if(!a||!b)throw Error('这条记录缺少可用的实验样本。')
  const synthetic=form.platform==='教学样例'||/合成样例|模拟数据/.test(form.memo||'')
  const details=[
    '【引用实验 · '+id+'】',synthetic?'合成样例，仅供练习':'本机保存的记录',dateLabel(at),
    form.platform,form.method,'基线 → 对照，最近秩，n = '+a.n+' → '+b.n,
    'P50 '+a.p50+' → '+b.p50+' '+form.unit,'P95 '+a.p95+' → '+b.p95+' '+form.unit,
    pairs?'有对应窗口编号，仍需核实工况一致':'未记录窗口对应关系，仅比较分布',
    ...warnings
  ]
  return details.join(' · ')
}

export default function InterviewTools({field,visible}){
  const {notes,saveNote}=useJournalState()
  const {tell,goLab}=useNavigation()
  const value=notes[field]||''
  const [list,setList]=useState(null),[selected,select]=useState('')
  const [evidence,preview]=useState(null),[error,warn]=useState(''),[version,update]=useState(0)
  useEffect(()=>{
    if(!visible)return
    const controller=new AbortController()
    const {signal}=controller
    warn('');setList(null);preview(null)
    api('records',{},signal).then(v=>{
      if(signal.aborted)return
      setList(v)
      select(id=>v.items.find(r=>r.id===id)?.id||v.items[0]?.id||'')
    }).catch(e=>{if(!signal.aborted)warn(e.message)})
    return ()=>controller.abort()
  },[visible,version])
  useEffect(()=>{
    if(!visible||!selected||!list)return
    const controller=new AbortController()
    const {signal}=controller
    warn('');preview(null)
    api('get-record',{key:selected},signal).then(record=>{
      if(!signal.aborted)preview({id:record.id,text:quote(record)})
    }).catch(e=>{if(!signal.aborted)warn(e.message)})
    return ()=>controller.abort()
  },[visible,selected,list])
  const commit=(next,position,message)=>{
    if(next.length>limit){tell('加入后将超过 23,000 字。请先缩短回答，已有内容已保留。','warn');return}
    saveNote(field,next)
    tell(message)
    requestAnimationFrame(()=>{
      const area=document.querySelector('[data-testid="interview-card"] textarea')
      if(area?.value===next){area.focus();area.setSelectionRange(position,position)}
    })
  }
  const apply=()=>{
    const prefix=value+(value?'\n\n':'')
    commit(prefix+skeleton,prefix.length+headings[0].length+1,'已添加四段骨架，在标题下写下自己的思路。')
  }
  const included=value.includes('【引用实验 · '+selected+'】')
  const insert=()=>{
    if(!evidence||included||selected!==evidence.id)return
    const i=value.indexOf(headings[3])
    const before=i<0?value:value.slice(0,i),after=i<0?'':value.slice(i)
    const part=before+(before&&!before.endsWith('\n')?'\n\n':'')+evidence.text+'\n'
    commit(part+(after?'\n':'')+after,part.length,'已加入实验摘要。原始样本和私人备注留在实验室。')
  }
  return <div className="interviewTools" data-testid="interview-tools">
    <div>
      <Btn icon={FileStack} data-testid="answer-frame" look="soft" disabled={headings.every(t=>value.includes(t))} onClick={apply}>套用 4 段工程骨架</Btn>
      <Btn icon={FlaskConical} onClick={()=>goLab('record')}>实验室</Btn>
      <Btn icon={RefreshCw} title="重新读取本机实验" onClick={()=>update(v=>v+1)}/>
    </div>
    {list?.items.length>0?<div>
      <select aria-label="已保存的本机实验" data-testid="answer-record" value={selected} onChange={e=>select(e.target.value)}>
        {list.items.map(r=><option key={r.id} value={r.id}>{r.platform} · {r.method} · {dateLabel(r.at)} · {r.id.slice(-5)}</option>)}
      </select>
      <Btn data-testid="answer-cite" icon={ClipboardPlus} look="outline" onClick={insert} disabled={included||!evidence||selected!==evidence.id}>{included?'已引用':'引用本机实验'}</Btn>
    </div>:!error&&<small>{list?'暂无已保存实验。到实验室保存一组数据即可引用。':'正在读取本机记录…'}</small>}
    {list?.count>50&&<small>显示最近 50 个记录文件中的可用实验。</small>}
    {list?.broken>0&&<small>有 {list.broken} 条记录无法读取，已跳过。</small>}
    {error&&<small role="alert">{error}</small>}
  </div>
}
