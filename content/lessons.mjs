// A lesson is plain data and a test oracle. Keep id stable to preserve learner history.
// "gpu" opts scalar exercises into the restricted NVIDIA device-function runner.
import {cppLessons,findCpp,cppReference,cppVariant} from './cpp.mjs'
export const units = [
  '线程与网格', '内存与访存', '传感器编码', 'GRU 与并行归约', '流式推理与缓存', '量化与性能评测'
]
export const version = '2026.12 · 01'
export const library = []
const reference = new Map()
function lesson(unit,id,title,signature,code,objective,concept,request,tip,reason,interview,lines,viz,checks,ref,opts={}){
  const name = signature.split('(')[0].split(' ').at(-1)
  const file = id+'.cpp'
  const params = signature.slice(signature.indexOf('(')+1,-1).split(',').map(x=>x.trim().split(' ').at(-1).replace('[]',''))
  const t = {unit,id,title,name,file,signature,params,objective,concept,request,tips:tip,reason,interview,lines,viz,
    starter:(opts.include||'')+'// '+objective+'\n'+signature+' {\n'+code+'\n}\n',
    cta:opts.cta||'完成函数，让所有测试通过。',terms:opts.terms||[],gpu:opts.gpu||false,
    mins:opts.mins||[8,10,13,15,12,12][unit],tag:opts.tag||['CUDA 基础','内存优化','多模态感知','算子开发','推理引擎','部署评测'][unit],
    tests:checks.map((args,i)=>({args,expected:Number(ref(...args)),hidden:i>=3}))}
  reference.set(id,ref)
  library.push(t)
}
lesson(0,'thread_index','线程的全局索引','int globalIndex(int blockId, int blockSize, int threadId)',
'    // TODO: 计算当前线程负责的数据下标\n    return threadId;',
'给每个线程分配唯一的下标',
'每个线程块都从 0 开始编号，所以不同块里都有 3 号线程。它们各自处理哪个数据？先找到每个块的起点。',
'实现 globalIndex。blockId 是块编号，blockSize 是每块线程数，threadId 是块内编号。块编号和块内编号均从 0 开始。请改写 return 的返回值。',
['先看第 0 块与第 1 块。两个 3 号线程应该写到同一个位置吗？','如果每块有 8 个线程，第 2 块的第一个位置是 16。先算前面完整的块一共占了多少位置。','返回值由两部分相加，前半部分是块编号乘每块大小，后半部分是块内编号。不要写死 8。'],
'只返回 threadId 会让每个块重复使用同一段下标。观察第 1 块第 0 个线程，它应当接在第 0 块的末尾。',
'在一维 CUDA 核中，为什么只用 threadIdx.x 可能导致写冲突？',[11,17],'grid',
[[1,8,3],[0,8,5],[2,8,0],[3,16,7],[1,32,31],[7,4,2],[0,1,0]],(b,s,t)=>b*s+t,
{gpu:true,mins:6,terms:[['blockIdx.x','当前块在网格中的编号'],['blockDim.x','每个块在 x 方向的线程数'],['threadIdx.x','当前线程在块中的编号']],cta:'修正 return 表达式，让不同线程块得到连续的下标。'})
lesson(0,'bounds','守住数组边界','int safeIndex(int index, int length)',
'    // TODO: 越界时返回 -1\n    return index;',
'让多启动的线程安全退出',
'任务量往往不是线程块大小的整数倍。比如 19 个数据交给 24 个线程，最后 5 个线程没有可写的位置。有效下标的右边界是开区间。',
'传入全局下标 index 和非负的数组长度 length。合法时返回 index，否则返回 -1。考虑负下标和空数组。',
['长度为 19 的数组，最后一个位置的下标是多少？','第一个有效值是 0，最后一个有效值是 length 减一。','先用 if 排除负数和大于等于长度的情况，再返回下标。'],
'index 等于 length 时已经越界。只检查上界也会漏掉负数。',
'如果后面还有 __syncthreads()，为什么不能随意让部分线程提前返回？',[13,17],'guard',
[[18,19],[19,19],[23,19],[-3,9],[0,0],[0,1],[31,32]],(i,n)=>i<0||i>=n?-1:i,{gpu:true})
lesson(0,'grid_size','需要多少个线程块','int gridSize(int n, int blockSize)',
'    // n >= 0，blockSize > 0\n    return n / blockSize;',
'用最少的线程块覆盖一维任务',
'C++ 的两个非负整数相除会舍去小数。剩余一个数据也需要一个新块，但任务数刚好整除时不应该多分配一块。',
'给定非负任务数 n 和每块的线程数 blockSize，返回需要的最小块数。n 可能很大，避免带符号整数溢出。',
['试试 16 和 17 个任务各自需要几个 8 线程的块。','用 % 判断是否剩下了不满一块的任务。','先算完整块数，再按余数是否非零决定需不需要再加一。避免先给 n 加数。'],
'整除会截掉尾部。总是加一，又会在刚好整除时多开一块。',
'块大小越大一定越快吗？从执行资源和最后一块的利用率解释。',[121,127],'guard',
[[19,8],[16,8],[0,8],[1,32],[1025,256],[2147483647,128],[63,4]],(n,s)=>Math.ceil(n/s),{gpu:true})
lesson(0,'layout','多维张量的地址','int offset(int route, int frame, int channel)',
'    // 布局为 [N, 5, 14]，返回元素偏移\n    return channel;',
'把传感器、帧、特征映射到连续数组',
'SENSORLAB 每路有 5 帧，每帧有 14 个特征。最后一维在内存里连续排列。跳过一帧等于跳过 14 个数，跳过一路等于跳过 5 帧。',
'在连续行主序的 [N,5,14] 张量里，返回 (route, frame, channel) 对应的元素偏移，单位为 float 个数。输入保证合法。',
['先固定 route=0，观察 frame 从 0 到 1 时起点怎么变。','第 1 路的起点在 70，帧和通道还需要继续偏移。','先把路和帧合成帧序号，再乘 14，最后加上通道。'],
'没有把前面的完整路和帧计算进去，或把元素偏移误当成字节偏移。',
'为什么变换张量维度后有时要 contiguous()？这会额外引入什么开销？',[26,33],'layout',
[[1,2,3],[0,0,13],[6,4,13],[0,3,5],[2,1,9],[4,2,8]],(r,f,c)=>(r*5+f)*14+c,{gpu:true})
lesson(1,'weights','权重和显存峰值','int weightBytes(int params, int bits)',
'    // bits 只取 8、16、32\n    return params;',
'计算参数自身占用的字节数',
'显存峰值还会受到中间激活、工作区和缓存等影响。假设常驻区占 8 MiB，调用期间另有 16 MiB 工作区，短时峰值就能达到 24 MiB。',
'只计算权重的理论存储量。参数个数为 params，精度为 bits 位。忽略对齐和量化元数据，返回字节数。约定结果能由 int 表示。',
['一个字节包含多少 bit？','FP32 的每个数字占 4 个字节，INT8 只占一个。','先把每个参数的位数换成字节，再乘参数个数。'],
'不要把位数直接当字节数，也别把运行时工作区计入参数存储。',
'20,000 个参数为什么可能在某个算子执行时占用几十 MiB？先区分三个显存口径。',[17,25],'memory',
[[20000,32],[20000,16],[20000,8],[0,32],[48,16],[147,32]],(n,b)=>n*(b/8),{gpu:true})
lesson(1,'segments','合并访存','int segments(int start, int count)',
'    // 单次连续读取，起点按 float 编号\n    return 1;',
'数一数连续读取会触及多少个 32 B 区段',
'假定数组首地址对齐到 32 字节，每个 float 为 4 字节。一次连续读取若跨越区段边界，即使只有两个元素，也会触及两个区段。这里计算覆盖范围，不预测真实缓存命中和总线流量。',
'从非负偏移 start 开始连续读 count 个 FP32 元素，返回覆盖的 32 B 区段数。count 为 0 时返回 0。所有偏移小于一百万。',
['8 个 float 正好填满一个 32 字节区段。','将第一个元素和最后一个元素的下标各自除以 8，得到区段号。','非空时用末区段号减起始区段号再加一，注意最后一个下标不含 start + count。'],
'起点会改变跨界情况。只根据总长度向上取整可能少算一个区段。',
'同一批 32 个连续 float 的起点偏移一位，为什么会多触及一个区段？',[26,33],'segments',
[[0,32],[1,32],[7,2],[8,0],[11,5],[17,12],[31,6]],(s,n)=>n?Math.floor((s+n-1)/8)-Math.floor(s/8)+1:0,{gpu:true})
lesson(1,'fusion','融合能省多少搬运','int savedBytes(int elements, int stages)',
'    // stages >= 1，忽略权重和片上复用\n    return 0;',
'估算融合逐元素算子减少的读写量',
'考虑串行的逐元素 FP32 运算。分开执行时每一步都读入并写出相同长度的向量。完全融合时只在开头读一次，末尾写一次。这里是逻辑字节估算，不能直接推断硬件实测流量或时延。',
'在上述假设下计算少读写的总字节数，输入有 elements 个 FP32 数，一共 stages 个阶段。输出保证不溢出。',
['比较一个阶段和两个阶段，找出哪些中间数组不用落在全局显存。','每省掉一个中间向量，就少一次写入和一次读回。','中间向量数比阶段数少一。每个元素的一次写入加一次读回共 8 字节。'],
'检查是否少算了中间向量的读回，或错误扣掉了最终输出。',
'算子融合可能增加寄存器压力。如何判断它对小模型有无收益？',[56,75],'fusion',
[[48,3],[144,2],[64,1],[0,4],[128,5],[490,6]],(n,s)=>n*8*(s-1),{gpu:true})
lesson(2,'sensor_mask','未安装还是没收到','int sensorFlag(int installed, int arrived)',
'    // bit 1 为已安装，bit 0 为可观测\n    return arrived;',
'区分永久缺失与临时掉线',
'传感器装上了但没收到数据，和从来没安装过，当前都没有可用观测。教学示例的 routes 核把安装状态和真实可观测状态分别放在最后两个槽里。这里为练习将其打包成一个整数。',
'输入均为 0 或 1。用 2 × 已安装标志 + 可观测标志编码。只有已安装且到达才可观测。即使意外收到未安装流的数据也应忽略它。',
['未安装时，两位标志都应为 0。','只有已安装而且 arrived=1，最低位才能是 1。','先计算布尔量 installed && arrived，再保留高位所表达的安装状态。'],
'可观测标志必须同时检查两个输入，临时掉线时还要保留安装信息。',
'相同的当前输入，永久缺失和短时中断的历史信息为什么可能不同？',[11,17],'mask',
[[1,1],[1,0],[0,0],[0,1]],(a,v)=>2*a+(a&&v?1:0),{gpu:true})
lesson(2,'dot_product','手写带偏置的点积','double dot(const double x[], const double w[], int n, double bias)',
'    double acc = bias;\n    // TODO: 按元素相乘并累加\n    return acc;',
'完成一个小型线性层中的单行运算',
'权重矩阵的一行和输入向量做点积，再加一个偏置，就得到一个输出值。示例的 recurrent 核用 FP32 部分和。为便于检查数值，这道 CPU 练习采用 double。',
'对下标 0 到 n−1 的元素相乘并求和，再加一次 bias。n 为 0 时只返回偏置。两个数组长度均不小于 n。',
['先用纸笔算 [1, 2] 与 [3, 4] 的点积。','循环应覆盖 i 从 0 到 n−1，偏置只需加一次。','累加器在循环外初始化。每轮把 x[i] 与 w[i] 的乘积加进去。'],
'留意偏置是否重复累加，下标是否从 0 开始，最后一次循环是否越界。',
'线程并行求和为什么会改变 FP32 的最后几位，而分类结果却没有变化？',[102,110],'dot',
[[[1,2],[3,4],2,1],[[2,-1,3],[1.5,2,0],3,-2],[[0],[0],0,3],[[1,2,3],[0,0,2],3,1],[[2,3],[4,-3],1,2],[[0.5],[0.2],1,0.1]],(x,w,n,b)=>x.slice(0,n).reduce((s,t,i)=>s+t*w[i],b))
lesson(2,'softmax','稳定的注意力权重','double attention(double a, double b)',
'    // 返回第一个分数的概率\n    return std::exp(a) / (std::exp(a) + std::exp(b));',
'修复大分数下的指数溢出',
'在 softmax 中，所有分数同时减掉相同的常数，归一化后的概率不变。直接计算很大的指数会溢出，两个很小的指数也可能同时下溢。',
'给出两个有限实数 a 和 b，返回第一个分数的 softmax 概率。要求分数在 −1000 到 1000 时仍然得到有限结果。',
['先运行初始写法，对比分数 0、0 和 1000、1000。','让较大的那个分数变成 0，另一个变成非正数。','用 std::max 找到共同的偏移量，在三个指数里都减去它。'],
'指数出现无穷大或分母归零。先做平移，再算指数。',
'为什么 softmax 先减最大值？当所有分数都很负时会怎样？',[61,68],'softmax',
[[1000,1000],[1,2],[-1000,-999],[0,0],[5,-4],[-800,800]],(a,b)=>1/(1+Math.exp(b-a)),{include:'#include <algorithm>\n#include <cmath>\n\n'})
lesson(3,'gru_gate','GRU 更新门','double update(double prev, double candidate, double z)',
'    // z 是已经过 sigmoid 的更新门\n    return candidate;',
'用更新门平衡旧状态和新信息',
'在这份实现里，更新门 z 越接近 1，越保留上一个隐藏状态。候选状态已经完成 reset 和 tanh 计算。这里聚焦一个隐藏维度的更新。',
'给定上一状态 prev、候选值 candidate 和 0 到 1 的 z，返回线性混合后的新状态。z 为 0 时完全采用候选值。',
['先想两个端点，z=0 和 z=1 各返回什么？','两种状态的权重要加起来为 1。','给旧状态分配 z，候选值分配剩余部分，再将加权结果相加。'],
'检查更新门方向。z=1 时需要完整保留旧状态。',
'GRU 的输入门投影能跨窗口复用，为什么隐藏状态不能直接继承？',[111,117],'gate',
[[0.8,-0.4,0.75],[-0.5,1,0],[0.25,-1,1],[1,-1,0.5],[-1,0.25,0.1],[0.9,-0.3,0.4]],(p,c,z)=>p*z+(1-z)*c,{gpu:true})
lesson(3,'warp_lane','四线程协作','int owner(int threadId, int groupSize)',
'    // 线程组内第几个线程？\n    return threadId;',
'找到线程在小组内的编号',
'教学示例的 recurrent 用 192 个线程算 48 个输出。四个相邻线程分摊同一个点积，再合并部分和。组号与组内位置是两件事。',
'输入块内线程号和每组线程数。返回组内编号，从 0 开始。groupSize 是正数，不保证每次都等于 4。',
['线程 0、4、8 在四人组里扮演的角色相同。','组内编号会按 groupSize 周期重复。','试一下整数除法的余数。商是组号，余数才是组内编号。'],
'线程的绝对编号不会循环。组内编号应该在 0 与 groupSize−1 之间。',
'为什么每组只让 lane 0 加偏置，又只让一个线程写回结果？',[94,109],'lanes',
[[7,4],[12,4],[191,4],[63,8],[5,1],[32,16]],(i,g)=>i%g,{gpu:true})
lesson(3,'reduction','跨步归约','double partial(const double values[], int n, int lane, int group)',
'    double sum = 0.0;\n    // TODO: 只累加这个 lane 负责的元素\n    return sum;',
'给每个线程分配互不重叠的部分和',
'向量求和可以让每组中的线程从自己的 lane 开始，按组宽跨步前进，最后用 shuffle 合并。这里用普通循环模拟一个线程的局部任务。',
'返回 values 中由当前 lane 承担的部分和。n 是有效长度，group 是正组宽，lane 在 [0,group) 内。没有元素时返回 0。',
['一组 4 个人，1 号负责第 1、5、9 个下标。','用 lane 作为循环变量的起点。','每轮累加 values[i] 后跨过 group 个位置，直到 i 不小于 n。'],
'检查循环起点和步长。每个元素只应由一个 lane 处理。',
'向量长 48，四线程分摊时每个线程做几次乘法？warp 内如何合并？',[104,110],'lanes',
[[[1,2,3,4,5,6],6,1,4],[[3,2,1],3,3,4],[[1,-2,3,1],4,0,2],[[4,5,7,2,6],5,2,3],[[1,2],2,0,1],[[6],0,0,1]],(x,n,l,g)=>x.slice(0,n).reduce((s,v,i)=>s+(i%g===l?v:0),0))
lesson(4,'bank','投影缓存的容量','int bufferBytes(int history, int hidden, int bytes)',
'    // history 不含当前窗\n    return history * hidden * bytes;',
'区分历史复用量与实际缓冲区',
'GRU 为三个门各准备一组输入投影。此题每个窗口存 3×48 个数。5 窗旧投影共占 2,880 字节，还要留出当前窗口。对照用的 SENSORLAB 示例每窗只有 48 个数。',
'使用 history 个历史窗、一个当前窗、每门 hidden 个元素和每个元素 bytes 字节。返回装下所有输入投影所需的总字节数，不含掩码和临时空间。',
['当前窗也要占一格。没有历史时，容量仍然大于零。','每窗有三种门的输入投影。','总窗数为历史窗数加一。用它乘每窗投影元素数，再换成字节。'],
'检查三个门和当前窗口是否都计入。2,880 B 只代表五个可复用投影。',
'为什么把投影缓存从 48 维改为 144 维会增加局部存储，却可能减少总开销？',[77,93],'bank',
[[5,48,4],[0,48,4],[3,32,2],[1,16,4],[7,24,2],[2,8,1]],(h,d,b)=>(h+1)*3*d*b,{gpu:true})
lesson(4,'ring','环形缓存设计','int physicalSlot(int head, int index, int capacity)',
'    // index=0 对应最老的有效窗\n    return head + index;',
'用地址变换避免平移整段历史',
'一种写法让旧投影逐个前移。SENSORLAB 的 project 循环使用槽位，调用方更新槽号。实际收益还需计时。',
'长度为 capacity 的数组中，head 指向最老窗口。返回逻辑位置 index 对应的物理槽。head、index 在 [0,capacity) 内，capacity 大于 0。',
['若有 6 个槽，物理槽 5 的后一个应回到 0。','把 head 视为逻辑下标的偏移。','把偏移后的下标对容量取余，留意不是对历史长度取余。'],
'下标发生回绕后应该重头计数。请检查采用的模数。',
'环形缓冲省了多少次写入？新增的寻址和取余是否可能抵消收益？',[89,93],'ring',
[[4,3,6],[5,1,6],[0,5,6],[0,0,1],[7,7,8],[3,4,5]],(h,i,c)=>(h+i)%c,{gpu:true})
lesson(4,'reuse','哪些历史可以复用','int canReuse(int sameRecord, int sameMask, int sameData, int overlap)',
'    // 四个条件均为 0 或 1\n    return overlap;',
'在状态切换时主动使缓存失效',
'历史投影只在相同模型、同一受试者与录制、相同输入数据和状态掩码、窗口对齐时才可沿用。故障修复或迟到数据会改变历史。这里用四个标志模拟约束，假定权重固定。',
'只有同人同记录、安装和可见掩码相同、历史特征内容一致且存在正确重叠时才返回 1，其他情况都返回 0。',
['同一个时间戳的传感器读数被修订过，还能复用原值吗？','尝试只把四个条件中的一个改成 0。','用逻辑与连接四个条件。任意一个失败就需要重新计算。'],
'只检查有没有重叠不够。可见输入变化、配置更新和记录切换都可能让已有投影失效。',
'为什么不直接复用上一窗最后的 GRU 隐藏状态？举例说明过期信息如何残留。',[94,101],'reuse',
[[1,1,1,1],[1,0,1,1],[0,1,1,1],[1,1,0,1],[1,1,1,0],[0,0,0,1]],(a,b,c,d)=>a&&b&&c&&d,{gpu:true})
lesson(5,'p95','尾延迟 P95','int p95Rank(int samples)',
'    // 返回从 0 开始的数组下标\n    return samples * 95 / 100;',
'按最近秩定义找到 P95',
'先把延迟从小到大排列。最近秩法取第 ceil(0.95×N) 个观测，排名从 1 开始。不同工具的线性插值和最近秩结果会不同，比较时要写明口径。',
'返回最近秩 P95 所在的零基下标。样本数在 0 到 100000 之间。空输入返回 -1。',
['想想一组 100 个观测的第 95 小值，在数组中对应哪个下标。','整数除法默认向下取整，题目需要先向上取整。','用 (95 × N + 99) 除以 100 得到一基排名，再转换成数组下标。'],
'不要把从 1 开始的排名当作数组下标，也要考虑空输入。',
'GPU P50 不变但 P95 变差，如何区分排队、同步和内核执行时间？',[121,127],'p95',
[[100],[20],[0],[1],[21],[1280],[99]],n=>Math.ceil(n*0.95)-1,{gpu:true})
lesson(5,'speed','变快了多少','double reduction(double before, double after)',
'    // 返回百分数，允许为负数\n    return before / after;',
'分清加速倍数和时延降幅',
'“快了几倍”比较前后两次耗时的比值。“时延下降了百分之几”考察节省的时间占原时延的比例。两者都要求相同输入、模型和测量范围。',
'给定优化前后的正时延，返回下降的百分数。比如从 4 ms 到 1 ms 应返回 75，变慢则返回负数。不需要四舍五入。',
['先算少花的时间。变慢时差值应当为负。','将节省量相对于原始耗时归一化。','前后差值除以优化前时延，再乘 100。'],
'返回值如果大约是 4，可能计算了倍数。检查比较基准和百分数单位。',
'如果两次实验的数据集不同，为什么不能直接用两个耗时之比汇报加速？',[121,127],'speed',
[[4,1],[25.6,26.32],[80,80],[6,2],[0.12345,0.08787],[0.12,0.25]],(a,b)=>(a-b)/a*100,{gpu:true})
lesson(5,'int8','INT8 对称量化','int quantize(double x, double scale)',
'    // 本练习的有效区间为 [-127, 127]\n    return static_cast<int>(x / scale);',
'完成缩放、舍入和截断',
'对称量化用一个正比例尺把浮点值映射为整数。这里采用对称的 −127 到 127 和 std::round 的半数远离零规则。这是练习约定，目标推理框架的舍入与范围可能不同。',
'将 x 除以正数 scale，用 std::round 四舍五入，再限制到 [-127,127]。保证缩放后绝对值小于一百万。',
['试试 x=0.75、scale=0.5。直接强制转成整数会发生什么？','先舍入再截断，同时处理正负饱和。','用 std::round 后把结果转成 int，再用 std::clamp 限定两端。'],
'强制转换会朝 0 截断。负数、半整数与溢出都是容易遗漏的用例。',
'校准样本缺少严重传感器缺失场景，量化后可能发生什么？',[26,33],'quant',
[[0.75,0.5],[-0.75,0.5],[20,0.1],[-20,0.1],[0,0.5],[0.3,0.2],[1.25,0.5]],(x,s)=>Math.max(-127,Math.min(127,Math.sign(x)*Math.round(Math.abs(x/s)))),{include:'#include <cmath>\n#include <algorithm>\n\n'})
lesson(5,'energy','每窗能耗','double energy(double watts, double seconds, int windows)',
'    // 要求输出 mJ/窗\n    return watts;',
'给整板功耗一个明确分母',
'在固定回放速率下，对持续运行的整板输入功率按时间积分。若已知平均功率，可用平均功率乘总时长得到能量。单位为焦耳。每窗能耗还需除以处理窗口数。',
'传入整板平均功率（W）、测量时长（s）和有效处理窗口数，返回 mJ/窗。窗口数为 0 时返回 -1。此处保留空闲功率。',
['功率以瓦计，1 W 等于 1 J/s。','若整板 10 秒消耗 20 J，完成 100 个窗口，平均每窗是多少焦耳？','功率乘秒数，再乘 1000 换成毫焦。检查零窗口后再求平均。'],
'确认单位从 J 换到了 mJ，并检查分母。测量时要同步记录功率，不能用时延代替能耗。',
'模型推理更快，为什么整机续航可能几乎没变？你会怎样设计对照？',[121,127],'energy',
[[2,10,100],[6.5,30,300],[8,0,0],[10,8,2],[1,0.5,5],[12,1,1]],(p,s,n)=>n?p*s*1000/n:-1,{gpu:true})

