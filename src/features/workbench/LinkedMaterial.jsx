import {useCatalog,useNavigation,useJournalState,usePracticeState} from '../../contexts'
import {useMemo,useState} from 'react'
import {ArrowUpRight,BookOpen,Code2,FileCode,FlaskConical,NotebookPen} from 'lucide-react'
import {api,Btn,CopyButton,cx,Inline} from '../../shared'
import {guide} from '../../Source'
import {localGuide} from '../../ReadingGuide'

const overlaps=(a,b)=>!!a&&!!b&&a[0]<=b[1]&&b[0]<=a[1]
function linkFor(l,data){
  const related=l.cpp?data.edge.find(k=>k.id===l.link):l
  const range=l.lines||related?.lines
  const section=guide.find(s=>s.a<=range?.[0]&&s.b>=range?.[0])||guide.find(s=>s.lesson===related?.id)
  return {range:range||(section&&[section.a,section.b]),section,related}
}
export function SourceCompare(){
  const {lesson:l,data}=useCatalog()
  const {goSource}=useNavigation()
  const {related,range,section}=linkFor(l,data)
  const [line,select]=useState(null)
  const all=useMemo(()=>data.source.code.split('\n'),[data.source.code])
  if(!range||!section)return <section className="sourceCompare scroll">
    <h3>本课没有预设源码范围</h3><p>可以从传感器分配、投影缓存或递推入口开始。</p>
    {guide.filter(g=>[11,89,94,121].includes(g.a)).map(g=><Btn key={g.a} icon={FileCode} onClick={()=>goSource([g.a,g.b])}>L{g.a} · {g.title}</Btn>)}
  </section>
  const [a,b]=range,lines=all.slice(a-1,b)
  const mark=data.source.guide.find(t=>t.line===line)
  return <section className="sourceCompare scroll" data-testid="source-compare">
    <div className="sourceFile"><Code2 size={16}/><b>stream.cu</b><span>L{a}–{b}</span><CopyButton text={lines.join('\n')} label="复制片段"/></div>
    <h3>SENSORLAB · {section.title}</h3>
    {related&&['bank','softmax','gru_gate','int8','project_qdot','project_pool','project_replay'].includes(related.id)&&<p className="bridgeHint">这是用于比较思路的传感器统计示例。具体公式、形状和精度按当前练习的题设理解。</p>}
    {l.cpp&&related&&<p className="bridgeHint">通过「{related.title}」关联。<Inline>{l.transfer}</Inline></p>}
    <p><Inline>{section.detail}</Inline></p>
    <div className="sourceLines" aria-label="只读源码，点行号定位">
      {lines.map((text,i)=><div className={cx('sourceLine',line===a+i&&'selected')} key={i}>
        <button aria-label={'定位第 '+(a+i)+' 行'} aria-pressed={line===a+i} onClick={()=>select(line===a+i?null:a+i)}>{a+i}</button><code>{text||' '}</code>
      </div>)}
    </div>
    {mark&&<div className="sourceExplanation">{mark.notes.map((t,i)=><p key={i}><Inline>{t}</Inline></p>)}</div>}
    <Btn icon={ArrowUpRight} look="soft" data-testid="source-full" onClick={()=>goSource(line?[line,line]:range)}>在源码精读打开{line?' L'+line:'本节'}</Btn>
    <details className="sourceQuiz"><summary>读完想一想</summary><p>{section.q}</p><details><summary>查看解释</summary><p>{section.answer}</p></details></details>
  </section>
}
function collect(l,data,notes,meta){
  const {related,range}=linkFor(l,data)
  const course=id=>!!id&&(id===l.id||id===related?.id)
  const rows=[]
  for(const [key,body] of Object.entries(notes)){
    if(!body?.trim()||key==='code:'+l.id)continue
    const [kind,id,index]=key.split(':')
    const row={key,kind,id,body,at:meta[key]?.at||0}
    if(kind==='source'){
      const g=guide.find(g=>+id>=g.a&&+id<=g.b)
      if(g&&(course(g.lesson)||overlaps(range,[g.a,g.b])))rows.push({...row,title:'源码 · L'+g.a+'–'+g.b+' '+g.title,range:[g.a,g.b]})
    }else if(kind==='paper'){
      const page=localGuide[id]?.[index]
      if((page&&(course(page[2])||overlaps(range,page[3])))||hasReference(body,l,related,range)){
        rows.push({...row,title:(page?.[0]||meta[key]?.title||id)+' · '+(index==='index'?'索引':'第 '+index+' 页'),page:Number(index)||1})
      }
    }else if(kind==='lab'&&(course(id)||hasReference(body,l,related,range))){
      rows.push({...row,title:'实验室 · '+(meta[key]?.title||id)})
    }else if((kind==='code'||kind==='interview')&&course(id)){
      rows.push({...row,title:(kind==='code'?'关联练习':'面试')+' · '+(id===l.id?l.title:related.title)})
    }
  }
  return rows.sort((x,y)=>y.at-x.at)
}
function hasReference(text,l,related,range){
  for(const [,id] of text.matchAll(/(?:#learn\/|课号[：:]?\s*|课号\s*=\s*)([a-zA-Z0-9_-]+)/g))if(id===l.id||id===related?.id)return true
  for(const [,start,end] of text.matchAll(/\bstream\.cu\s*(?:[:：#]\s*)?L?(\d+)(?:\s*[-–—~]\s*L?(\d+))?/gi)){
    if(overlaps(range,[+start,+(end||start)]))return true
  }
  return false
}
export function RelatedNotes(){
  const {data,lesson}=useCatalog()
  const {notes,journal}=useJournalState()
  const {goLab,goSource,goLesson,goPaper,goInterview,tell}=useNavigation()
  const {work}=usePracticeState()
  const rows=useMemo(()=>collect(lesson,data,notes,journal.meta),[lesson,data,notes,journal.meta])
  const [reading,wait]=useState('')
  const jump=async row=>{
    if(row.kind==='source')return goSource(row.range,true)
    if(row.kind==='lab')return goLab('record',row.id)
    if(row.kind==='interview')return goInterview(row.id)
    if(row.kind==='code'){if(await goLesson(row.id))work.setTab('notes');return}
    wait(row.key)
    try{
      const {items}=await api('papers')
      const item=items.find(t=>t.pdfs.some(f=>f.key===row.id))
      if(!item)throw Error('附件暂时不可用，笔记仍可在这里查看。')
      goPaper(item,item.pdfs.find(f=>f.key===row.id),row.page)
    }catch(e){tell(e.message,'warn')}finally{wait('')}
  }
  return <details className="relatedNotes" data-testid="related-notes">
    <summary>关联笔记 · {rows.length}</summary>
    {rows.map(row=>{
      const Icon=({code:Code2,paper:BookOpen,source:FileCode,lab:FlaskConical})[row.kind]||NotebookPen
      return <div className="relatedEntry" key={row.key}><Btn icon={Icon} busy={reading===row.key} onClick={()=>jump(row)}>{row.title}<ArrowUpRight size={13}/></Btn>
        <p>{row.body.slice(0,400)}{row.body.length>400?'…':''}</p></div>
    })}
    <p className="linkGuide">自动关联本课、对应源码段和导读页。也可以在论文或实验笔记写 <code>#learn/{lesson.id}</code> 或 <code>stream.cu L11–16</code> 指定关联。</p>
  </details>
}
