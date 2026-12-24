import {useNavigation,useCatalog,usePracticeState} from '../../contexts'
import {useEffect,useRef,useState} from 'react'
import {BookA,FileCode2,Maximize2,Minimize2,Sparkles,X} from 'lucide-react'
import {Btn,cx} from '../../shared'
import Coach,{lessonContext} from '../../Coach'
import {SourceCompare} from './LinkedMaterial'
import SyntaxHelp from '../../SyntaxHelp'

export default function AssistantDock(){
  const {assist,setAssist,view}=useNavigation()
  const {lesson:l}=useCatalog()
  const {work}=usePracticeState()
  const [wide,expand]=useState(false),[seen,keep]=useState(false),back=useRef(null),dock=useRef(null)
  const open=!!assist,tab=assist?.tab,activeTab=useRef(tab)
  activeTab.current=tab
  useEffect(()=>{
    if(open){
      keep(true)
      back.current=document.activeElement
      requestAnimationFrame(()=>{
        if(!dock.current||dock.current.contains(document.activeElement))return
        dock.current.querySelector('[data-testid="assistant-'+(activeTab.current||'coach')+'"]')?.focus({preventScroll:true})
      })
    }else{
      expand(false)
      if(view==='learn')back.current?.focus?.({preventScroll:true})
      back.current=null
    }
  },[open])
  if(!seen&&!open)return null
  return <aside ref={dock} className={cx('assistDock',wide&&'wide')} hidden={!open} aria-label="学习助手" data-testid="assistant">
    <div data-testid="tab-strip" className="tabRow" role="group" aria-label="辅助工具">
      {[[Sparkles,'coach','导师对话'],[BookA,'syntax','语法速查'],[FileCode2,'source','源码对照']].map(([Icon,id,label])=>
        <button data-testid={'assistant-'+id} title={id==='source'?'SENSORLAB 源码对照':id==='coach'?'Codex / Gemini 导师':label} className={cx(tab===id&&'active')} aria-pressed={tab===id} key={id}
          onClick={()=>setAssist({tab:id,query:id==='syntax'?work.selection:''})}><Icon size={15}/>{label}</button>)}
      <span className="push"/>
      <Btn title={wide?'并排显示':'放大助手'} icon={wide?Minimize2:Maximize2} onClick={()=>expand(!wide)}/>
      <Btn title="收起助手" icon={X} onClick={()=>setAssist(null)}/>
    </div>
    <div hidden={tab!=='coach'} className="coachSlot">
      <Coach key={l.id} scope={'code-'+l.id} context={lessonContext(l,work)} visible={view==='learn'&&tab==='coach'}
        suggestions={l.cpp?['逐个解释选中代码里的符号','为什么适合这个场景？举个反例','别给答案，问我下一步该观察谁']:undefined}/>
    </div>
    {tab==='source'&&<SourceCompare key={l.id}/>}
    <div hidden={tab!=='syntax'} className="syntaxSlot"><SyntaxHelp request={assist}/></div>
  </aside>
}