export const free = {id:'playground',file:'playground.cpp',title:'自由练习',starter:'#include <iostream>\n\nint main() {\n    // 在这里写自己的 C++ 程序\n    std::cout << "Hello, EdgeLab!" << std::endl;\n    return 0;\n}\n',tests:[],tips:[],terms:[],tag:'C++17',unit:-1}
export const allLessons=()=>[...library,...cppLessons]
export const lookup = id => findCpp(id)||[...library,free].find(x=>x.id===id)
export const publicLessons=()=>library.map(l=>({...l,canTest:reference.has(l.id),tests:l.tests.filter(t=>!t.hidden),total:l.tests.length}))

// Generate new unseen examples. The same oracle as the fixed tests is always used.
export function extraCase(id,seed=1,level=0){
  if(findCpp(id))return cppVariant(id,seed)
  let x=(seed||1)>>>0
  const next=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
  const r=n=>Math.floor(next()*n)
  const pick=a=>a[r(a.length)]
  const n=level>=2?32:level?14:7, f=()=>r(9)-4, a=1+r(n),b=1+r(n),step=pick(level?[3,5,7,8,16,32]:[2,4,8])
  const array=()=>Array.from({length:a%7+1},f)
  const args=({
    thread_index:()=>[1+r(level?10:3),step,r(step)],
    bounds:()=>[pick([-a,b,b-1,b+1,r(b)]),b],
    grid_size:()=>[a*b,step],layout:()=>[r(8),r(5),r(14)],
    weights:()=>[a*10+b,pick([8,16,32])],segments:()=>[a,b],
    fusion:()=>[a*8,r(5)+1],sensor_mask:()=>[r(2),r(2)],dot_product:()=>[array(),array(),a%7+1,f()],
    softmax:()=>{const c=pick([0,900,-900]);return [c+f(),c+f()]},
    gru_gate:()=>[f()/4,f()/4,r(5)/4],warp_lane:()=>[a*b,step],
    reduction:()=>[array(),a%7+1,r(3),3],bank:()=>[a%6,pick([8,16,32,48,64]),pick([2,4])],
    ring:()=>[r(step),r(step),step],
    reuse:()=>{const grid=[1,1,1,1];grid[r(4)]=r(2);return grid},
    p95:()=>[a*b],speed:()=>[a*4,a*(1+r(6))],
    int8:()=>[f()*a+0.25,pick([0.25,0.5,1])],
    energy:()=>[a,b/2,pick([10,20,50,100])]
  })[id]?.()
  if(!args || !reference.has(id))return null
  return {args,expected:Number(reference.get(id)(...args)),hidden:true,variant:true}
}
export function extend(lesson,seed,level=0) {
  const tests=[...lesson.tests]
  for(let k=0;k<16 && tests.length<lesson.tests.length+2;k++){
    const t=extraCase(lesson.id,seed+1777*k,level)
    if(t&&!tests.some(v=>JSON.stringify(v.args)===JSON.stringify(t.args)))tests.push(t)
  }
  return {...lesson,tests}
}

export const hasReference=id=>reference.has(id)||!!findCpp(id)
export const referenceAnswer=(id,args)=>findCpp(id)?cppReference(id,args):Number(reference.get(id)(...args))
