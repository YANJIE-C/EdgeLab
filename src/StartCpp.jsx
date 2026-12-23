import {useCatalog,useNavigation} from './contexts'
import {useEffect,useState} from 'react'
import {ArrowRight,BookOpen,Check,Compass,RotateCcw} from 'lucide-react'
import {Btn,cx,Inline,Modal} from './shared'
import {startCards as cards} from '../content/cpp-start.mjs'

export default function StartCpp({close}){
  const {data,placement}=useCatalog()
  const {goLesson,openModal}=useNavigation()
  const {record,busy,problem,message,request}=placement
  const records=record.answers
  const [hold,select]=useState(null),[review,inspect]=useState(false)
  const [confirm,ask]=useState(false)
  const index=hold??records.length,q=cards[index]
  const answer=records[index],answered=answer!==undefined
  const done=record.complete
  const gaps=cards.filter(c=>record.gaps.includes(c.id))
  const recommended=gaps[0]?.id||'cpp_project'
  const lesson=id=>data.cpp.find(k=>k.id===id)
  const clearView=()=>{select(null);inspect(false);ask(false)}
  const reload=async()=>{clearView();await request('read')}
  useEffect(()=>{request('read')},[request])
  const again=async()=>{await request('reset');clearView()}
  const go=id=>goLesson(id,false,'why')
  const next=()=>{select(null);inspect(false)}
  const answerWith=async value=>{
    if(await request('append',{index,value}))select(index)
    else clearView()
  }
  const locked=busy||!!problem||record.unsupported||confirm
  const footer=confirm?<><Btn disabled={busy} onClick={()=>ask(false)}>取消</Btn><div className="push"/><Btn data-testid="placement-reset" look="outline" busy={busy} onClick={again}>确认重测</Btn></>:<>
    {!!records.length&&!review&&<Btn data-testid="placement-again" disabled={locked} icon={RotateCcw} onClick={()=>ask(true)} title="重做这份小测">重做</Btn>}
    <div className="push"/>
    {q&&(answered?<Btn disabled={locked} look="primary" onClick={next}>{review?'回到进度':index===cards.length-1?'查看学习建议':'继续下一题'}<ArrowRight size={14}/></Btn>:<Btn disabled={busy} look="outline" onClick={close}>以后继续</Btn>)}
    {!q&&<Btn disabled={locked} look="primary" onClick={()=>goLesson(recommended)}>开始推荐课<ArrowRight size={15}/></Btn>}
  </>
  return <Modal title="C++ 起点小测" icon={Compass} lock={busy} onClose={close} width="610px" foot={footer}>
    <div data-testid="placement" className="startCpp">
      {record.unsupported&&<p role="alert" className="notice warn">这个小测记录需要其他版本的 EdgeLab。已保留原记录，暂不写入。</p>}
      {problem&&<div role="alert" className="notice warn">{problem}<Btn disabled={busy} onClick={reload}>重新读取</Btn></div>}
      {message&&<p className="notice" role="status" data-testid="placement-message">{message}</p>}
      {confirm&&<div className="notice warn">重测会清空这次小测的答案和建议。代码、通过记录、复习间隔都保留。</div>}
      <div data-testid="placement-caption" className="startMeta"><span>{q?'读代码 · '+q.title:'本轮学习建议'}</span><small>{q?index+1:cards.length} / {cards.length}</small></div>
      <div data-testid="placement-steps" className="startSteps">{cards.map((v,i)=><button key={v.id} disabled={locked||i>=records.length} title={v.title} className={cx(i===index&&'here',i<records.length&&(v.value===records[i]?'known':'later'))} onClick={()=>{select(i);inspect(true)}}/>)}</div>
      {q?<div key={q.id}>
        <h3>这段代码最终返回多少？</h3>
        <pre>{q.headers&&<span>{q.headers+'\n\n'}</span>}{q.code}</pre>
        <div data-testid="placement-picks" className="startPicks">{[...q.options,null].map(v=><button key={v??'pass'} className={cx(answered&&q.value===v&&'correct',answer===v&&q.value!==v&&'missed')} disabled={answered||locked} onClick={()=>answerWith(v)}>{v??'还不确定'}</button>)}</div>
        {answered&&<div data-testid="placement-feedback" className="startFeedback" role="status">
          <b className={answer===q.value?'mint':'goldText'}>{answer===q.value?'判断正确':'实际返回 '+q.value}</b>
          <p><Inline>{q.text}</Inline></p>
          <Btn disabled={locked} icon={BookOpen} size={15} onClick={()=>go(q.id)}>先去读「{lesson(q.id).title}」</Btn>
        </div>}
      </div>:done&&<>
        <h3>{gaps.length?'建议先学「'+lesson(recommended).title+'」':'试试综合练习，把判断变成代码'}</h3>
        <p>本次答对 {record.correct} 项。{gaps.length?'下面只列出选错和暂时拿不准的部分，按基础到进阶排列。':'你已经能读懂这几个例子，接下来用真实的 C++ 练习检查是否能独立写出来。'}</p>
        <div data-testid="placement-gaps" className="startGaps">{gaps.map(c=><button key={c.id} disabled={locked} onClick={()=>goLesson(c.id)}><span>{c.title}</span><b>{lesson(c.id).title}</b><ArrowRight size={15}/></button>)}</div>
        <p>点上方进度条回看答案，也可以在图谱中查看每个方向的起点。</p><Btn disabled={locked} data-testid="placement-map" onClick={()=>openModal('skills')}>查看能力图谱</Btn>
      </>}
      {record.revision>0&&!busy&&!problem&&<div data-testid="placement-saved" className="startSaved"><Check size={14}/>本机已保存 · 已答 {records.length} / {cards.length}</div>}
      <small>进度随本机学习记录备份。中途离开后可从学习路线续答。小测只用于定位薄弱点，作业通过数和默写间隔保持不变。</small>
    </div>
  </Modal>
}
