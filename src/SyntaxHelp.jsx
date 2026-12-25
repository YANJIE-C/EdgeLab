import {useCatalog,useNavigation} from './contexts'
import {useState,useEffect,useRef} from 'react'
import {ArrowRight,Download,Pencil,Plus,Search,Trash2,Upload,Zap} from 'lucide-react'
import {Btn,cx,Inline,saveDownload} from './shared'
import {fuzzyLookupSyntax,SYNTAX_CATEGORIES,useCustomSyntax} from './syntaxCatalog'

export const special=[
 ['&','int& r = n;','声明中的 & 让 r 成为 n 的别名。写 r 就会写到 n。','cpp_ref'],
 ['&','int* p = &n;','表达式里的 & 取出 n 的地址，让指针 p 记录它。','cpp_ptr'],
 ['&','[&n]{ return n; }','捕获列表里按引用使用外部 n。调用发生时 n 必须还活着。','cpp_lambda'],
 ['&','mask & flag','两个整数之间的 & 做按位与，两个数的同一位都为 1 时才保留 1。','sensor_mask'],
 ['&&','ready && valid','两边是条件时表示逻辑与。左侧为假，右侧就不会求值。','cpp_project'],
 ['&&','Frame&& f','具体类型后的 && 表示右值引用。即便如此，单独用有名字的 f 时表达式还是左值。','cpp_move'],
 ['&&','template<class T> void take(T&& x)','T 在此次调用中推导时，T&& 是转发引用。结合 std::forward<T>(x) 保留传入时的值类别。','cpp_forward'],
 ['*','int* p = &x;','声明中的星号表示 p 是指针，能保存整数对象的地址。','cpp_ptr'],
 ['*','*p = 8;','这里解引用 p 并写入 8。先确认 p 指向仍存活且可写的对象。两个数之间的星号才表示乘法。','cpp_ptr'],
 ['const int*','const int* p = &n;','p 可以改指向，但不能通过 p 修改整数。int const* 与这里含义相同。','cpp_ptr'],
 ['int* const','int* const p = &n;','p 自己的地址值固定。它指向的对象是可写 int，可用 *p 改值。','cpp_ptr'],
 ['const int*&','const int*& cursor','从 cursor 往外读，它引用的是一个指针，这个指针指向只读整数。函数能推进调用者的 cursor。','cpp_cursor'],
 ['const','int read() const;','成员函数参数列表后面的 const 表示通过 this 使用对象时，普通非 mutable 数据成员为只读。','cpp_class'],
 [':: std','std::vector<int> data;','双冒号限定名字的作用域。这里在标准库的 std 命名空间下寻找 vector。','cpp_vector'],
 ['<> 模板','std::vector<float>','尖括号给出模板实参。这里元素类型是 float，圆括号才是函数调用或初始化时常用的符号。','cpp_template'],
 ['[] 下标','samples[i]','用下标取元素。对于 n 个普通元素，合法下标从 0 到 n−1。','cpp_loop'],
 ['[] 捕获','[limit](int x){ return x > limit; }','Lambda 的方括号说明从外部保存什么。圆括号是每次传入的形参，花括号内是真正执行的语句。','cpp_lambda'],
 ['->','ptr->value','对普通指针等同于 (*ptr).value。先通过有效指针找到对象，再读其成员。','cpp_project'],
 ['->','[](int x) -> bool { return x > 0; }','参数列表后的箭头用来写返回类型。这里回调返回布尔值。','cpp_lambda'],
 ['. 成员','record.ms','对象用点读取成员。指针访问它所指对象的成员通常用箭头。','cpp_class'],
 ['{} 初始化','std::vector<int> v{3,5};','列表初始化。这里放入两个整数 3 和 5。v(3,5) 则会放入三份 5。','cpp_vector'],
 ['?: 三元','ok ? value : backup','先计算条件，再只对被选中的一个表达式求值。用于二选一的简单表达式。','cpp_optional'],
 [':','Offset(int b) : bias(b) {}','构造函数的初始化列表。bias 在进入函数体前就用 b 初始化。','cpp_class'],
 [':','for (auto& x : frames)','范围 for 中，冒号右侧是遍历范围，左侧声明本轮看到的元素名称。','cpp_range'],
 ['~ 析构','~Lease()','类名前的波浪号引出析构函数。局部对象离开作用域时自动执行清理。','cpp_raii'],
 ['= delete','Lease(const Lease&) = delete;','显式禁用这个复制构造函数。尝试复制会报错，防止两份对象都去归还同一资源。','cpp_raii'],
 ['explicit','explicit Offset(int b)','允许显式地写 Offset{3}，拒绝用 3 悄悄转换成 Offset。','cpp_class'],
 ['decltype','decltype(x)','查询表达式的类型。直接写变量名时保留声明类型。多一层括号时，值类别也会影响结果。','cpp_forward'],
 ['static_cast','static_cast<double>(ms)','显式把表达式转换为 double，放在除法前才能保留小数。','cpp_values'],
 ['||','!best || x < *best','逻辑或左侧为真就跳过右侧。先判断空，避免直接取空对象里的值。','cpp_project'],
 ['= default','Frame(const Frame&) = default;','请求编译器按默认规则生成这个特殊成员函数。若成员无法复制，生成的函数也可能被删除。','cpp_move']
]
const norm=s=>s.toLowerCase().replace(/\s/g,'')
export default function SyntaxHelp({request}){
  const {lesson:l,data}=useCatalog()
  const {goLesson,setAssist,tell}=useNavigation()
  const {items:customItems,addEntry,updateEntry,importEntries,removeEntry}=useCustomSyntax()
  const [query,edit]=useState(''),[cat,setCat]=useState('all'),[adding,setAdding]=useState(false),[editId,setEditId]=useState('')
  const [form,setForm]=useState({langLabel:'C++ / CUDA',symbol:'',aliases:'',signature:'',meaning:'',syntax:'',example:'',pitfall:''})
  const field=useRef(),importRef=useRef(null)
  useEffect(()=>{
    if(request?.tab!=='syntax')return
    if(typeof request.query==='string')edit(request.query.trim().slice(0,120))
    field.current?.focus()
  },[request])
  const basic=special.map(([tag,code,why,id])=>({tag,code,why,id}))
  const allCpp=[...basic,...data.cpp.flatMap(c=>c.terms.map(([code,why])=>({id:c.id,code,why,tag:c.title})))]
  const key=norm(query)
  const scoredCpp=(cat==='all'||cat==='cpp')?allCpp.map((v,index)=>{
    const tag=norm(v.tag),code=norm(v.code),terms=norm(v.why)
    const score=!key?(v.id===l.id?20:1):key===tag||key===code?40:code.startsWith(key)?32:code.includes(key)?24:tag.includes(key)?20:terms.includes(key)?15:0
    return {...v,index,score}
  }).filter(e=>e.score).sort((a,b)=>b.score-a.score):[]

  const libMatch=fuzzyLookupSyntax(query,{category:cat,customEntries:customItems,limit:key?16:28})
  const libHits=libMatch.hits

  const tokens=Array.from(new Set(query.match(/(?:nn|torch|F|np|std)(?:\.|::)\w+|const\s+int\s*\*\s*&?|int\s*\*\s*const|[a-zA-Z_]\w{2,}|&&|\|\||::|->|\?:|[&*~]/g)||[]))
  const chips=[...new Set([...tokens.filter(t=>norm(t)!==key),...['?: 三元','0.f','nn.Softplus','torch.clamp','__shfl_down_sync','&','const int*','std::move','np.where']])].slice(0,10)
  const totalCount=scoredCpp.length+libHits.length

  const openAddForm=(prefill='')=>{
    const seed=String(prefill||query||'').trim().slice(0,80)
    setEditId('')
    setForm({langLabel:form.langLabel||'C++ / CUDA',symbol:seed,aliases:'',signature:seed,meaning:'',syntax:'',example:'',pitfall:''})
    setAdding(true)
  }
  const openEditForm=item=>{
    setEditId(item.id)
    setForm({
      langLabel:item.langLabel||'自定义',
      symbol:item.symbol||'',
      aliases:(item.aliases||[]).join(', '),
      signature:item.signature||'',
      meaning:item.meaning||'',
      syntax:item.syntax||'',
      example:item.example||'',
      pitfall:item.pitfall||''
    })
    setAdding(true)
  }
  const saveCustom=e=>{
    e.preventDefault()
    const saved=editId?updateEntry(editId,form):addEntry(form)
    if(!saved)return
    setForm({langLabel:form.langLabel,symbol:'',aliases:'',signature:'',meaning:'',syntax:'',example:'',pitfall:''})
    setEditId('')
    setAdding(false)
    setCat('custom')
    tell(editId?'已更新自定义语法词条。':'已收录到自定义语法表，下次划选自动秒答！')
  }
  const onImportFile=async e=>{
    const file=e.target.files?.[0]
    e.target.value=''
    if(!file)return
    try{
      const count=importEntries(await file.text())
      setCat('custom')
      tell(`已导入并合并 ${count} 条自定义语法词条！`)
    }catch(err){tell('导入失败：'+err.message,'warn')}
  }

  return (
    <div data-testid="syntax-help" className="syntaxHelp">
      <label><Search size={16}/><input ref={field} value={query} maxLength={120} onChange={e=>edit(e.target.value)} placeholder="模糊搜索 C++ / Python / PyTorch / CUDA / 三元 ?: / 0.f…" aria-label="查找 C++ 语法"/>{query&&<Btn onClick={()=>edit('')}>清空</Btn>}</label>
      <div className="syntaxCats" role="group" aria-label="语言与库分类">
        {SYNTAX_CATEGORIES.map(c=><button key={c.id} type="button" className={cx(cat===c.id&&'active')} aria-pressed={cat===c.id} onClick={()=>setCat(c.id)}>{c.label}{c.id==='custom'&&customItems.length?` (${customItems.length})`:''}</button>)}
        <button type="button" data-testid="syntax-add-toggle" className="syntaxAddBtn" onClick={()=>adding?(setAdding(false),setEditId('')):openAddForm(query)}><Plus size={12}/>{adding?'收起':'收录新语法'}</button>
        {customItems.length>0&&<button type="button" title="导出我的自定义语法表 JSON" onClick={()=>saveDownload('edgelab-custom-syntax.json',JSON.stringify(customItems,null,2),'application/json')}><Download size={12}/></button>}
        <button type="button" title="导入合并自定义语法表 JSON" onClick={()=>importRef.current?.click()}><Upload size={12}/></button>
        <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={onImportFile}/>
      </div>
      {adding&&<form className="syntaxAddForm" data-testid="syntax-add-form" onSubmit={saveCustom}>
        <div className="row">
          <input placeholder="语言/库（如 CUDA / PyTorch）" value={form.langLabel} onChange={e=>setForm(f=>({...f,langLabel:e.target.value}))}/>
          <input data-testid="syntax-form-symbol" placeholder="写法或符号 *（如 cond ? a : b）" value={form.symbol} onChange={e=>setForm(f=>({...f,symbol:e.target.value}))}/>
        </div>
        <input placeholder="触发别名（逗号分隔，如 0.f, .f, 浮点后缀）" value={form.aliases} onChange={e=>setForm(f=>({...f,aliases:e.target.value}))}/>
        <input placeholder="标准签名或示例行" value={form.signature} onChange={e=>setForm(f=>({...f,signature:e.target.value}))}/>
        <input data-testid="syntax-form-meaning" placeholder="一句话含义 *" value={form.meaning} onChange={e=>setForm(f=>({...f,meaning:e.target.value}))}/>
        <textarea rows={2} placeholder="最小使用示例（2-3 行，可选）" value={form.example} onChange={e=>setForm(f=>({...f,example:e.target.value}))}/>
        <div className="row">
          <input placeholder="易错点（可选）" value={form.pitfall} onChange={e=>setForm(f=>({...f,pitfall:e.target.value}))}/>
          <Btn data-testid="syntax-form-save" type="submit" size={12} className="mini" look="primary" disabled={!form.symbol.trim()||!form.meaning.trim()}>{editId?'更新词条':'保存词条'}</Btn>
        </div>
      </form>}
      <div className="labChoices">{chips.map(x=><button key={x} aria-pressed={norm(x)===key} onClick={()=>edit(x)}>{x}</button>)}</div>
      <div className="row syntaxMetaRow">
        <small>{key?(totalCount?'命中 '+totalCount+' 条（支持符号/运算符模式识别与自定义扩展）。':'语法表暂未收录该写法，可直接点右侧收录或问导师后一键入库。'):'内置 C++17 / CUDA / Python / PyTorch / NumPy 常用写法与运算符速查表，支持随时新增、编辑与导入导出。'}</small>
        {key&&!adding&&<button type="button" className="syntaxQuickCapture" onClick={()=>openAddForm(query)}><Plus size={11}/>收录此写法</button>}
      </div>
      <div className="syntaxResults scroll" key={cat+':'+key}>
        {scoredCpp.map(({id,code,why,index})=><section key={'cpp-'+index}>
          <code>{code}</code>
          <p><Inline>{why}</Inline></p>
          {l.id!==id&&<button onClick={async()=>{if(await goLesson(id,false,'why'))setAssist(null)}}>{data.lessons.find(v=>v.id===id)?.title}<ArrowRight size={13}/></button>}
        </section>)}
        {libHits.map(item=><section key={item.id} className="syntaxLibItem">
          <div className="row syntaxLibHead">
            <span className="syntaxLangTag"><Zap size={11}/>{item.langLabel}</span>
            <b>{item.symbol}</b>
            <span className="push"/>
            {item.category==='custom'&&<>
              <button type="button" className="syntaxEditBtn" title="编辑此词条" onClick={()=>openEditForm(item)}><Pencil size={12}/></button>
              <button type="button" className="syntaxDelBtn" title="删除自定义词条" onClick={()=>removeEntry(item.id)}><Trash2 size={12}/></button>
            </>}
          </div>
          <code>{item.signature}</code>
          <p>{item.meaning}</p>
          {item.syntax&&<p className="syntaxSub">{item.syntax}</p>}
          {item.example&&<pre className="syntaxEx">{item.example}</pre>}
          {item.pitfall&&<small className="syntaxPitfall">避坑：{item.pitfall}</small>}
        </section>)}
      </div>
    </div>
  )
}
