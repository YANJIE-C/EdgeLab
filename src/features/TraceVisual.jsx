import {useState} from 'react'
import {ArrowRight,Layers,Link2,MemoryStick,Network,Undo2} from 'lucide-react'
import {cx,range} from '../shared'

// These labels identify objects in the lesson. They are not addresses captured
// from the user's code, and say nothing about a platform's ABI or stack layout.
function bindings(id,i){
  return {
    cpp_ref:[['0x7F04','原整数'],['0x7F08','独立副本'],['→ 0x7F04','与 total 同一对象']],
    cpp_const:[['0x7F04','配置对象'],['0x7F08','独立副本'],['→ 0x7F04','经 view 只读']],
    cpp_ptr:[['0x7F04','整数对象'],['0x7F10',i>=3?'存着 nullptr':'存着 0x7F04'],[i>=3?'无目标':'→ 0x7F04',i>=3?'不解引用':'指向 ms']],
    cpp_cursor:[['0x7F10','p 指向 x['+(i>=5?1:0)+']'],['0x7F18','指向 x['+(i>=3?1:0)+']'],['→ 0x7F10','与 p 共用']],
    cpp_move:[['0x7F04',i<2?'源对象':i<4?'link 绑定在此':'本例手动写入 −1'],['0x7F08','拷贝构造'],['0x7F0C','移动构造']]
  }[id]
}

function Scope({guard,i,row}){
  const [early,toggle]=useState(false)
  const depth=guard?Number(row[3]):i===0?1:i<=2?2:i===3?1:0
  const levels=guard?[['Guard a','归还外层配额',1,4],['Guard b','先归还内层配额',2,3]]:
    [['Result out','保存独立副本',0,4],['Result local','只在内层生效',1,3]]
  const exiting=early&&guard&&depth>0
  return <div className="memoryDiagram" data-testid="scope-stack" data-active={exiting?0:depth}>
    <div className="scopeBands">{levels.map(([name,tip,born,end],j)=>{
      const status=i<born?'等待构造':i>=end||exiting?'已析构':'存活'
      return <div key={name} data-state={status} style={{marginLeft:j*19}}>
        <span>{j?'└':'┌'}</span><code>{name}</code><i>{tip}</i><b>{status}</b>
      </div>
    })}</div>
    {guard?<><div className="traceOptions"><span>对照路径</span>
      <button data-testid="early-return" disabled={!depth} aria-pressed={exiting} onClick={()=>toggle(!early)}>
        <Undo2 size={13}/>{exiting?'查看正常路径':'此处提前 return used'}
      </button></div>
      <div className="pathNote" data-testid="scope-order">{exiting?
        <>先取返回值 <b>{depth}</b> → {depth===2?'~Guard(b) → ':''}~Guard(a) → used 归零。调用者得到 <b>{depth}</b>。</>:
        ['准备构造 a','a 已占用一份配额','若现在离开两层作用域，先析构 b，再析构 a。','~Guard(b) → 只剩 a','~Guard(a) → 全部归还','正常路径返回 0'][i]}</div>
    </>:<div className="pathNote">{['外层 out 先构造。','同一时刻有两个对象。','复制内容，不延长 local 的寿命。','local 已析构，out 仍有自己的 7。','先取得整数 7，再离开函数并销毁 out。'][i]}</div>}
  </div>
}

function Buffer({slice,reuse,i,row}){
  const [wide,setWide]=useState(false),[offset,point]=useState(0)
  const values=slice?[2,5,9]:row[2].replace(/[[\]\s]/g,'').split(',')
  const initial=reuse?2:1
  const size=values.length,min=slice?3:i?4:initial
  // Never suggest that reserve returns an exact capacity. Show the guaranteed
  // prefix only. The two hypothetical capacities are for the pointer probe.
  const slots=wide&&!slice?6:min
  const read=slice&&i>0,selected=read?offset+1:-1
  return <div data-testid="buffer-strip" className="memoryDiagram">
    <div className="stripLegend"><span>{slice?'x · 数组长度':'size'} <b>{size}</b></span>
      <span>{slice?'p 后可读 '+(read?'2 项':'—'):'capacity ≥ '+min+(wide?' · 假设起始为 6':'')}</span></div>
    <div className="slotRow" style={{'--slot-count':slots}}>{range(slots).map(j=>
      <div key={j} data-slot={j} data-valid={j<size} className={cx(j===selected&&'addressed',read&&j===0&&'beforeStart')}>
        <small>{slice?'x':'v'}[{j}]</small><b>{values[j]??'·'}</b>
      </div>)}</div>
    {slice?<><div className="traceOptions"><span>试读 p[k]</span>{[0,1,2].map(k=>
      <button key={k} disabled={!read} aria-pressed={read&&offset===k} onClick={()=>point(k)}>k = {k}</button>)}</div>
      <div className={cx('pathNote',selected===3&&'risk')} data-testid="pointer-outcome">
        {!read?'p 还没有初始化。':selected===3?'p + 2 是尾后指针。解引用 p[2] 会越界。':'p['+offset+'] → x['+selected+'] → '+values[selected]}
      </div></>:<>
      <div className="traceOptions"><span>假设初始容量</span>{[initial,6].map(k=><button key={k} aria-pressed={wide===(k===6)} onClick={()=>setWide(k===6)}>{k}</button>)}</div>
      <div className={cx('pathNote',i>0&&!wide&&'risk')} data-testid="pointer-outcome">
        {i===0?'若此时保存 old = v.data()，下一步它还能用吗？':wide?'容量已够，无须重分配。old 仍指向首元素。':'原容量不足 4，发生重分配。old 已失效，须重新取 data()。'}
        {slots>size&&' 虚线格尚无元素，不能用下标读写。'}
      </div></>}
  </div>
}

