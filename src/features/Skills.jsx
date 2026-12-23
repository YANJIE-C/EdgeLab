import {startCards} from '../../content/cpp-start.mjs'
import {useEffect,useState} from 'react'
import {ArrowRight,ChevronRight,Compass} from 'lucide-react'
import {useCatalog,useNavigation} from '../contexts'
import {Btn,two} from '../shared'

// One primary competency per built-in lesson. Imported courses remain in review
// until their author gives them an explicit mapping.
export const skills=[
  ['ref_ptr','引用与指针','值、引用与指针语义','在函数签名里说明哪些参数能改、哪些允许为空。','cpp_ref cpp_ptr cpp_const cpp_slice cpp_cursor cpp_values cpp_loop'],
  ['lifecycle','作用域','对象寿命与 RAII 守卫','指出资源取得与释放的位置，逐条检查提前返回。','cpp_life cpp_raii cpp_class'],
  ['containers','缓冲复用','容器容量与缓冲复用','用 size、容量和失效条件解释如何复用缓冲区。','cpp_vector cpp_reuse cpp_range cpp_sort cpp_optional cpp_project'],
  ['ownership','所有权','移动、智能指针与泛型','给异步回调选一种安全的所有权策略，并说明对象何时销毁。','cpp_move cpp_unique cpp_shared cpp_weak cpp_lambda cpp_template cpp_callable cpp_forward'],
  ['cuda_grid','线程与访存','CUDA 线程网格与访存','用输入形状推导线程映射，定位越界与多余的访存。','thread_index bounds grid_size layout weights segments fusion sensor_mask dot_product softmax gru_gate warp_lane reduction bank ring reuse'],
  ['perf_eval','部署评测','端侧延迟分位与能耗口径','用同一口径比较中位数、尾延迟和每次推理的能耗。','p95 speed int8 energy']
].map(([id,short,label,goal,ids])=>({id,short,label,goal,ids:ids.split(' ')}))

function mapRows(data,progress,record){
  return skills.map(axis=>{
    const lessons=axis.ids.map(id=>data.lessons.find(l=>l.id===id)).filter(Boolean)
    const done=lessons.filter(l=>progress[l.id]?.cleared)
    const solo=done.filter(l=>progress[l.id]?.independent)
    const ratio=done.length/(lessons.length||1)
    const applicable=startCards.filter(c=>axis.ids.includes(c.id))
    const diagnosis=applicable.filter(c=>startCards.indexOf(c)<record.answers.length)
    const correct=diagnosis.filter(c=>!record.gaps.includes(c.id)).length
    const gaps=diagnosis.filter(c=>record.gaps.includes(c.id))
    const gap=gaps.find(c=>!progress[c.id]?.cleared)
    const next=lessons.find(l=>progress[l.id]?.decision?.correct===false)||
      lessons.find(l=>progress[l.id]?.attempts&&!progress[l.id]?.cleared)||
      lessons.find(l=>l.id===gap?.id)||lessons.find(l=>!progress[l.id]?.cleared)||lessons.find(l=>!progress[l.id]?.independent)||lessons[0]
    return {...axis,lessons,done,solo,ratio,next,diagnosis,correct,gaps,assessed:applicable.length}
  })
}

function Chart({rows,index,select}){
  function point(i,r=1){
    const rad=(i-1.5)*Math.PI/3
    return [160+Math.cos(rad)*93*r,139+Math.sin(rad)*93*r]
  }
  const polygon=radius=>rows.map((r,i)=>point(i,radius(r)).join(',')).join(' ')
  return <svg viewBox="0 0 320 278" className="growthRadar" aria-label="六个方向的本地练习通过比例" data-testid="skill-chart">
    {[.25,.5,.75,1].map(r=><polygon key={r} points={polygon(()=>r)} fill="none" stroke="var(--border-default)"/>)}
    {rows.map((row,i)=>{const [x,y]=point(i);return <path key={row.id} d={'M160,139 L'+x+' '+y} stroke="var(--border-strong)" strokeDasharray="3 4"/>})}
    <polygon fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" points={polygon(row=>row.ratio)}/>
    {rows.map((row,i)=>{
      const [x,y]=point(i,row.ratio),[tx,ty]=point(i,1.4)
      return <g key={row.id} role="button" tabIndex={0} aria-pressed={i===index}
        aria-label={row.label+'，通过 '+row.done.length+' 题'} onClick={()=>select(i)}
        onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select(i)}}}>
        <circle cx={x} cy={y} r="3.5" fill="var(--accent)" pointerEvents="none"/>
        <rect x={tx-36} y={ty-12} width="72" height="24" rx="4" fill={i===index?'var(--accent-soft)':'transparent'}/>
        <text x={tx} y={ty+4} textAnchor="middle" fontSize="12" fill={i===index?'var(--accent)':'var(--text-body)'}>{row.short}</text>
      </g>
    })}
  </svg>
}

