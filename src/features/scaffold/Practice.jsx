import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,Download,FileCode2,Play,RotateCcw,Square} from 'lucide-react'
import Editor from '../../Editor'
import {Btn,saveDownload} from '../../shared'
import {portStarter,portFile} from '../../../content/pack-port.mjs'
import {useLocalPractice} from './useLocalPractice'
import Feedback from './Feedback'

export function DraftAlert({draft,current}){
  if(draft.stale)return <div className="scAlert practiceConflict" role="alert">
    <strong>另一个窗口已经提交了新版，当前内容仍在这里。</strong>
    <details><summary>比较本机新版</summary><pre>{current||'空白'}</pre></details>
    <Btn onClick={draft.keep} data-testid="draft-keep">保留当前内容继续编辑</Btn>
    <Btn onClick={draft.load} data-testid="draft-load">改用本机新版</Btn>
  </div>
  if(!draft.stored)return <div role="alert">浏览器无法暂存。离开前请提交或复制草稿。</div>
  return null
}

function Instructions({port}){
  return <div className="scGuide">
    <div className="studySmall">{port?'移植到 C++17':'关掉提示，从空白写'}</div>
    {port?<><p>设备每次送来一条两路观测。用 C++ 整理成模型需要的四个数，再与 Python 约定的输出核对。</p>
      <p className="studyContract">Pair 有两个浮点数，Row 有四个。x 和 mask 按只读引用传入，返回一个新的 Row。</p>
      <details className="scWords"><summary>看懂函数头</summary>
        <p>using 给类型取短名字。std::array 的第二个参数是元素个数。下标从 0 开始。out 用空花括号初始化，每个位置都从 0 开始。</p>
      </details>
      <details className="scWords"><summary>怎样从一列推到四列？</summary>
        <p>先写 A 再写 B，前两列只保留在线读数。把两路标记按同样顺序放到下标 2 和 3。运行后看第一处不同的列。</p>
      </details>
      <details className="scWords"><summary>测试过后，怎么带走？</summary>
        <p>下载的文件包含你的函数和七组检查。能使用本地编译器时，在该目录用 C++17 编译 pack_check.cpp。程序正常退出且返回 0 表示全部符合预期。内置工具使用 WebAssembly，不用它推断设备速度。</p>
      </details>
    </>:<><p>写出 <code>def pack(x, mask):</code>。练习已导入 torch，输入是两张同样大小的浮点数表，每行一条记录，每列一路传感器。</p>
      <p className="studyContract">每一行先放全部可见读数，再放全部在线标记。失联处填 0，真实的零仍然在线。要能处理两路和三路。</p>
      <p>先在纸上推一行。输入 <code>[-3, 7, 0]</code>，标记 <code>[1, 0, 1]</code>。你预计返回几列？哪一格能证明第三路在线？</p>
      <p>只检验输出，是否借助过提示由你自己记录。换成三路只验证预处理，原来的四列分类器无法直接接收六列。</p>
    </>}
  </div>
}