function Ownership({id,i,row}){
  const weak=id==='cpp_weak',unique=id==='cpp_unique'
  const [probe,setProbe]=useState(false)
  const owners=weak?[i<3?'a':'',i>=2&&i<4?'p':'']:unique?[i<2?'a':'b']:[i<3?'a':'',i>=1?'b':'']
  const handles=owners.filter(Boolean),live=handles.length>0,canTry=weak&&i>=1
  const borrowed=canTry&&probe&&live
  const n=handles.length+Number(borrowed)
  return <div className="memoryDiagram" data-testid="ownership-graph" data-strong={unique?undefined:n} data-weak={unique?undefined:canTry?1:0}>
    <div className="objectFlow">
      <div className="handleList">{handles.map(h=><code key={h}>{h}</code>)}
        {borrowed&&<code>试取 q</code>}
        {(canTry||unique&&i>=1)&&<code className="borrowed">{unique?'view':'w'}</code>}
      </div>
      <ArrowRight size={16}/>
      {unique?<span className="ownerRule">独占<br/>无控制块</span>:<div className="controlBlock" data-testid="control-block">
        <small>控制块</small><div>强 <b>{n}</b> · 弱 <b>{canTry?1:0}</b></div>
      </div>}
      <ArrowRight size={16} className={live?'':'expired'}/>
      <div className={cx('heapValue',!live&&'expired')} data-testid="managed-object"><small>int 对象</small><b>{live?weak?'8':row[4]:'已析构'}</b></div>
    </div>
    {weak&&<div className="traceOptions"><span>额外借用</span><button data-testid="lock-probe" aria-pressed={probe} disabled={!canTry} onClick={()=>setProbe(!probe)}>{probe?'结束试取':'试试 q = w.lock()'}</button></div>}
    <div className="pathNote" data-testid="ownership-note">
      {unique?i?'view 只借用。从 a 移交给 b 不会移动整数本身。整数销毁后不能再读 *view。':'a 独占这个整数。移动后 a 将变空。':
        weak&&!live?(probe?'lock() 返回空。':'强引用归零。')+'w 仍在，控制块保留，销毁 w 后才释放。':
        borrowed?'试取成功，q 临时多持有一份强引用。结束试取或切到下一行就释放 q。':
        '按图中外部句柄计数。'+(canTry?'虚线 w 不延长对象寿命。':'最后一个强引用放手时销毁对象。')}
    </div>
  </div>
}

export default function TraceVisual({l,i,row,prev}){
  const id=l.id,meta=bindings(id,i)
  const scope=['cpp_life','cpp_raii'].includes(id),buffer=['cpp_vector','cpp_slice','cpp_reuse'].includes(id)
  const ownership=['cpp_unique','cpp_shared','cpp_weak'].includes(id)
  const [Icon,title,kind]=scope?[Layers,'作用域与析构次序','scope']:buffer?[MemoryStick,'连续内存与可读范围','buffer']:ownership?[Network,'所有权与借用','owners']:[Link2,meta?'对象与指向':'逐行状态','bindings']
  return <>
    <div data-testid="trace-caption" data-kind={kind} className="memoryLegend"><span><Icon size={14}/>{title}</span><small>独立示例 · 非调试器</small></div>
    <div data-testid="trace-cells" className={cx('traceCells',meta&&'withMemory')}>
      {l.columns.map((name,j)=>{
        const value=row[j+2],vacant=value==='—',tag=meta?.[j]
        return <div key={j} className={cx(vacant?'vacant':value!==prev?.[j+2]?'updated':'',!vacant&&tag?.[0].startsWith('→')&&'alias')}>
          <small>{name}</small><strong key={value}>{value}</strong>
          {tag&&(vacant?<span>{id==='cpp_ptr'&&j===2?'无写入':'未创建'}</span>:<><code>{tag[0]}</code><span>{tag[1]}</span></>)}
        </div>
      })}
    </div>
    {meta&&<div className="memoryCaption">地址仅作示意 · 优化后对象可能留在寄存器中</div>}
    {scope&&<Scope key={i} guard={id==='cpp_raii'} i={i} row={row}/>}
    {buffer&&<Buffer key={id} slice={id==='cpp_slice'} reuse={id==='cpp_reuse'} i={i} row={row}/>}
    {ownership&&<Ownership key={i} id={id} i={i} row={row}/>}
  </>
}
