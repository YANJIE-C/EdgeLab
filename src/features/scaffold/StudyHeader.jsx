import {useEffect,useRef} from 'react'
import {Check} from 'lucide-react'

export default function StudyHeader({index,total,course,minutes,title,screen,locked,step,seen,passed,applied}){
  const head=useRef(null)
  useEffect(()=>{
    const pane=head.current?.closest('.studyPage')
    if(pane)pane.scrollTop=0
  },[screen,index,course])
  return <header className="studyHero" ref={head}>
    <div className="studySmall"><span>{course}</span><span>第 {String(index+1).padStart(2,'0')} / {total} 节</span><span>约 {minutes} 分钟</span></div>
    <h1>{title}</h1>
    <nav aria-label="本节步骤" className="studyStages">
      {[['see','看例子',seen],['write','动手写',passed],['recall','换题验证',applied]].map(([key,label,done],i)=>
        <button type="button" key={key} data-testid={'study-stage-'+key} aria-current={screen===key?'step':undefined} onClick={()=>step(key)}
          disabled={Boolean(locked||(key==='recall'&&!passed))}>
          <span>{done?<Check size={13}/>:i+1}</span>{label}
        </button>)}
    </nav>
  </header>
}
