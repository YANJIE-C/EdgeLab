import {useState} from 'react'
import {ArrowRight,BookOpen,ChevronDown,ChevronRight} from 'lucide-react'
import {Btn,cx,Inline,Switcher} from './shared'

const reference={
  bounds:['分支与逻辑与','if (ok && ready) return 1;\nreturn 0;','括号里的两个条件都成立才会返回 1。条件里用 == 比较是否相等，用 = 给变量赋值。'],
  grid_size:['整数除法的余数','int packs = 13 / 5;  // 2\nint rest  = 13 % 5;  // 3','除数不为 0 时，非负整数除法只保留整数部分，% 给出剩余的个数。先算商、再看余数能避开一次可能溢出的加法。'],
  layout:['从二维下标开始','// 每行有 4 个元素\nint pos = row * 4 + col;','先画一个 3 行 4 列的表。第 1 行第 2 列前面有 4 + 2 个元素。再为这张表加一层传感器维度。'],
  weights:['运算顺序和单位','int perPixel = 24 / 8;\nint bytes = 100 * perPixel;','先把一个像素的 24 位换成 3 字节，再乘数量。先乘后除时，中间结果可能超出 int 范围。'],
  segments:['左右端点','// 从 8 号下标开始取 3 个数\n// 依次是 8、9、10\nint last = 8 + 3 - 1;','有元素时才有最后一项。先将元素位置映射到区段号，留意包含两端的计数。'],
  fusion:['计数单位','int bytesPerFloat = sizeof(float);','sizeof 返回类型占的字节数。本练习的 FP32 占 4 B，写出去一次再读回来一次，按两次数据移动计算。'],
  sensor_mask:['布尔值与标志位','bool valid = ready && online;\nint flag = valid ? 1 : 0;','条件 ? 成立时的值 : 不成立时的值 是三目运算符。两个真假标志可放在同一个整数的不同位上。'],
  dot_product:['数组和循环','double sum = 0;\nfor (int i = 0; i < n; ++i) {\n    sum += x[i];\n}','const double x[] 表示这里只读取数组。i 从 0 开始，每轮递增，最后一次读取 x[n−1]。+= 把新值加进累加器。'],
  softmax:['标准数学函数','#include <algorithm>\n#include <cmath>\ndouble peak = std::max(a, b);\ndouble e = std::exp(a);','std::max 取两数较大的值。std::exp(x) 返回 e 的 x 次方。在指数运算之前平移输入，可降低溢出风险。'],
  gru_gate:['小数参与计算','double ratio = 1.0 / 4.0;  // 0.25\nint truncated = 1 / 4;     // 0','C++ 用 * 表示乘法。保留小数时，让至少一个参与除法的数使用浮点类型。'],
  warp_lane:['整除与取余','int row = 9 / 4;  // 2\nint col = 9 % 4;  // 1','每 4 个元素一组时，9 号元素在第 2 组的第 1 个位置，两个编号都从 0 开始。'],
  reduction:['改变循环起点和步长','for (int i = 1; i < 9; i += 3) {\n    // 依次读到 1、4、7\n}','把固定起点和步长换成输入参数，逐个查看每个线程究竟算到了哪些元素。'],
  bank:['拆分长表达式','const int frameBytes = rows * cols * 4;','const 表示后面不会再改这个值。先写每个窗口的容量，再乘实际要给几个窗分配位置。'],
  ring:['回绕到零','int next = (position + 1) % 6;','如果当前位置是 5，那么下一位回到 0。请把这里的步数 1 与容量 6 换成函数给出的参数。'],
  reuse:['组合条件','bool safe = valid && fresh;\nreturn safe;','在返回 int 的函数中，true 会转成 1，false 转成 0。逻辑与只在全部条件同时满足时为真。'],
  p95:['最近秩与下标','// 10 个数中的第 3 个\nint index = 3 - 1;','先算排名，再换成从零开始的下标。用整数除法实现向上取整时要核对整除的边界。'],
  speed:['百分数和倍数','double ratio = 3.0 / 4.0;  // 0.75\ndouble percent = 100 * ratio;','先确定用哪一个数当分母。下降比例允许为负，取绝对值会掩盖变慢的情形。'],
  int8:['舍入与截断','int n = static_cast<int>(std::round(-1.5));\nint v = std::clamp(n, -8, 8);','std::round 对恰好在中间的数远离零取整。std::clamp 让结果留在给定区间内，三项类型要一致。'],
  energy:['除零保护','if (count == 0) return -1;\nreturn total / count;','应在执行除法前判断有效数量。再分辨瓦、焦耳和毫焦的单位。']
}
function First(){
  const [tab,change]=useState(0)
  const parts=[
    <><pre><i>int</i> <b>globalIndex</b>(…) {'{'} … {'}'}</pre><p>把函数看成一段有名字的计算。左边的 <code>int</code> 表示要交回一个整数，<code>globalIndex</code> 是名字。花括号里是实际执行的语句。灰绿色的 <code>//</code> 是给人看的注释。</p></>,
    <><pre><b>globalIndex</b>(<i>1</i>, <i>8</i>, <i>3</i>)</pre><p>运行第一组测试时，三个值会按照顺序进入参数。点图里的 B1，再点数字 3。</p><div className="primerParams"><span>blockId<b>1</b></span><span>blockSize<b>8</b></span><span>threadId<b>3</b></span></div><p>块的编号是 1，表示第二个块。每个块有 8 个线程。块内的 3 号是第四个线程。</p></>,
    <><pre><i>return</i> threadId;</pre><p><code>return</code> 把右边的结果交回测试程序，然后结束这次调用。末尾有英文分号。原来的写法只交回了 3。</p><p>试着想想，在第二个块开始之前，已经有几个线程了？C++ 里乘法写作 <code>*</code>，加法写作 <code>+</code>。只修改这一行就够了。</p></>,
    <><pre><b>globalIndex</b>(blockIdx.x, blockDim.x, threadIdx.x)</pre><p>本地先把三个编号作为普通参数传进来，方便找到错在哪。通过后，在 GPU 上由 CUDA 提供这三个值。核函数同时启动 24 个线程，每个线程计算自己的下标。</p><p>原论文的 <code>routes</code> 把块号当传感器编号，块内线程分工处理同一路。这节先学最简单的连续数组。</p></>
  ]
  return <><Switcher items={[[0,'函数'],[1,'输入'],[2,'返回值'],[3,'上真卡']]} value={tab} onChange={change}/>{parts[tab]}{tab<3&&<Btn onClick={()=>change(tab+1)} look="soft">继续<ArrowRight size={14}/></Btn>}</>
}
export default function Primer({lesson:l}){
  const [open,show]=useState(false)
  const ref=reference[l.id],first=l.id==='thread_index'
  if(!first&&!ref)return null
  return <section className={cx('primer',open&&'open')}>
    <button onClick={()=>show(!open)} aria-expanded={open}><BookOpen size={15}/><span>{first?'第一次写 C++？拆开看这几行':'C++ 速查 · '+ref[0]}</span>{open?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button>
    {open&&<div>{first?<First/>:<><pre>{ref[1]}</pre><p><Inline>{ref[2]}</Inline></p></>}</div>}
  </section>
}
