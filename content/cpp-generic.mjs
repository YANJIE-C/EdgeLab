export default [
{
  id:'cpp_template',title:'函数模板与类型推导',prev:'cpp_values',link:'int8',mins:16,
  scene:'帧数用 int，耗时用带小数的 double。两者都要限制上限。复制两遍函数容易改漏一份，全都转 int 又会悄悄舍掉小数。',
  goal:'让同一段上限逻辑保留输入类型，并看懂 T 是何时决定的',
  why:'函数模板描述一族函数。编译器根据实参类型推导 T，再为用到的类型实例化对应版本。这里两个形参都是 T，两个实参要能推导出同一个 T。需要的比较、传参和返回操作也必须对该类型成立。',
  choice:'规则相同、类型不同，且编译时就知道类型时，可以用模板只维护一份逻辑。把返回类型也写成 T，避免把 double 结果交给 int。',
  limit:'不同类型的实参不一定能推导出一致的 T。先明确需要的精度，再显式转换或指定模板参数。若行为完全不同，分开写重载更清楚。每种实例还可能增加编译时间和代码体积。',
  terms:[['template<class T>','引入一个类型形参。这里 class 和 typename 都能用，T 也可以是 int。'],['T cap(T x, T top)','把 T 当占位类型。推导出 double 时，形参和返回值都会是 double。'],['cap<double>(3, 2.5)','显式指定 T 为 double，随后按这个函数的参数类型做转换。'],['x < top ? x : top','条件成立时选第一个表达式，否则选第二个。']],
  headers:'#include <algorithm>',columns:['表达式','推导的 T','得到的值'],
  steps:[
    ['auto a = std::min(7, 4);','两个实参都是 int。','min(7,4)','int','4'],
    ['auto b = std::min(7.5, 4.5);','两个实参都是 double，小数保留。','同类型小数','double','4.5'],
    ['auto c = std::min<double>(7, 4.5);','这里明确指定类型，整数实参可以按 double 传入。','显式指定','double','4.5'],
    ['return a + b + c;','加法包含 double，结果按浮点数计算。','求和','double','13']
  ],output:13,
  quiz:['已有 template<class T> T cap(T x,T top)。直接调用 cap(3,2.5) 会怎样？','两个位置推导出不同类型，通常需要明确指定 T','第一项给出 int，第二项给出 double。可以明确写 cap<double>。','编译器一定会自动选 double','这两个 T 要推导一致。内置加法的算术转换规则不能直接套给模板推导。'],
  code:`#include <type_traits>

template<class T>
int cap(T x, T top) {
    // TODO 保持比较规则，保留结果类型
    return x < top ? x : top;
}`,
  request:'保留 template 和比较规则。让 cap 同时支持 int 与 double，且传进哪种类型就返回哪种类型。测试会分别检查返回类型和数值。',
  inputs:{x:[0,60],maxVal:[0,60],fraction:[0,1]},examples:[[7,4,1],[2,5,0],[2,5,1],[9,9,1],[0,0,0]],
  ref:(x,m,f)=>Math.min(x,m)+f*0.5,
  probe:`    if (fraction) {
        auto v = cap(x + 0.5, maxVal + 0.5);
        if (!std::is_same_v<decltype(cap(x + 0.5, maxVal + 0.5)), double>) return -1;
        return v;
    }
    auto v = cap(x, maxVal);
    if (!std::is_same_v<decltype(cap(x, maxVal)), int>) return -2;
    return v;`,
  observe:'fraction 为 1 时两项都加 0.5，检查浮点版本，类型错误显示 −1。为 0 时检查整数版本，类型错误显示 −2。两条路径都检查数值。',
  tips:['7.5 和 4.5 进入比较后，选出的还是 4.5。在哪个位置被转成整数了？','比较一下形参的类型和函数名左边的类型。','已推导出的类型占位符也可以用作返回类型。'],
  reason:'−1 表示浮点分支丢了结果类型，−2 表示整数分支被固定成其他类型。检查函数声明最左边的类型。',
  interview:'如何解释模板实例化？为什么 cap(3, 2.5) 可能编译失败，而 cap<double>(3, 2.5) 可以？',
  transfer:'设计一个同时支持整数和浮点读数的裁剪函数，把下限也加入参数，再检查边界值和返回类型。'
},
{
  id:'cpp_callable',title:'把判断规则当参数',prev:'cpp_template',link:'sensor_mask',mins:15,
  scene:'同一组帧，质量检测要数负值，部署报告要数超时。怎样只维护一份遍历过程，把不同的判断交给调用者？',
  goal:'用模板接收可调用对象，让循环只负责计数',
  why:'不同 Lambda 表达式通常拥有不同的闭包类型。把判断器类型也交给编译器推导，就可以用同一套循环接受 Lambda、函数指针或带 operator() 的对象。调用 pred(x) 就把“是否算入本次统计”的决定交了出去。',
  choice:'遍历相同、规则可换且调用点知道类型时，这种写法保留了具体类型，也给编译器留下内联机会。标准库的 count_if 就适合这种需求。',
  limit:'模板参数通常需要在实例化时确定。若同一个对象要在运行时反复保存不同类型的回调，可以考虑 std::function，并评估间接调用、复制或分配成本。不要默认模板一定更快。',
  terms:[['template<class Pred>','Pred 代表判断器的实际类型，每个调用点都可单独推导。'],['Pred pred','按值接收判断器。这里的闭包很小且不需要写回内部状态。'],['pred(x)','调用判断器。它可以有捕获，也可以来自普通函数。'],['operator()(int x) const','类中定义这个成员后，对象也能像函数一样接受一个整数实参。']],
  headers:'#include <algorithm>\n#include <vector>',columns:['数据','负值个数','超 5 个数'],
  steps:[
    ['std::vector<int> v{-2, 5, 8};','两种统计共用同一批输入。','−2, 5, 8','—','—'],
    ['auto bad = [](int x){ return x < 0; };','声明规则，尚未遍历。','−2, 5, 8','—','—'],
    ['int a = std::count_if(v.begin(), v.end(), bad);','只有 −2 是负数。','−2, 5, 8','1','—'],
    ['int b = std::count_if(v.begin(), v.end(), [](int x){return x > 5;});','换一个闭包。5 正好等于阈值，不计入。','−2, 5, 8','1','1'],
    ['return a + b;','两次统计各自贡献 1。','−2, 5, 8','1','1']
  ],output:2,
  quiz:['规则在调用处已经知道，而且同一个统计循环要能处理多种 Lambda。优先怎样设计？','把判断器类型作为模板参数传入','只要求能调用 pred(x) 并解释真假，调用处保留各自的具体类型。','给每一个 Lambda 手写一个重载','每个 Lambda 表达式都有自己的闭包类型。逐个重写会重复遍历和边界逻辑。'],
  code:`#include <vector>

template<class Pred>
int matches(const std::vector<int>& values, Pred pred) {
    int n = 0;
    for (int x : values) {
        // TODO 让调用者的判断器决定是否计数
        if (x < 0) ++n;
    }
    return n;
}`,
  request:'补全 matches。把每个元素交给 pred，只有结果为真时才计数。测试会替换判断器，不能把阈值、负数规则等写死在循环里。',
  inputs:{a:[-15,30],b:[-15,30],c:[-15,30],rule:[0,2]},examples:[[-1,3,9,1],[-5,2,-3,0],[2,6,5,2],[0,0,0,2],[8,9,10,1]],
  ref:(a,b,c,k)=>[a,b,c].filter(x=>k===0?x<0:k===1?x>5:x%2===0).length,
  probe:`    std::vector<int> v{a,b,c};
    if (rule == 0) return matches(v, [](int x){ return x < 0; });
    if (rule == 1) {
        int limit = 5;
        return matches(v, [limit](int x){ return x > limit; });
    }
    struct Even { bool operator()(int x) const { return x%2 == 0; } };
    return matches(v, Even{});`,
  observe:'rule 为 0 时统计负数，为 1 时统计严格大于 5 的数，为 2 时统计偶数。调用方会传入不同的可调用对象。',
  tips:['循环不应该知道 rule 是几。调用者早已把对应的规则交了进来。','观察第二个形参叫什么，它接收一个元素时能返回真假。','把原先 if 中写死的比较，改成对判断器的一次调用。'],
  reason:'只通过某一种 rule，说明循环里可能保留着固定条件。检查每轮是否把 x 交给传入的 pred。',
  interview:'Lambda、普通函数、定义 operator() 的类为什么可以共用一个算法？什么时候需要类型擦除？',
  transfer:'给同一批端侧读数添加一个“超范围”规则，再把循环替换为标准库算法并比对结果。'
},{
  id:'cpp_forward',title:'完美转发与重载',prev:'cpp_move',link:'fusion',mins:18,
  scene:'给一组已有的推理接口加一层日志包装。原来传普通变量会走借用分支，传临时对象会走消费分支，加完包装以后却总是借用。',
  goal:'让模板包装函数保留调用者传入的左值或右值类别',
  why:'当 T 在本次调用中推导，且参数形如 T&& 时，传左值会把 T 推导为左值引用，引用折叠后形参仍是左值引用。传右值时 T 通常是非引用类型。函数体内有名字的 x 仍然是左值表达式。std::forward<T>(x) 利用推导得到的 T 恢复调用时的值类别。',
  choice:'包装器只负责记录、计时和转交，是否允许消费对象由原调用者决定。用 forward 把这个决定交给下游的重载选择。',
  limit:'具体类型 Frame&& 没有这一层类型推导。已经明确要消费时用 move 更直接。不要对同一个可能被消费的参数反复转发后继续依赖原值。完美转发也不会替你延长对象寿命。',
  terms:[['template<class T> int relay(T&& x)','在这里 T 由调用推导，T&& 是转发引用。const T&& 不满足这个条件。'],['T = int&','传入 int 左值时，int& 与外层 && 折叠后仍是 int&。'],['T = int','传入 int 右值时，形参类型是 int&&。但单独写名字 x 仍是左值表达式。'],['std::forward<T>(x)','对左值输入保留左值，对右值输入允许匹配右值重载。']],
  headers:'#include <utility>',columns:['原来传入','直接用名字','forward 后'],
  steps:[
    ['struct Tag { int operator()(int&) const {return 1;} int operator()(int&&) const {return 2;} };','用 1 标记左值分支，用 2 标记右值分支。','—','—','—'],
    ['auto pass = [](auto&& x){ return Tag{}(std::forward<decltype(x)>(x)); };','泛型 Lambda 的 auto&& 在这里也能转发。decltype(x) 保留声明中的引用类型。','—','—','—'],
    ['int v = 4;','先准备一个有名字的变量。','v','左值','—'],
    ['int a = pass(v);','推导出左值引用，左值分支返回 1。','左值','左值','左值 1'],
    ['int b = pass(4);','临时整数在里面有了名字，forward 恢复了它原来的类别。','右值','左值','右值 2'],
    ['return a * 10 + b;','把两个标签拼在一起，读作 1 和 2。','两次调用','—','12']
  ],output:12,
  quiz:['一个通用日志包装器既可能接收调用者后面还要用的对象，也可能接收临时对象。把所有参数都写成 std::move(x) 会怎样？','会把原本的左值也当成可消费的对象','这会改变下游重载选择。包装层应该把调用者原有的选择保留下来。','一定等价于 std::forward<T>(x)','move 不会根据 T 恢复左值输入。两者对左值的处理不同。'],
  code:`#include <utility>

int send(int& x)  { return 10 + x; }
int send(int&& x) { return 20 + x; }

template<class T>
int relay(T&& x) {
    // TODO 只改 send 的实参，保留调用者的选择
    return send(x);
}`,
  request:'不改两个 send。让 relay(v) 走左值重载，让 relay(std::move(v)) 走右值重载。只改 send 的实参，不能在包装器中手动构造分数。',
  inputs:{x:[0,9],temporary:[0,1]},examples:[[4,1],[4,0],[0,1],[9,0],[2,1]],
  ref:(x,t)=>x+(t?20:10),
  probe:`    int v = x;
    return temporary ? relay(std::move(v)) : relay(v);`,
  observe:'temporary 为 0 时传左值，返回 10+x。为 1 时人为给出右值表达式，返回 20+x。检查两条重载路径。',
  tips:['单独写 x 时，x 是一个有名字的表达式。','全改用 move 会让哪一半用例失败？','用 <utility> 的转发函数，模板实参填入 relay 已经推导出的那个 T。'],
  reason:'只通过左值用例，多半是原样传了 x。只通过右值用例，多半是无条件移动。检查是否使用了推导出的 T。',
  interview:'怎么区分转发引用和普通右值引用？分别把 v 和 std::move(v) 传给 relay，T 是什么？',
  transfer:'尝试把两个整型标签改成真实的只读查看与接管队列，说明包装器为什么不能随意消费左值。'
},
{
  id:'cpp_reuse',title:'复用缓冲区与地址失效',prev:'cpp_vector',link:'bank',mins:18,
  scene:'第一次推理只要两个输出，下一次可能要八个。你想复用一块 vector 存储，又担心把上一次缓存的 data() 交给这一次的写入接口。',
  goal:'在获取可写地址前确定长度，让同一容器安全处理多轮输出',
  why:'resize 可能让容器重新分配存储。旧 data() 指向过去的存储，分配变化后它不能继续使用。即便容量足够，resize 对仍然存在的前缀也会保留旧值。先确定本轮大小，再取得地址并覆盖本轮所有有效元素。',
  choice:'固定上限的连续输出可以提前预留容量，让每轮复用同一个容器。保持写指针只在这次同步写入内有效，后续变长或缩短时重新获取。',
  limit:'对于异步设备写入，还要等待完成事件，或者给每个在途请求独立的槽。预留过大的上限会占用内存。这个 CPU 练习只验证结果和复用约束，实际延迟要另做测量。',
  terms:[['v.data()','取连续存储区起点。空范围下不能解引用该地址。'],['v.resize(n, 0)','仅为新增元素填 0，已经存在的元素保留旧值。'],['std::fill_n(p, n, value)','从 p 开始依次赋值 n 次，调用者必须保证这 n 个元素存在且可写。'],['v.capacity()','可容纳的元素数量。保留容量不等于保留被缩掉元素的生命周期。']],
  headers:'#include <vector>\n#include <algorithm>',columns:['缓冲内容','有效长度','能否旧读'],
  steps:[
    ['std::vector<int> v{6, 6};','第 1 次同步写入已经完成。','6, 6','2','本轮可读'],
    ['v.resize(4, 0);','原始前缀没被清零，可能已换地址。不要再用旧指针。','6, 6, 0, 0','4','需重取'],
    ['int* p = v.data();','取本轮的当前起点。','6, 6, 0, 0','4','新地址可用'],
    ['std::fill_n(p, v.size(), 3);','覆盖所有有效位置，前缀没有残留。','3, 3, 3, 3','4','本轮可读'],
    ['return v.front() + v.back();','读取这次的首尾值。','3, 3, 3, 3','4','本轮可读']
  ],output:6,
  quiz:['GPU 仍在异步读取 v.data() 对应的缓冲。下一请求到来，想立即复用同一存储。怎样做？','等读取完成，或选择另一个空闲槽','即便地址不变，提前写入也可能覆盖上一请求还在读取的数据。','只要 reserve 过就可以直接写','预留容量约束重新分配，无法保证其他执行单元已经读完。'],
  code:`#include <vector>
#include <algorithm>
#include <cstdint>

void writeBatch(std::vector<int>& out, int n, int value) {
    // TODO 保留同一容器，调整当前长度并覆盖全部有效元素
    out.resize(n, value);
}`,
  request:'同一个 out 连续调用两次。每轮都要求长度为 n，所有元素都等于本轮 value。已有容量足够时沿用原存储。n 为 0 时不要读写任何元素。',
  inputs:{n1:[0,16],n2:[0,16],value:[1,40]},examples:[[2,4,3],[5,0,7],[0,3,4],[3,3,9],[8,2,10],[0,0,8]],
  ref:(a,b,v)=>b*v,
  probe:`    std::vector<int> out;
    out.reserve(16);
    writeBatch(out, n1, -1);
    if (out.size() != static_cast<unsigned>(n1)) return -1;
    for (int x : out) if (x != -1) return -2;
    auto first = reinterpret_cast<std::uintptr_t>(out.data());
    writeBatch(out, n2, value);
    if (out.size() != static_cast<unsigned>(n2)) return -1;
    if (n1 && n2 && first != reinterpret_cast<std::uintptr_t>(out.data())) return -3;
    int sum = 0;
    for (int x : out) {
        if (x != value) return -2;
        sum += x;
    }
    return sum;`,
  observe:'预留 16 项，第一轮填 −1，第二轮填给定值。−1 表示长度错，−2 表示旧值残留或写错，−3 表示两轮非空时换了起点。成功时返回第二轮的总和。',
  tips:['先试 n1 与 n2 相同。resize 会修改那些已经存在的元素吗？','把“创建正确数量的元素”和“覆盖全部已存在元素”当成两步。','参考第 3、4 行，取新地址后 fill_n。也可以使用范围 for 加可写引用。'],
  reason:'若出现 −2，通常是 resize 只填了新增的尾部，旧前缀被保留。把第二轮长度设成与第一轮一样再检查。',
  interview:'reserve 后的地址能缓存多久？如果 GPU 还在读，即使地址不变，能否立刻覆盖？',
  transfer:'为连续三帧画一个双缓冲时间线，标明采集、设备读取和下次允许覆盖各自的时刻。'
},
{
  id:'cpp_project',title:'实战 · 选择可推理的帧',prev:'cpp_optional',link:'sensor_mask',mins:25,
  scene:'一个边缘节点刚收到按到达顺序排列的候选帧。任务只允许再送一帧进推理队列。缺失帧要跳过，超预算的帧也要跳过。合格帧里优先选估计耗时最低的那一帧。',
  goal:'综合只读借用、范围遍历、筛选条件和可选返回值，写一个能向面试官解释的选择函数',
  why:'扫描到任意位置时，保存“已经看过的合格帧里最好的一个”。开始时没有候选。遇到不合格的直接跳过，遇到第一个合格的或耗时更低的就更新。相等时不替换，因此会保留先到者。扫描结束时保存的就是整个输入的最佳候选。',
  choice:'每次只需要一个结果，不必复制整批帧或完整排序。一趟扫描只需要与帧数成正比的时间和常数额外状态。用空状态表达没有候选，合法编号 0 和耗时 0 都能保留。',
  limit:'这是基于给定耗时估计的单次选择。估计错误、排队时间、跨帧公平性和功耗都可能改变真实调度结果。不要把通过这组测试当作真机性能结论。',
  terms:[['const std::vector<Frame>&','只读借用整个批次，不转移所有权。调用者保证遍历期间数据有效。'],['const auto& f','每一轮借用一帧，在循环里只读它的字段。'],['if (!best || f.ms < best->ms)','|| 会短路。没有候选时不执行右边，避免访问不存在的对象。'],['best->id','当 best 有值时读取候选的编号。编号 0 也是一个有效结果。'],['continue','立即结束本轮，直接处理下一个元素，适合提前排除不合格帧。']],
  headers:'#include <optional>\n#include <vector>',columns:['本次候选','允许通过','保留编号'],
  steps:[
    ['struct F { int id; int ms; bool seen; };','简化演示只展示三个已给定的候选。预算为 8 ms。','—','—','空'],
    ['std::optional<F> best;','开始时没有可选帧。','—','—','空'],
    ['auto take = [&](F x) { if (x.seen && x.ms <= 8 && (!best || x.ms < best->ms)) best = x; };','回调只在当前作用域使用，按引用更新本地候选。','—','—','空'],
    ['take({0, 1, false});','最快的一帧没有实际收到，直接排除。','0 / 1 ms','否','空'],
    ['take({1, 8, true});','刚好等于预算也可以。第一次出现合格帧。','1 / 8 ms','是','1'],
    ['take({2, 8, true});','同样合格且同样快，保留先到的编号 1。','2 / 8 ms','是','1'],
    ['return best ? best->id : -1;','只在观察出口把空状态编码为 −1。','结束','—','1']
  ],output:1,
  quiz:['现在只挑一个合格帧，并列时先到先得。输入可能有几千项。哪种方法更直接？','遍历一遍，仅在严格更快时替换当前候选','只保留一个当前最优项，严格比较自然留下最先出现的并列项。','先把输入按耗时完整排序，再从头选择','完整排序做了额外工作。若采用不稳定排序，并列项还可能改变到达顺序。'],
  code:`#include <optional>
#include <vector>

struct Frame {
    int id;
    int ms;
    bool seen;
};

std::optional<int> choose(const std::vector<Frame>& frames,
                          int budget) {
    // TODO 1. 准备一个可以为空的最佳候选
    // TODO 2. 只读遍历，排除缺失和超时，处理并列
    // TODO 3. 有结果交回 id，没有结果保持空
    return std::nullopt;
}`,
  request:'返回实际收到且 ms ≤ budget 的最快帧编号。并列保留先到项，没有合格帧返回 std::nullopt。输入可能为空，禁止修改原帧。尝试只扫描一遍，使用常数额外空间。最后用两句话说明为什么不会漏掉最佳项。',
  inputs:{a:[-1,30],b:[-1,30],c:[-1,30],budget:[0,30],n:[0,3]},examples:[[-1,8,8,8,3],[0,5,7,7,3],[8,10,-1,4,0],[-1,-1,-1,8,3],[6,7,2,8,3],[8,8,4,3,3],[4,4,4,5,3],[2,0,-1,0,2],[9,8,7,7,3],[4,1,1,4,3],[4,1,0,5,1],[7,8,1,3,2],[1,1,1,1,0]],
  ref:(a,b,c,d,n)=>{const v=[a,b,c].slice(0,n);let best=-1;v.forEach((x,i)=>{if(x>=0&&x<=d&&(best===-1||x<v[best]))best=i});return best},
  probe:`    std::vector<Frame> input;
    for (int x : {a,b,c}) {
        int id = static_cast<int>(input.size());
        if (id >= n) break;
        input.push_back({id, x < 0 ? 0 : x, x >= 0});
    }
    auto answer = choose(input, budget);
    if (!answer) return -1;
    return *answer >= 0 && *answer < n ? *answer : -2;`,
  observe:'a、b、c 是耗时，budget 是预算。调用者只取前 n 项，依次从 0 编号。n 为 0 时传入空容器。−1 表示缺失，进入函数前转换成 seen=false、ms=0。判题把空结果显示成 −1，非法编号显示成 −2。复杂度和解释由你自查。',
  tips:['先把输入转换成三行小表，依次写出每行是否收到、是否在预算内。','可以保存 std::optional<Frame> best。每次先排除缺失和超时，再看是否需要替换。','比较条件要先检查 !best，再用严格的小于比较耗时。循环结束后有候选就返回编号，否则返回空。'],
  reason:'若误选缺失帧，检查 seen。若等于预算被拒绝，检查边界。若并列时选到后面一项，检查替换条件。合法编号 0 和空结果需要区分。',
  interview:'请证明一趟扫描足够，并给出时间和空间复杂度。如果两台设备估计误差不同，你会新增哪一项观测？',
  transfer:'迁移到“未安装还是没收到”。将 seen 拆成两种掩码，并定义哪些情况跳过推理、哪些情况走单模态路径。'
}
]
