import {usePreference} from './usePreference'
import {meaningfulAnswer} from './features/InterviewTools'
import Review from './features/Review'
import Skills from './features/Skills'
import {useCatalog,useJournalState,usePracticeState,useNavigation} from './contexts'
import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,CalendarCheck2,Check,ChevronRight,Code2,Download,FileCode2,FlaskConical,MessageCircle,NotebookPen,Search,Sparkles} from 'lucide-react'
import {api,Btn,CopyButton,cx,dateLabel,Empty,Modal,Note,saveDownload,Switcher,two,useStored} from './shared'
import {guide} from './Source'
import {cardsFor,jobs} from './interviewBank'
import {special} from './SyntaxHelp'
import {walkCase} from './explain'

const sources={course:['练习',Code2],files:['代码库',FileCode2],source:['源码',FileCode2],paper:['论文',BookOpen],interview:['面试',MessageCircle],note:['笔记',NotebookPen],lab:['实验',FlaskConical],syntax:['语法',Code2],tools:['工具',Sparkles]}
const stem=(d=new Date())=>[d.getFullYear(),two(d.getMonth()+1),two(d.getDate())].join('-')
const today=t=>!!t&&stem(new Date(t))===stem()
const byStart=n=>guide.find(s=>s.a<=n&&s.b>=n)
const plain=v=>String(v||'').replace(/\s+/g,' ').trim()
const short=(t,max=72)=>t.length>max?t.slice(0,max-1)+'…':t
const md=s=>String(s).replace(/[\\\x60*_<>\[\]!#]/g,'\\$&')
const journeys=guide.map(s=>({kind:'source',id:s.a,title:s.title,hint:'stream.cu · L'+s.a+'–'+s.b,where:[s.a,s.b],extra:s.group+' '+s.kernel+' '+s.detail+' '+s.q}))

function catalog(ctx,items){
  const {data,notes,journal}=ctx
  const courses=[...data.lessons,data.free].map((l,i)=>({kind:'course',id:l.id,title:l.title,hint:l===data.free?'本地 C++17':(l.cpp?'C++ '+two(data.cpp.indexOf(l)+1):two(i+1))+' · '+data.units[l.unit],extra:[l.file,l.signature,l.request,l.concept,l.objective,l.why,l.choice,l.terms?.map(t=>t[0]).join(' ')].join(' ')}))
  const interviews=cardsFor(data.lessons).map(c=>({kind:'interview',id:c.id,title:c.title,hint:'90 秒口述',extra:c.q}))
  const papers=items.map(item=>({kind:'paper',id:item.key,title:item.title,hint:item.venue||item.authors||'文献',extra:[item.authors,item.date,item.doi,...item.tags].join(' '),item,pdf:item.pdfs[0]}))
  const tools=[['devices','检查显卡状态','RTX 3060 4090 4070 SUPER L20'],['record','导入实验数据','CSV JSON P50 P95 P99 Jetson 树莓派'],['cache','对照缓存开关','缓存样例'],['compare','比较部署性能','显存 延迟']].map(([id,title,hint])=>({kind:'lab',id,title,hint}))
  for(const [id,title,hint] of [['blueprint','研究方向与构建计划','多工科适配 接入 Codex Gemini 定制计划与题库'],['skills','6 维岗位能力图谱','学习计划 成长中心 能力训练'],['today','今日训练','错题清零 新课推进 面试突击'],['growth','复习与错题','导出学习记录'],['workshop','给自己加一课','项目实战 导入新题'],['history','查看代码历史','恢复旧版'],['syntax','C++ 语法速查','读代码 指针 const 类型'],['start-cpp','C++ 起点小测','回炉 自测 找到薄弱点']])tools.push({kind:'tools',id,title,hint})
  const syntax=special.map(([key,code,why],i)=>({kind:'syntax',id:'term-'+i,title:code,hint:why,extra:key,query:code}))
  const annotations=[]
  for(const [key,body] of Object.entries(notes)){
    if(!body?.trim())continue
    const [kind,id,n]=key.split(':'),meta=journal.meta[key]||{}
    let place,info=''
    if(kind==='lab')place={kind:'lab',id:'record',noteId:id,title:meta.title||id}
    if(kind==='source')place=journeys.find(s=>String(s.id)===id)
    if(kind==='code')place=courses.find(c=>c.id===id)
    if(kind==='interview')place=interviews.find(c=>c.id===id)
    if(kind==='paper'){
      const doc=papers.find(v=>v.item.pdfs.some(p=>p.key===id))
      if(doc)place={...doc,pdf:doc.item.pdfs.find(p=>p.key===id),page:+n||1}
      info=n==='index'?'索引文本':'第 '+n+' 页'
    }
    const title=place?.title||meta.title||('文档 '+id)
    const group=({source:'源码',lab:'实验',code:'实训',paper:'阅读',interview:'面试'})[kind]||'笔记'
    annotations.push({kind:'note',id:key,place,title,at:meta.at||0,body,extra:body,group,hint:[group,info,meta.at&&dateLabel(meta.at)].filter(Boolean).join(' · ')})
  }
  annotations.sort((a,b)=>b.at-a.at)
  const lines=data.source.code.split('\n')
  const source=journeys.map(r=>({...r,code:lines.slice(r.where[0]-1,r.where[1])}))
  return {annotations,records:[...courses,...source,...annotations,...tools,...papers,...interviews,...syntax]}
}

function locate(item,terms){
  const source=item.kind==='source'
  const haystack=[item.title,item.hint,item.extra,item.id].join(' ').toLowerCase()
  let target=0,lineMatch=false
  for(const term of terms){
    const n=source&&/^l?\d{1,3}$/.test(term)?Number(term.replace(/^l/,'')):0
    if(n&&n>=item.where[0]&&n<=item.where[1]){target=n;lineMatch=true;continue}
    if(source&&/^l\d+$/.test(term))return null
    if(haystack.includes(term))continue
    if(!source)return null
    const off=item.code.findIndex(s=>s.toLowerCase().includes(term))
    if(off<0)return null
    if(!target)target=item.where[0]+off
  }
  if(!target)return item
  return {...item,exactLine:lineMatch,where:[target,target],hint:'stream.cu · L'+target+'　'+item.code[target-item.where[0]].trim()}
}

const modes=[
  ['learn','新课推进','15 min',['动手','复盘','表达'],[7,4,4]],
  ['review','错题清零','10 min',['重试','归因','迁移'],[5,3,2]],
  ['interview','面试突击','15 min',['取证','口述','自评'],[5,6,4]]
]
function Today({act}){
  const {stats,data,rec,lesson:current}=useCatalog()
  const {journal,notes,settings,changeSettings}=useJournalState()
  const [mode,setMode]=usePreference(journal,'sessionMode','learn','session-mode')
  const [cache,remember]=useStored('session-topics-'+data.spaceId,{})
  const [session,name,,labels,times]=modes.find(m=>m[0]===mode)||modes[0]
  const review=session==='review',interview=session==='interview'
  const candidate=review?rec.undone[0]||rec.decisions[0]||rec.due[0]||rec.weak[0]:
    interview?data.lessons.find(t=>journal.tags[t.id]==='again')||data.lessons.find(t=>stats.progress[t.id]?.cleared&&journal.tags[t.id]!=='done'):rec.next
  const id=session==='learn'?settings.trainingDay===stem()?settings.trainingId:null:cache?.[session]?.day===stem()?cache[session].id:null
  const l=data.lessons.find(t=>t.id===id)||candidate||rec.next
  const p=stats.progress[l.id]||{}
  const job=jobs.find(v=>v.id===settings.track)||jobs[0]
  const choose=trainingId=>{
    if(session==='learn')changeSettings({trainingId,trainingDay:stem()})
    else remember(c=>({...c,[session]:{id:trainingId,day:stem()}}))
  }
  useEffect(()=>{if(id!==l.id)choose(l.id)},[l.id,session])
  const src=l.lines?byStart(l.lines[0]):guide.find(s=>s.lesson===l.id)
  const sourceKey=src?'source:'+src.a:'code:'+l.id
  const interviewKey='interview:'+l.id
  const done=k=>!!notes[k]?.trim()&&today(journal.meta[k]?.at)
  const solved=t=>today(t?.lastPassAt||t?.cleared)&&t?.status==='pass'
  const hasWork=solved(p)
  const practice={kind:'course',id:l.id,title:l.title,desc:p.lastMistake&&!p.cleared?p.lastMistake.tip:p.cleared&&!hasWork?'不看旧答案，默写一次。原文件会保留。':l.objective,done:hasWork,review:!!p.cleared&&!hasWork}
  const note={kind:src?'source':'course',id:src?.a||l.id,where:src&&[src.a,src.b],note:true,title:src?'读懂 '+src.kernel+' · L'+src.a+'–'+src.b:l.cpp?'换个场景解释选择':'记录一个边界条件',desc:src?(l.id==='thread_index'?'在 routes 里，块号和块内编号分别决定了什么？':src.q)+' 把解释写进源码笔记。':l.transfer||'在练习笔记里，写下一个容易出错的输入和你的推导。',done:done(sourceKey)}
  const speak={kind:'interview',id:l.id,title:'给面试官讲一遍',desc:l.interview,done:done(interviewKey)&&meaningfulAnswer(notes[interviewKey])}
  const decision=review&&p.decision?.mistakes>0&&!p.lastMistake
  const feedback=journal.tags[l.id]
  const tasks=interview?[
    {...note,title:'准备一个可核对的证据',desc:'在'+(src?'源码':'练习')+'笔记写下关键输入、限制条件和可以复现的现象。'},
    {...speak,title:'限时 90 秒，完整讲一遍'},
    {...speak,rubric:true,title:'对照要点后自评',desc:'标记“还需再练”或“能讲清了”。这里沿用你为本题保存的自评。',done:!!feedback&&speak.done}
  ]:review?[
    decision?{kind:'course',id:l.id,part:'case',title:'重新判断 · '+l.title,desc:l.quiz[0],done:today(p.decision.at)&&p.decision.correct}:
      {...practice,title:(p.cleared?'独立重写 · ':p.attempts?'重试用例 · ':'预防练习 · ')+l.title},
    {...note,title:'把出错条件写清楚',desc:'在'+(src?'源码':'练习')+'笔记写出触发条件、原来的假设和修正办法。'},
    {...speak,title:'换一个输入会怎样？',desc:'在面试回答里举出一个新的边界用例，解释为什么需要这条判断。'}
  ]:[practice,note,speak]
  const score=tasks.filter(t=>t.done).length,next=tasks.find(t=>!t.done)
  const count=data.lessons.filter(k=>solved(stats.progress[k.id])).length
  const dailyReport=()=>{
    const body=['# 今日训练 · '+stem(),'',md(l.title)+' · '+job.name+' · '+name,'',
      ...tasks.flatMap((t,i)=>['## '+labels[i]+' · '+(t.done?'已完成':'待完成'),'',md(t.desc),'',
        md(t.note?notes[sourceKey]||'待补充':t.kind==='interview'&&(!interview||i===1)?notes[interviewKey]||'待作答':
          interview?feedback==='done'?'能讲清了':feedback==='again'?'还需再练':'待自评':t.done?'今天已通过。':'今天待核验。'),''])]
    saveDownload('EdgeLab-'+stem()+'-'+l.id+'.md',body.join('\n'),'text/markdown')
  }
  return <section data-testid="daily-plan" className="daily">
    <div data-testid="session-modes" className="sessionModes" role="group" aria-label="训练模式">
      {modes.map(([k,t,time])=><button data-testid={'mode-'+k} key={k} aria-pressed={session===k} onClick={()=>setMode(k)}>{t}<span>{time}</span></button>)}
    </div>
    <header>
      <div><span>{stem()}　/　{job.name}</span><h2>{score===3?'这一轮已完成':interview?'用证据讲清一次取舍':review?'定位原因，换个输入再试':next===tasks[0]?'先动手写，再讲清楚':next===tasks[1]?'把思路写进笔记':'最后试一次口述'}</h2>
        <small className="dayStats"><em>今天通过 {count} 题</em><em>{rec.due.length} 题到期</em><em>{next?'预计还需 '+tasks.reduce((s,t,i)=>s+(t.done?0:times[i]),0)+' 分钟':'已完成'}</em></small>
      </div>
      <div className="dailyRing" style={{'--arc':score*120+'deg'}}><b>{score}<span>/3</span></b></div>
    </header>
    {review&&!candidate&&<p data-testid="no-issues">没有待修正或到期的题目。可以选一道练习提前预防常见错误。</p>}
    <div data-testid="daily-pick" className="dailyPick">
      <span>本轮主题</span>
      <select aria-label="选择训练主题" value={l.id} onChange={e=>choose(e.target.value)}>{data.lessons.map((v,i)=><option key={v.id} value={v.id}>{two(i+1)} · {v.title}</option>)}</select>
      <div className="push"/>
      {current.unit>=0&&current.id!==l.id&&<Btn onClick={()=>choose(current.id)}>换成当前题</Btn>}
      {(candidate||rec.next).id!==l.id&&<Btn title={review?'优先处理未通过的练习和场景判断':interview?'优先选择标记要再练的题目':rec.reason} onClick={()=>choose((candidate||rec.next).id)}>按进度推荐</Btn>}
    </div>
    <div data-testid="daily-steps" className="dailySteps">{tasks.map((t,i)=>{
      const Icon=t.done?Check:sources[t.kind][1]
      return <button key={i} data-testid={'daily-step-'+i} className={cx(t.done?'complete':t===next?'next':'')} onClick={()=>act(t)}>
        <i><Icon size={18}/></i><span><small>{two(i+1)} · {labels[i]}　{times[i]} 分钟</small><b>{t.title}</b><em>{t.desc}</em></span><ChevronRight size={17}/>
      </button>
    })}</div>
    {p.lastMistake&&!hasWork&&<details className="dailyTip"><summary>查看上次出错的线索</summary><p>{p.lastMistake.tip}</p>
      {p.lastMistake.test&&<ol>{walkCase(l.id,p.lastMistake.test).map((t,i)=><li key={i}>{t}</li>)}</ol>}</details>}
    <div data-testid="daily-bottom" className="dailyBottom">
      <Btn icon={Download} disabled={score===0} onClick={dailyReport}>导出本轮复盘</Btn><div className="push"/>
      {next?<Btn look="primary" onClick={()=>act(next)}>继续训练<ArrowRight size={15}/></Btn>:<Btn look="soft" onClick={()=>act({kind:'tools',id:'growth'})}>查看进度<ArrowRight size={15}/></Btn>}
    </div>
    <p>{interview?'准备笔记、写下回答、完成自评。':decision?'今天答对场景题、保存对应笔记、写下回答。':'今天通过代码测试、保存对应笔记、写下回答。'}时间是训练预算，完成标记只记录练习行为。</p>
  </section>
}

export default function Hub({initial,close}){
  const ctx={...useCatalog(),...useJournalState(),...useNavigation(),...usePracticeState()}
  const {openModal,go,showAssist,goLesson,goSource,goInterview,goPaper,goLab,goFile,work,notes,tell}=ctx
  const [mode,change]=useState(initial),[q,edit]=useState(''),[index,choose]=useState(0),[tag,filter]=useState('all')
  const [papers,set]=useState(null),[focus,select]=useState(null)
  const input=useRef(null),active=useRef(null)
  useEffect(()=>{
    if(!['search','notes'].includes(mode)||papers)return
    let live=true
    api('papers').then(v=>{if(live)set(v.items)}).catch(()=>{if(live)set([])})
    return()=>{live=false}
  },[mode,papers])
  useEffect(()=>{
    if(mode!=='today'&&!focus)requestAnimationFrame(()=>input.current?.focus())
  },[mode,focus])
  const [myFiles,foundFiles]=useState([])
  useEffect(()=>{
    if(mode!=='search')return
    let live=true
    const t=setTimeout(()=>api('files',{op:'list',query:q.trim()}).then(v=>{
      if(live)foundFiles(v.rows.filter(f=>!f.folder).map(f=>({kind:'files',title:f.name,id:f.path,where:f.line,
        hint:f.path+(f.line?' · 第 '+f.line+' 行':''),extra:f.snippet||''})))
    }).catch(()=>{}),120)
    return ()=>{live=false;clearTimeout(t)}
  },[mode,q])
  const {annotations,records}=catalog(ctx,papers||[])
  records.push(...myFiles)
  const terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const pool=mode==='notes'?annotations:records.filter(r=>tag==='all'||tag===r.kind)
  const rank=r=>terms.reduce((n,t)=>n+(r.title.toLowerCase().includes(t)?3:0)+(r.kind==='note'?1:0),r.exactLine?10:0)
  const list=pool.map(r=>locate(r,terms)).filter(Boolean).sort((a,b)=>rank(b)-rank(a))
  const at=Math.min(index,list.length-1)
  useEffect(()=>{active.current?.scrollIntoView({block:'nearest'})},[at,q,tag,mode,focus])
  const act=async item=>{
    if(!item)return
    if(item.kind==='note')return select(item.id)
    if(item.kind==='syntax'||(item.kind==='tools'&&item.id==='syntax')){
      close();go('learn');showAssist('syntax',item.query||work.selection);return
    }
    if(item.kind==='tools')return openModal(item.id)
    close()
    if(item.kind==='source')goSource(item.where,!!item.note)
    if(item.kind==='interview')goInterview(item.id,item.rubric)
    if(item.kind==='paper')goPaper(item.item,item.pdf,item.page)
    if(item.kind==='lab')goLab(item.id,item.noteId)
    if(item.kind==='files')goFile({path:item.id,line:item.where})
    if(item.kind==='course'){
      if(await goLesson(item.id,!!item.review,item.part)){
        work.setTab(item.note?'notes':'tests')
        if(!item.note)requestAnimationFrame(()=>document.querySelector('.theory')?.scrollTo({top:0}))
      }
    }
  }
  const keys=e=>{
    if(!list.length||e.nativeEvent?.isComposing)return
    if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();choose((at+(e.key==='ArrowUp'?-1:1)+list.length)%list.length)}
    if(e.key==='Enter'){e.preventDefault();act(list[at])}
  }
  const reset=tab=>{change(tab);choose(0);edit('');filter('all');select(null)}
  const current=focus&&annotations.find(v=>v.id===focus)
  const exportNotes=()=>{
    const body=list.flatMap(v=>['## '+md(v.title),'',md(v.hint),'',md(v.body),''])
    saveDownload('EdgeLab-笔记-'+stem()+'.md',['# 我的学习笔记','',...body].join('\n'),'text/markdown')
    tell('已导出当前筛选的 '+list.length+' 条笔记。')
  }
  return <Modal width={mode==='search'?'715px':'795px'} title={mode==='search'?'全局搜索':mode==='notes'?'我的笔记':'学习计划与 6 维岗位能力图谱'} icon={mode==='search'?Search:mode==='notes'?NotebookPen:CalendarCheck2} onClose={close}>
    <div data-testid="hub" className="hub">
      <Switcher className="hubModes" items={[[ 'today','今日训练'],['skills','能力图谱'],['growth','复习与错题'],['notes','我的笔记'],['search','全局搜索']]} value={mode} onChange={reset}/>
      {mode==='today'?<Today act={act}/>:mode==='skills'?<Skills/>:mode==='growth'?<Review/>:focus?<div className="notePreview">
        <div className="row"><Btn icon={ArrowLeft} onClick={()=>select(null)}>返回列表</Btn><div className="push"/><CopyButton text={notes[focus]||''} label="复制笔记"/></div>
        <h3>{current?.title||'编辑笔记'}</h3><small>{current?.hint}</small>
        <Note id={focus} rows={10}/>
        {current?.place?<Btn icon={ArrowUpRight} look="soft" onClick={()=>act({...current.place,note:true})}>回到对应{sources[current.place.kind][0]}</Btn>:<p>笔记已独立保存。重新选择原 PDF 或连上 Zotero 后可以继续阅读。</p>}
      </div>:<>
        <div className="hubInput"><Search size={18}/><input ref={input} type="search" aria-label="搜索学习内容" placeholder={mode==='notes'?'搜索笔记全文、标题或页码':'搜索课程、语法、文件、源码行号、论文或笔记'} value={q} onChange={e=>{edit(e.target.value);choose(0)}} onKeyDown={keys}/><kbd>↑ ↓</kbd><kbd>Enter</kbd></div>
        {mode==='search'?<div className="hubTags">{[['all','全部'],...Object.entries(sources).map(([k,s])=>[k,s[0]])].map(([k,t])=><button className={cx(k===tag&&'active')} key={k} onClick={()=>{filter(k);choose(0);input.current?.focus()}}>{t}</button>)}</div>:
          <div className="row hubNotes"><small>{list.length} 条笔记 · 最近修改优先</small><div className="push"/><Btn look="outline" icon={Download} disabled={!list.length} onClick={exportNotes}>导出筛选结果</Btn></div>}
        <div className="hubResults scroll" role="listbox" aria-label="搜索结果">
          {list.map((v,i)=>{
            const [name,Icon]=sources[v.kind]
            return <button key={v.kind+v.id} ref={at===i?active:null} role="option" aria-selected={at===i} onClick={()=>act(v)}>
              <Icon size={17}/><span><b>{v.title}</b><small>{v.hint}{v.body?'　·　'+short(plain(v.body)):''}</small></span>
              <em>{name}</em><ChevronRight size={14}/>
            </button>
          })}
          {!list.length&&<Empty icon={mode==='notes'?NotebookPen:Search} title={mode==='notes'&&!q?'你记下的内容会集中在这里':'没有找到匹配项'}>可以按页记论文笔记，也可以在源码和代码区记录理解。</Empty>}
        </div>
        <div className="hubFooter">{mode==='notes'?'含论文、练习、源码笔记和面试回答。只导出当前筛选结果。':list.length+' 项 · '+(papers?'搜索仅在本机进行':'正在读取本机文献…')}</div>
      </>}
    </div>
  </Modal>
}
