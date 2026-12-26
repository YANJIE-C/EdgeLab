import {useEffect,useRef,useState} from 'react'
import {BookOpen,Boxes,FolderPlus,ChevronDown,Check,Code2,Compass,Download,FileCode2,FlaskConical,GraduationCap,LayoutGrid,LibraryBig,List,Moon,Sun} from 'lucide-react'
import {Mark,cx} from '../../shared'
import {useCatalog,useNavigation,usePracticeState} from '../../contexts'
import {units} from '../../../content/scaffold.mjs'

const actions=[
  ['learn','完整实训台',GraduationCap],['papers','论文库',LibraryBig],['files','代码库',Code2],
  ['lab','实验台',FlaskConical],['source','源码精读',FileCode2],['interview','面试训练',BookOpen],
]
export default function Navigation({state,open,mode,track,cppId,locked}){
  const {go,goLab,openModal,theme,switchTheme}=useNavigation()
  const {desk,index}=state
  const {work}=usePracticeState()
  const {data,stats}=useCatalog()
  const cpp=mode==='cpp'
  const [menu,show]=useState('')
  const ref=useRef(null),last=useRef(null)
  useEffect(()=>{
    if(!menu)return
    const out=e=>{if(!ref.current?.contains(e.target))show('')}
    const escape=e=>{if(e.key==='Escape'){show('');last.current?.focus()}}
    window.addEventListener('pointerdown',out)
    window.addEventListener('focusin',out)
    window.addEventListener('keydown',escape)
    return ()=>{
      window.removeEventListener('pointerdown',out)
      window.removeEventListener('focusin',out)
      window.removeEventListener('keydown',escape)
    }
  },[menu])
  const toggle=key=>event=>{last.current=event.currentTarget;show(v=>v===key?'':key)}
  const select=target=>{show('');open(target)}
  const done=desk.units.filter(r=>r.passed).length
  const applied=desk.units.filter(r=>r.transfer).length
  const cppDone=data.cpp.filter(l=>stats.progress[l.id]?.cleared).length
  return <header className="studyNav"><div className="studyBrand"><Mark size={29}/><b>EdgeLab</b><span>端侧推理</span></div>
    <nav ref={ref} aria-label="学习与工具">
      {mode!=='code'&&!cpp&&<button type="button" onClick={()=>select(track)} disabled={locked} data-testid="study-return">返回练习</button>}
      <div>
        <button type="button" onClick={toggle('lessons')} disabled={locked} aria-expanded={menu==='lessons'} data-testid="study-lessons"><List size={16}/>课程目录<ChevronDown size={13}/></button>
        {menu==='lessons'&&<div className="studyPop studyList" data-testid="study-list">
          <div className="studyTracks">
            <button type="button" data-testid="study-python" aria-pressed={!cpp} onClick={()=>select('code')}>PyTorch 工程</button>
            <button type="button" data-testid="study-cpp-course" aria-pressed={cpp} onClick={()=>select('cpp')}>C++ 基础</button>
          </div>
          {cpp?<><header><b>C++17 分步练习</b><small>{cppDone} / {data.cpp.length} 通过</small></header>
            {data.cppUnits.map((group,k)=>{
              const lessons=data.cpp.filter(l=>l.stage===k)
              return <details className="studyGroup" key={group} open={lessons.some(l=>l.id===cppId)}>
                <summary>{group}<small>{lessons.filter(l=>stats.progress[l.id]?.cleared).length} / {lessons.length}</small></summary>
                {lessons.map(l=><button key={l.id} type="button" data-testid={'study-lesson-'+l.id} onClick={()=>select(l.id)}
                  aria-current={l.id===cppId?'step':undefined}>
                  <span>{stats.progress[l.id]?.cleared?<Check size={15}/>:String(data.cpp.indexOf(l)+1).padStart(2,'0')}</span>
                  <b>{l.title}</b><small>{l.mins} 分钟</small></button>)}
              </details>
            })}</>:<><header><b>双传感器分类器</b><small data-testid="study-counts">代码 {done}/{units.length} · 换题 {applied}/{units.length}</small></header>
          {units.map((u,i)=>{
            const r=desk.units[i]
            return <button type="button" key={u.id} data-testid={'sc-unit-'+u.id} onClick={()=>select(i)}
              aria-current={i===index?'step':undefined}>
              <span>{r.passed?<Check size={15}/>:String(i+1).padStart(2,'0')}</span><b>{u.title}</b>
              <small>{r.transfer?'换题通过':r.passed?'待换题':r.attempts||r.quiz||r.code!==u.starter?'继续练习':u.minutes+' 分钟'}</small>
            </button>
          })}</>}
          <button type="button" className="studyTheme" data-testid="study-toolkit" onClick={async()=>{
            show('')
            if(cpp&&work.doc?.dirty&&!(await work.flush()))return
            if(await state.flush())openModal('kit-guide')
          }}><Boxes size={15}/>脚手架<small>入门 / 进阶</small></button>
          <div className="studyMore">
            <button type="button" onClick={()=>select('map')} data-testid="sc-tab-map"><Compass size={15}/>就业路线</button>
            {!cpp&&<button type="button" onClick={()=>select('project')} data-testid="sc-tab-project"><Download size={15}/>联调与下载</button>}
          </div>
        </div>}
      </div>
      <div>
        <button type="button" onClick={toggle('tools')} disabled={locked} aria-expanded={menu==='tools'} data-testid="study-tools"><LayoutGrid size={15}/>工具<ChevronDown size={13}/></button>
        {menu==='tools'&&<div className="studyPop studyTools" data-testid="study-tool-list">
          {actions.map(([id,title,I])=><button type="button" key={id} data-testid={'study-go-'+id} onClick={async()=>{
            show('')
            if(cpp&&work.doc?.dirty&&!(await work.flush()))return
            if(await state.flush()){
              if(id==='lab')goLab('bench')
              else go(id)
            }
          }}><I size={16}/>{title}</button>)}
          <button type="button" data-testid="study-startup" onClick={async()=>{
            show('')
            if(cpp&&work.doc?.dirty&&!(await work.flush()))return
            if(await state.flush())openModal('startup')
          }}><FolderPlus size={16}/>从空白开始<small>启动设置</small></button>
          <button type="button" className={cx('studyTheme',theme)} onClick={()=>{switchTheme();show('')}}>{theme==='dark'?<Sun size={16}/>:<Moon size={16}/>}{theme==='dark'?'切换浅色':'切换深色'}</button>
        </div>}
      </div>
    </nav>
  </header>
}