export default function Skills(){
  const {data,stats,lesson,placement}=useCatalog()
  const {record,request}=placement
  useEffect(()=>{request('read')},[request])
  const {goLesson,openModal}=useNavigation()
  const rows=mapRows(data,stats.progress,record)
  const [index,select]=useState(()=>Math.max(0,rows.findIndex(row=>row.ids.includes(lesson.id))))
  const row=rows[index],first=row.next,p=stats.progress[first?.id]
  const decision=p?.decision?.correct===false
  return <section data-testid="skill-map" className="skillMap">
    <header><Compass size={17}/><h3>6 维岗位能力图谱</h3><span>按本地通过题数计算</span></header>
    <div className="placementBand" data-testid="skill-placement">
      <div>
        <b>起点小测</b>
        <span>{record.unsupported?'记录版本不同，请保留原文件':record.revision?'已答 '+record.answers.length+' / '+startCards.length+' · 答对 '+record.correct:'9 道 C++ 读代码题'}</span>
        <small>各方向的小测结果单列，未作答的部分留空。下方图谱只统计动手通过的题。</small>
      </div>
      <Btn look="outline" data-testid="open-diagnosis" onClick={()=>openModal('start-cpp')}>{record.complete?'回看小测':record.answers.length?'继续小测':'开始小测'}</Btn>
    </div>
    {record.answers.length>0&&<div className="diagnosisList" data-testid="skill-diagnosis">
      {rows.map((r,i)=><button key={r.id} aria-pressed={index===i} onClick={()=>select(i)}>
        <span>{r.short}</span>
        <b>{r.diagnosis.length?'答对 '+r.correct+' / '+r.diagnosis.length:r.assessed?'未答':'未测此项'}</b>
      </button>)}
    </div>}
    {placement.problem&&<small role="alert">{placement.problem}</small>}
    <div className="skillOverview">
      <Chart rows={rows} index={index} select={select}/>
      <div className="skillList">{rows.map((r,i)=><button key={r.id} data-testid={'skill-'+r.id}
        aria-pressed={i===index} onClick={()=>select(i)}>
        <div><span>{two(i+1)}</span>{r.label}<b>{r.done.length} / {r.lessons.length}</b></div>
        <i><em style={{width:r.ratio*100+'%'}}/></i>
      </button>)}</div>
    </div>
    <div className="skillFocus" data-testid="skill-focus">
      <div><h3>{row.label}</h3><p>{row.goal}</p>{row.gaps.length>0&&<p data-testid="focus-gaps" className="gapFeedback">小测建议回看「{row.gaps.map(c=>c.title).join('」「')}」</p>}<small>已独立通过 {row.solo.length} 题 · {first?'建议练习「'+first.title+'」':'当前没有关联课程'}</small></div>
      {first&&<Btn look="primary" icon={ArrowRight} onClick={()=>goLesson(first.id,!!p?.cleared&&!decision,decision?'case':null)}>{decision?'重新判断':p?.cleared?'开始默写':'动手练习'}</Btn>}
    </div>
    <div className="skillPills">{row.lessons.map(l=><button key={l.id} data-testid={'focus-'+l.id} onClick={()=>goLesson(l.id)}>{stats.progress[l.id]?.cleared?'✓ ':''}{l.title}<ChevronRight size={12}/></button>)}</div>
    <p>图谱只覆盖内置练习。每题计入一个主方向，重复通过不累计。每条轴代表对应课程的通过比例，面试表现还需要结合项目和口述判断。</p>
  </section>
}
