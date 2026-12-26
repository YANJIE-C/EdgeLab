import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowRight,BookOpen,Boxes,Check,CheckCircle2,ChevronRight,Download,ExternalLink,FileCode2,GraduationCap,Lightbulb,Play,RefreshCw,RotateCcw,Star} from 'lucide-react'
import {useCatalog,useNavigation,usePracticeState} from '../../contexts'
import {api,Btn,CopyButton,Modal,saveDownload,two} from '../../shared'
import {chapters,chapterUrl,repositories,snapshotDate} from '../../../content/course-sources.mjs'
import {lessons,matches,recommended,topics} from '../../../content/toolkit-lessons.mjs'
import {demos} from '../../../content/toolkit-demos.mjs'
import {askTutor} from './askTutor'
import '../../styles/toolkit.css'

const ids=topics.flatMap(t=>t.units)
const valid=id=>typeof id==='string'&&ids.includes(id)
const engines={cpp:'本机 C++17 · WebAssembly',torch:'本机 Python · CPU',extra:'本机 Python · 独立环境'}
const templateNames={pytorch_cuda_ext:'PyTorch 扩展',cmake_cuda_engine:'CMake 与 CUDA',trt_pipeline:'TensorRT',nsight_roofline:'Nsight',triton_fused_op:'Triton'}
const localState=(prefix,id)=>{
  try{
    const row=JSON.parse(localStorage.getItem(prefix+id))
    const first=typeof row?.first==='string'?row.first.slice(0,48):''
    const second=typeof row?.second==='string'?row.second.slice(0,48):''
    const one=Boolean(row?.one&&matches(lessons[id].accept,first))
    return {first,second,one,done:Boolean(one&&row?.done&&matches(lessons[id].answers,second))}
  }catch{return {first:'',second:''}}
}

