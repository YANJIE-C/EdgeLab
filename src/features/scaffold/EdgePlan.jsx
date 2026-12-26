import {useRef,useState} from 'react'
import {ArrowRight,Check,ChevronRight,MessageSquare,NotebookPen,Save} from 'lucide-react'
import {units} from '../../../content/scaffold.mjs'
import {dailyBlocks,dayNumber} from '../../../content/edge-plan.mjs'
import {Btn,CopyButton} from '../../shared'
import {useNavigation} from '../../contexts'
import {askTutor} from './askTutor'
import {useLocalPractice} from './useLocalPractice'
import {DraftAlert} from './Practice'
import Budget from './Budget'

export function resources({desk,report},{data,stats}){
  const links={
    project:{name:'联调与下载',target:'project',status:report?'有联调报告':'查看工程'},
    rewrite:{name:'独立复写 pack',target:'rewrite',status:desk.rewrite?.passed?'复写测试通过':'从空白练习'},
    port:{name:'C++ 移植 pack',target:'port',status:desk.port?.passed?'7 组通过':'验证预处理'},
  }
  units.forEach((u,i)=>{
    const r=desk.units[i]
    links[u.id]={name:u.title,target:i,status:r.transfer?'换题通过':r.passed?'代码通过，待换题':r.quiz||r.attempts?'继续练习':'待练习'}
  })
  for(const l of data.cpp)links[l.id]={name:l.title,target:l.id,status:stats.progress[l.id]?.cleared?'代码通过':'待练习'}
  return links
}

export default function PracticeDay({day,state,open,record,advance,links,total,minutes}){
  const {space,busy,action}=state
  const draft=useLocalPractice(space,'day-'+day.id,record,record?.note||'','note')
  const area=useRef(null),simulation=useRef(null)
  const {ask}=useNavigation()
  const discuss=()=>askTutor(ask,{
    title:'第 '+day.num+' 天 · '+day.title,scope:'edge-day-'+day.id,
    question:['今天我在做端侧推理实战，题目是“'+day.title+'”。',day.steps[3],
      '请当一位面试官，先让我用自己的话解释，再根据我的回答追问一个反例。'].join('\n'),
    suggestions:['先问我今天为什么这么做。','怎样设计一个能否定我结论的测试？','我哪些地方混淆了模拟和实测？'],
    code:draft.text,label:'本日练习记录',
  })
  const [msg,say]=useState('')
  const pending=Boolean(busy||draft.stale||state.conflict)
  const done=day.done
  const changed=draft.text!==(record?.note||'')
  const maySave=Boolean(draft.text.trim())&&!pending
  const isCloud=day.lessonDay===25||day.lessonDay===26
  const noteId=day.lessonDay||'custom:'+day.id
  const write=text=>{say('');draft.edit(text)}
  async function save(complete,next){
    if(pending||(!draft.text.trim()&&complete))return
    const result=await action('note',{day:noteId,note:draft.text,done:complete,rev:draft.rev})
    if(!result||result.stale)return
    draft.saved(result.days.find(d=>d.day===noteId))
    try{if(await advance(complete,next))return}
    catch(e){say('笔记已保存，任务状态未更新。'+e.message);return}
    say(next?'项目任务都完成了。导出记录，准备展示你的工程。':complete?'本机记录已保存。':done?'已取消自评完成，记录已保留。':'本机记录已保存。')
  }
  function append(text){
    const updated=[draft.text.trimEnd(),text].filter(Boolean).join('\n\n')
    if(updated.length<=1600)write(updated)
    else say('记录空间不足，请先缩短文字再添加。')
    area.current?.focus()
  }
  return <article className="planDetail" data-testid="plan-detail">
    <header>
      <div className="planDayNo">第 {dayNumber(day.num)} 天<span>{day.phase} · {minutes} 分钟</span>{done&&<b>自评完成</b>}</div>
      <h2 data-testid="plan-title">{day.title}</h2>
      <div className="planTargets">
        {isCloud&&<Btn look="primary" icon={ArrowRight} data-testid="plan-simulate"
          onClick={()=>{simulation.current?.scrollIntoView({block:'start'});simulation.current?.focus({preventScroll:true})}}>开始模拟</Btn>}
        {day.links.map((id,i)=>{
          const l=links[id]
          if(!l)return null
          return <div key={id}>
            <Btn look={!i&&!isCloud?'primary':'soft'} size={15} icon={ArrowRight} disabled={!!busy}
              data-testid={'plan-open-'+id} onClick={()=>open(l.target)}>{!i&&!isCloud&&typeof l.target==='number'?'进入练习 · ':''}{l.name}</Btn>
            <small>{l.status}</small>
          </div>
        })}
      </div>
    </header>
    <ol className="planSteps">{dailyBlocks(minutes).map(([label,duration],i)=>
      <li key={label}><div><b>{label}</b><span>{duration} 分钟</span></div><p>{day.steps[i]}</p></li>)}</ol>
    {day.command&&<div className="planCode">
      <div><span>PowerShell · 工程目录</span><CopyButton text={day.command}/></div>
      <pre>{day.command}</pre>
    </div>}
    {isCloud&&<div ref={simulation} tabIndex={-1} className="planSim"><Budget append={append}/></div>}
    <section className="planEvidence">
      <h3><NotebookPen size={17}/>今天留下什么</h3>
      <p>{day.proof}</p>
      <DraftAlert draft={draft} current={record?.note}/>
      <textarea data-testid="plan-note" ref={area} aria-label={'第 '+day.num+' 天的实战记录'} value={draft.text} maxLength={1600} disabled={!!busy}
        onChange={e=>write(e.target.value)} placeholder="我试了什么？结果怎样？还有什么不能确定？"/>
      <div className="planMeta" role="status" data-testid="plan-note-status">
        <span>{msg||(!draft.stored?'浏览器无法暂存':draft.stale?'请处理保存冲突':changed?'浏览器暂存中，保存后进入导出记录':record?'本机已保存':'写一句验证结果，就可以标记完成。')}</span>
        <span>{draft.text.length} / 1600</span>
      </div>
      <div className="planActions">
        <Btn icon={Save} look="outline" disabled={pending||!changed||(!maySave&&done)} data-testid="plan-save"
          onClick={()=>save(done,false)}>保存记录</Btn>
        <Btn icon={MessageSquare} disabled={pending} data-testid="plan-tutor" title="先预览问题，默认不附笔记" onClick={discuss}>请导师追问</Btn>
        {done&&<Btn disabled={pending} onClick={()=>save(false,false)} data-testid="plan-undo">取消完成</Btn>}
        {(!done||day.num<total)&&<Btn icon={done?ChevronRight:Check} look="primary" disabled={!maySave} data-testid="plan-complete"
          onClick={()=>save(true,true)}>{done?'保存并继续':day.num===total?'标记完成':'完成并继续'}</Btn>}
      </div>
    </section>
  </article>
}