export default function Practice({state,mode,open}){
  const {space,desk,action,busy}=state
  const port=mode==='port',record=desk[mode],file=port?'pack.cpp':'pack.py'
  const initial=port?record?.code??portStarter:record?.passed?'':record?.code??''
  const draft=useLocalPractice(space,mode,record,initial)
  const [result,show]=useState(null),[warning,warn]=useState('')
  const handle=useRef(null),anchor=useRef(null)
  const blocked=Boolean(busy||state.conflict)
  const available=port?!desk.disabled:desk.available
  const code=draft.text
  const tested=record?.code===code&&record?.passed
  const checked=tested||result?.ok
  const submit=async()=>{
    if(blocked||draft.stale||!available||!code.trim())return
    show(null)
    const response=await action(mode,{code,rev:draft.rev})
    if(!response||response.stale)return
    if(!response.result.environment)draft.saved(response[mode])
    show(response.result)
  }
  const change=text=>{
    if(blocked)return
    if(text.length>4000){
      warn('最多 4000 字符，已保留原稿。')
      const e=handle.current
      queueMicrotask(()=>{if(e&&e===handle.current&&e.getValue()===text)e.setValue(code)})
      return
    }
    show(null);warn('');draft.edit(text)
  }
  const gotoLine=(lineNumber,column=1)=>{
    const e=handle.current
    e?.setPosition({lineNumber,column});e?.revealLineInCenter(lineNumber);e?.focus()
  }
  useEffect(()=>{handle.current?.updateOptions({readOnly:blocked})},[blocked])
  useEffect(()=>{if(result)anchor.current?.scrollIntoView({block:'nearest'})},[result])
  const markers=result?.line?[{line:result.line,column:result.column||1,message:result.message,severity:'error'}]:[]
  return <article className="studyLesson" data-testid={'practice-'+mode}>
    <header className="studyHero">
      <div className="studySmall"><span>双传感器分类器</span><span>{port?'C++17 · 输入处理':'PyTorch · 独立复写'}</span></div>
      <h1>{port?'用 C++ 重写输入处理':'没有起始代码，还能写出 pack 吗？'}</h1>
    </header>
    <div className="studyWrite">
      <Instructions port={port}/>
      <section className="scLab">
        <div className="scTask"><p>{port?'补全 pack，保留原有类型和函数头。点击编译后逐列对照结果。':'这里和第一节的草稿分开保存。先自己写，有困难再回看第一课。'}</p></div>
        <DraftAlert draft={draft} current={record?.code}/>
        {warning&&<p role="alert">{warning}</p>}
        {!available&&<div className="scAlert">当前运行环境不可用，可以先写草稿。{!port&&<Btn onClick={()=>open('project')}>查看运行环境</Btn>}</div>}
        <div className="scEditor">
          <div className="scToolbar"><FileCode2 size={15}/><b>{file}</b><span className="push"/>
            <small data-testid="practice-save">{busy?'检查中…':draft.stale?'需要比较版本':!draft.stored?'尚未暂存':record?.code===code?'本机已提交':code===initial?'独立练习':'浏览器已暂存'}</small>
          </div>
          <div className="scMonaco" data-testid="sc-editor" style={{'--lines':port?11:6}}>
            <Editor value={code} handle={handle} filename={'guided/'+file} language={port?'cpp':'python'} markers={markers}
              ariaLabel={port?'C++ 预处理编辑器':'独立复写编辑器'} onChange={change} run={submit} save={()=>draft.edit(code)}/>
          </div>
          <div className="scTools">
            {busy&&!port?<Btn onClick={state.cancel} icon={Square}>停止</Btn>:<Btn look="primary" busy={!!busy} disabled={blocked||draft.stale||!available||!code.trim()}
              icon={Play} data-testid="practice-run" onClick={submit}>{port?'编译并核对':'测试新输入'}</Btn>}
            {checked&&<Btn icon={Download} data-testid="practice-download" onClick={()=>saveDownload(port?'pack_check.cpp':'pack.py',
              port?portFile(code):'import torch\n\n'+code.trimEnd()+'\n')}>下载{port?'带测试的 C++ 文件':'函数'}</Btn>}
            {!port&&checked&&<Btn icon={RotateCcw} disabled={blocked} onClick={()=>change('')}>再写一遍</Btn>}
          </div>
          {result||busy||tested?<Feedback state={{desk,row:{passed:tested},unit:{id:'pack'},result,busy:busy?'check':''}}
            next={()=>open('map')} gotoLine={gotoLine} anchor={anchor} nextText="回到实战记录"
            runningText={port?'首次编译要加载本地工具，等待几秒钟。':undefined}/>:<div className="scConsole"><p>按 Ctrl + Enter 运行。{port?'会检查负数、小数、真实的零和失联。':'答题时不提供参考答案，提交后会标出第一处差异。'}</p></div>}
        </div>
        <div className="studyBottom">
          <Btn icon={ArrowLeft} disabled={blocked} onClick={()=>open(port?'cpp_loop':0)}>{port?'回顾循环和下标':'回看第一课'}</Btn>
          {record?.passed&&!checked&&<Btn data-testid="practice-last" icon={Download}
            onClick={()=>saveDownload(port?'pack_check.cpp':'pack.py',port?portFile(record.code):'import torch\n\n'+record.code.trimEnd()+'\n')}>下载上次通过的代码</Btn>}
        </div>
      </section>
    </div>
  </article>
}