function useShelf(prefix,initial){
  const [id,select]=useState(()=>{
    if(initial)return initial
    try{
      const old=localStorage.getItem(prefix+'current')
      if(valid(old))return old
    }catch{/* Can still use the lesson in this window. */}
    return ids[0]
  })
  const [rows,set]=useState(()=>Object.fromEntries(ids.map(k=>[k,localState(prefix,k)])))
  const [volatile,warn]=useState(false)
  const write=(key,value)=>{try{localStorage.setItem(prefix+key,value)}catch{warn(true)}}
  const selectUnit=key=>{
    if(!valid(key))return
    select(key)
    write('current',key)
  }
  const update=patch=>{
    const next={...rows[id],...patch}
    set(prev=>({...prev,[id]:next}))
    write(id,JSON.stringify(next))
  }
  useEffect(()=>{
    function sync(e){
      if(!e.key?.startsWith(prefix))return
      const key=e.key.slice(prefix.length)
      if(valid(key))set(prev=>({...prev,[key]:localState(prefix,key)}))
    }
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[prefix])
  return {id,rows,selectUnit,update,volatile}
}

function Chapter({entry,offline}){
  const [key,note]=entry
  const [current,set]=useState(null),[busy,wait]=useState(false)
  const c=chapters[key],repo=repositories[c.repo]
  const verify=async()=>{
    wait(true)
    try{set(await api('scaffold',{op:'source-status',answer:key}))}
    catch{set({ok:false,message:'核验暂不可用，保留收录时的记录。'})}
    finally{wait(false)}
  }
  const verified=current?.ok
  return <article className="kitSource" data-testid={'kit-source-'+key}>
    <div className="kitRow">
      <a href={chapterUrl(key)} target="_blank" rel="noopener noreferrer" className="kitLink">
        {c.title} <ExternalLink size={13}/></a><span>{c.kind}</span>
      <span className="kitStar" title="仓库 Star 数"><Star size={13}/>{(verified?current.stars:repo.stars).toLocaleString('en-US')}</span>
    </div>
    <p>{note}</p>
    <div className="kitRow kitMeta">
      <span>{c.repo}</span>
      <span>文件提交 {verified?current.updated:c.updated}</span>
      <a href={chapterUrl(key,true)} target="_blank" rel="noopener noreferrer" title={'查看收录时的文件 '+c.updated}>收录版</a>
      {!offline&&<Btn icon={RefreshCw} size={12} busy={busy} onClick={verify} data-testid={'kit-verify-'+key}
        title="只向 GitHub 核对仓库和本章路径。结果缓存 10 分钟。">核验</Btn>}
    </div>
    {current&&<p role="status" className="kitStatus">{verified?
      '已核验 · '+new Date(current.checked).toLocaleTimeString('zh-CN')+' · '+(current.archived?'仓库已归档':current.rev===c.rev?'文件提交未变':'文件提交有变化，阅读前可对照收录版')
      :current.message}</p>}
  </article>
}

function Exercise({lesson:l,row,update,next,level,last}){
  const [reveal,hint]=useState(false),[tried,retry]=useState(false)
  const input=useRef(null)
  const field=row.one?'second':'first',value=row[field]
  const [left,right]=l.code.split('___')
  const advance=e=>{
    e.preventDefault()
    if(!matches(row.one?l.answers:l.accept,value)){
      retry(true)
      input.current?.focus()
      return
    }
    update(row.one?{done:true}:{one:true})
    retry(false)
    hint(false)
    if(!row.one)input.current?.focus()
  }
  return <section className="kitTask" data-testid="kit-task">
    <div className="kitRow">
      <b>{row.done?'两题通过':row.one?'2 / 2　换个条件':'1 / 2　动手填空'}</b>
      {row.one&&<Btn icon={RotateCcw} size={13} data-testid="kit-redo" onClick={()=>{
        update({one:false,done:false,first:'',second:''})
        hint(false)
        retry(false)
      }}>重做本节</Btn>}
    </div>
    {!row.one&&<p>{l.task}</p>}
    <pre><code>{left}<mark>{row.one?row.first.trim():'___'}</mark>{right}</code></pre>
    {row.one&&<p className="kitGood" role="status"><CheckCircle2 size={16}/>{l.result}</p>}
    {row.one&&<p>{l.question}</p>}
    {row.done?<div data-testid="kit-complete">
      <p><b>你的回答　{row.second.trim()}</b>　{l.explain}</p>
      <div className="kitRow"><Btn icon={ArrowRight} look="primary" onClick={next} data-testid="kit-next">{last?'综合实战':level?'下一方向':'进入进阶'}</Btn></div>
    </div>:<form onSubmit={advance}>
      <div className="kitRow">
        <input aria-label={row.one?'换题答案':'代码填空'} ref={input} value={value} maxLength={48} data-testid="kit-input" autoComplete="off" spellCheck={false}
          placeholder={row.one?'填你的判断':'填写空缺部分'} onChange={e=>{update({[field]:e.target.value});retry(false)}}/>
        <Btn type="submit" look="primary" disabled={!value.trim()} data-testid="kit-check">检查答案</Btn>
        <Btn icon={Lightbulb} size={15} onClick={()=>hint(!reveal)} data-testid="kit-hint" aria-expanded={reveal}>{reveal?'收起':'提示'}</Btn>
      </div>
      {(reveal||tried)&&<p role="status" className="kitHint" data-testid="kit-help">{tried?'再看一下。':''}{row.one?l.transferHint:l.hint}</p>}
    </form>}
  </section>
}

function Example({id,preview}){
  const [result,set]=useState(null),[waiting,busy]=useState(false)
  const request=useRef(null)
  useEffect(()=>()=>request.current?.abort(),[])
  const demo=demos[id]
  const run=async()=>{
    set(null)
    busy(true)
    request.current=new AbortController()
    try{set(await api('scaffold',{op:'kit-run',answer:id},request.current.signal))}
    catch(e){if(e.name!=='AbortError')set({ok:false,message:e.message})}
    finally{busy(false)}
  }
  return <div className="kitExample" data-testid={'kit-demo-'+id}>
    <div className="kitRow">
      {!preview&&<Btn icon={Play} size={15} look="outline" busy={waiting} onClick={run} data-testid={'kit-run-'+id}>{waiting?'正在运行…':'运行示例'}</Btn>}
      <span>{preview?'预览模式 · 仅阅读':engines[demo.engine]}</span>
      <Btn icon={Download} size={14} onClick={()=>saveDownload(demo.file,demo.source)} data-testid={'kit-file-'+id}>{demo.file}</Btn>
    </div>
    {result&&<div role="status" data-testid={'kit-output-'+id}>
      {result.ok?<><pre>{result.output}</pre>{result.warning&&<p>{result.warning}</p>}</>:<p className="kitHint">{result.message}</p>}
    </div>}
    <details>
      <summary>查看可运行源码</summary>
      <div className="kitRow"><small>仅运行内置示例，改写请下载到 VS Code。</small><CopyButton text={demo.source} label="复制源码"/></div>
      <pre tabIndex={0}>{demo.source}</pre>
    </details>
  </div>
}

function KitProject({preview}){
  const [error,report]=useState(''),[busy,wait]=useState(false)
  const download=async()=>{
    wait(true)
    report('')
    try{
      const reply=await api('scaffold',{op:'kit-archive'})
      if(!reply.ok||!reply.zip)throw Error(reply.message||'工程生成失败。')
      const binary=Uint8Array.from(atob(reply.zip),s=>s.charCodeAt(0))
      saveDownload('edge-toolkit.zip',binary,'application/zip')
    }catch(e){report(e.message)}
    finally{wait(false)}
  }
  return <section className="kitProject" data-testid="kit-project">
    <h3>综合实战 · 从采样到服务</h3>
    <p>把特征拼接、分类器和接口串起来。先预测主传感器掉线时会发生什么，再用本机的四条请求核对。</p>
    <Example id="project" preview={preview}/>
    {!preview&&<div className="kitRow">
      <Btn onClick={download} icon={Download} busy={busy} look="primary" data-testid="kit-download">下载 VS Code 工程</Btn>
      <span>含 14 个例子、综合项目与测试</span>
    </div>}
    {error&&<p role="alert">{error}</p>}
    <small>解压后打开 edge_toolkit 目录，按 README 操作。首次安装依赖需要联网。工程只包含参考文件和教程链接。</small>
  </section>
}

export default function ToolkitGuide({close}){
  const {data}=useCatalog()
  const {training,view,labTab,ask,goLab,modal}=useNavigation()
  const {work}=usePracticeState()
  const inCourse=training?.active&&view==='learn'
  const preview=data.system.teamPreview
  const suggested=inCourse&&training.day?.lessonDay?recommended(training.day.lessonDay):null
  const prefix='edge:toolkit:v1:'+(data.spaceId||'default')+':'
  const {id,rows,selectUnit,update,volatile}=useShelf(prefix,modal==='kit-today'?suggested:null)
  const topic=topics.find(t=>t.units.includes(id))
  const level=topic.units.indexOf(id)
  const l=lessons[id],row=rows[id]
  const onDay=inCourse&&training.days.find(d=>d.lessonDay===l.day)
  const total=ids.filter(k=>rows[k].done).length
  const [section,show]=useState('lesson')
  const main=useRef(null),reading=useRef(null)
  useLayoutEffect(()=>{
    const body=main.current?.closest('.modalBody')
    if(body)body.scrollTop=0
    if(main.current)main.current.scrollTop=0
  },[id,section])
  const choose=key=>{selectUnit(key);show('lesson')}
  const chooseTopic=t=>choose(t.units[level])
  const openLab=async(tab,unit)=>{
    if(inCourse&&await training.handlers.current.beforeLeave?.()===false)return
    if(work.doc?.dirty&&!await work.flush())return
    close()
    goLab(tab,unit)
  }
  const move=()=>{
    if(id===ids.at(-1))show('project')
    else choose(ids[ids.indexOf(id)+1])
  }
  const help=()=>askTutor(ask,{
    title:topic.name+' · '+l.title,scope:'kit-'+id,
    question:l.scenario+'\n'+(row.one?l.question:l.task+'\n'+l.code),
    suggestions:['请用一个反例解释这里的取舍。','换个输入考考我。','帮我设计一个能暴露错误的测试。'],
    code:[row.first&&'我的填空 '+row.first,row.second&&'我的换题回答 '+row.second].filter(Boolean).join('\n'),label:'本节练习回答',
  })
  const levelNames=['入门','进阶']
  return <Modal title="脚手架" icon={Boxes} onClose={close} width="1040px">
    <div className="kitGuide" data-testid="kit-guide">
      <aside className="kitSidebar" aria-label="脚手架方向">
        <div className="kitIntro"><b>工程练习</b><span data-testid="kit-progress">{total} / {ids.length} 节</span>
          <progress value={total} max={ids.length} aria-label="通过两题的课程数"/>
        </div>
        <nav aria-label="选择方向">
          {topics.map((t,i)=><button type="button" key={t.id} className="kitTopic" data-testid={'kit-topic-'+t.id}
            aria-pressed={section==='lesson'&&topic===t} onClick={()=>chooseTopic(t)}>
            <span>{two(i+1)}</span><div><b>{t.name}</b><small>{t.role}</small></div>
            {t.units.every(k=>rows[k].done)?<CheckCircle2 size={15}/>:<small>{t.units.filter(k=>rows[k].done).length}/2</small>}
          </button>)}
          <button type="button" className="kitTopic kitBundle" aria-pressed={section==='project'} onClick={()=>show('project')} data-testid="kit-bundle">
            <FileCode2 size={17}/><div><b>综合实战</b><small>运行与下载工程</small></div><ChevronRight size={14}/>
          </button>
        </nav>
        <select aria-label="选择脚手架方向" data-testid="kit-select" value={section==='project'?'project':topic.id} onChange={e=>{
          if(e.target.value==='project')show('project')
          else chooseTopic(topics.find(t=>t.id===e.target.value))
        }}>
          {topics.map(t=><option value={t.id} key={t.id}>{t.name} · {t.role}</option>)}
          <option value="project">综合实战 · 工程下载</option>
        </select>
        <small>{volatile?'存储不可用，本次记录仅在窗口内有效。':'两题都通过才计入进度，保存在当前浏览器。'}</small>
      </aside>
      <section className="kitMain scroll" ref={main} tabIndex={0} aria-label="当前课程">
        {section==='project'?<>
          <Btn icon={BookOpen} data-testid="kit-resume" onClick={()=>show('lesson')}>返回 {topic.name} · {levelNames[level]}</Btn>
          <KitProject preview={preview}/>
        </>:<>
          <div className="kitBar">
            <div role="group" className="kitLevels" aria-label="难度">
              {topic.units.map((k,i)=><button key={k} data-testid={'kit-level-'+i} type="button" aria-pressed={i===level}
                onClick={()=>choose(k)}>{levelNames[i]}{rows[k].done&&<Check size={14}/>}</button>)}
            </div>
            {suggested&&id!==suggested&&<Btn size={14} onClick={()=>choose(suggested)} data-testid="kit-recommended">今日推荐</Btn>}
            <Btn icon={BookOpen} size={14} data-testid="kit-jump" title="直接看本节的 GitHub 教程" onClick={()=>{
              reading.current?.focus({preventScroll:true})
              reading.current?.scrollIntoView({block:'start'})
            }}>GitHub</Btn>
            <Btn icon={GraduationCap} size={15} onClick={help} data-testid="kit-ask">问导师</Btn>
          </div>
          <div className="kitLead">
            <h3 data-testid="kit-title">{l.title}</h3>
            <p>{l.scenario}</p>
            <ol className="kitFlow" aria-label="关键步骤">
              {l.flow.map((v,i)=><li key={i}>{i>0&&<ArrowRight size={14}/>}<span>{v}</span></li>)}
            </ol>
            <p><b>为什么这样做　</b>{l.why}</p>
          </div>
          <Exercise key={id} lesson={l} row={row} update={update} next={move} level={level} last={id===ids.at(-1)}/>
          <Example id={id} key={'demo-'+id} preview={preview}/>
          <section className="kitReading" ref={reading} tabIndex={-1} aria-label="GitHub 精读">
            <h3><BookOpen size={16}/>GitHub 精读</h3>
            <p>收录于 {snapshotDate} · ★ 为仓库总数 · 文件提交可能只涉及排版</p>
            {l.readings.map(item=><Chapter key={item[0]} entry={item} offline={preview}/>)}
            {!preview&&<small>点击核验时才向 GitHub 查询仓库与章节路径，结果缓存 10 分钟。</small>}
          </section>
          <section className="kitPractice">
            <h3>自己写一遍</h3>
            <p>{l.build}</p>
            <div className="kitRow">
              {onDay&&<Btn icon={ArrowRight} look="outline" data-testid="kit-day" onClick={async()=>{if(await training.choose(onDay.id))close()}}>第 {onDay.num} 天 · {onDay.title}</Btn>}
              {topic.id==='torch'&&!onDay&&!(view==='lab'&&labTab==='scaffold')&&<Btn icon={ArrowRight} onClick={()=>openLab('scaffold','torch')} data-testid="kit-python">进入 PyTorch 分步课</Btn>}
              {l.template&&<Btn icon={Boxes} data-testid="kit-template" onClick={()=>openLab('mastery',l.template)}>{templateNames[l.template]} 模板</Btn>}
              <Btn icon={FileCode2} data-testid="kit-project-more" onClick={()=>show('project')}>综合实战与下载</Btn>
            </div>
          </section>
        </>}
      </section>
    </div>
  </Modal>
}
