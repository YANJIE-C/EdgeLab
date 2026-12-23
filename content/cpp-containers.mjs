export default [
{
  id:'cpp_vector',title:'vector 的大小与容量',prev:'cpp_class',link:'bank',mins:14,
  scene:'你给推理输出预留了 6 个位置。调试器显示 capacity 已经够了，为什么 size 还是 0，写 out[0] 仍然越界？',
  goal:'按需要创建可用的输出元素，并保留已经填好的前缀',
  why:'vector 管理一块连续的元素存储。size 是当前存在的元素个数，下标必须小于 size。capacity 表示不重新分配时最多能放多少个元素。reserve 只请求容量。resize 调整元素个数，变长时补建元素，变短时销毁尾部元素。',
  choice:'已知模型要写 n 个结果，先 resize(n)，这样从 0 到 n−1 都有元素。只知道上限时先 reserve，再为真正收到的数据逐个 push_back。',
  limit:'扩容重新分配时，指向旧元素的地址、引用和迭代器会失效。缩短后尾部元素也已经不存在。每次追加前都只 reserve(size()+1) 还可能造成频繁搬运。',
  terms:[['std::vector<int> v{7}','花括号里的 7 是一个元素。圆括号 v(7) 在这里表示七个初值为零的整数。'],['v.reserve(n)','需要时把容量提高到至少 n，已有元素个数不变。'],['v.resize(n, -1)','保留能放下的旧前缀，新出现的位置用 −1 初始化。'],['v.push_back(x)','把一个新元素接到末尾，size 增加 1。'],['v.size()','返回无符号的元素计数。size 可能为 0，减 1 之前先判空。']],
  headers:'#include <vector>',columns:['现有元素','size','容量下界'],
  steps:[
    ['std::vector<int> v{7};','目前只有 7 这个元素可读。','[7]','1','≥ 1'],
    ['v.reserve(4);','拿到空间，不能访问 v[1]。容量可能比 4 大。','[7]','1','≥ 4'],
    ['v.resize(3, -1);','补建了两个元素，原来的 7 还在。','[7,−1,−1]','3','≥ 4'],
    ['v.push_back(9);','容量足够，末尾增加 9。','[7,−1,−1,9]','4','≥ 4'],
    ['v.resize(1);','只留下首元素，缩短不会要求释放容量。','[7]','1','≥ 4'],
    ['return v[0];','此时只有下标 0 可以安全读取。','[7]','1','≥ 4']
  ],output:7,
  quiz:['预估最多有 60 帧，但常常只收到 8 帧。下游要用 size 判断实收帧数。怎么准备空队列？','先 reserve(60)，每次收到一帧再 push_back','能避免在预计范围内反复扩容，size 也等于实收帧数。','先 resize(60)，每次收到再 push_back','还没收到数据时就已经有 60 个元素，追加第一帧后 size 会是 61。'],
  code:`#include <vector>

void prepare(std::vector<int>& out, int n) {
    // TODO 调整元素个数，保留前缀，新位置填 -1
    out.reserve(n);
}`,
  request:'out 初始为 {first}。调整到恰好 n 个元素，原有元素能留下就留下，新增位置都填 −1。n 为 0 时清空。不要改调用者，也不要访问尚未创建的下标。',
  inputs:{first:[0,99],n:[0,30]},examples:[[8,4],[7,0],[3,1],[0,2],[15,6],[71,13]],
  ref:(a,n)=>n?a-n+1:0,
  probe:`    std::vector<int> out{first};
    prepare(out, n);
    if (out.size() != static_cast<unsigned>(n)) return -1001;
    int sum = 0;
    for (int i=0; i<n; ++i) {
        if (out[i] != (i == 0 ? first : -1)) return -1002;
        sum += out[i];
    }
    return sum;`,
  observe:'先验长度，错误显示 −1001。逐项核对前缀和填充值，错误显示 −1002。都对时返回元素之和。',
  tips:['先预测执行 reserve 后 out.size() 的值。','n 比旧长度小时也需要删除多余的元素。','看演示第 3 行。这个成员函数的第二个参数控制新增位置的初值。'],
  reason:'看到 −1001 就检查 size，看到 −1002 就逐项检查是否保留了旧元素且用 −1 填了新位置。',
  interview:'reserve(512) 后能直接把 v.data() 当成 512 个现有 float 交给输出接口吗？说明下标范围和重新分配风险。',
  transfer:'为每窗最多 5 条、实际数量未知的投影写一个追加接口，说清楚 reserve 应放在哪一层。'
},
{
  id:'cpp_range',title:'范围 for 与 auto&',prev:'cpp_ref',link:'dot_product',
  scene:'你把传感器清洗代码从下标循环换成了范围 for。循环里负数变成了 0，传给下一层的数组里却还有负数。',
  goal:'让范围循环修改容器里的元素，分清副本、只读借用和可写借用',
  why:'每轮循环都会从迭代器指向的元素初始化循环变量。在 vector<int> 里，auto x 得到一个新的 int，auto& x 则绑定当前元素。它们的初值看起来相同，但只有后者的赋值会写回容器。',
  choice:'逐项校正原数据用 auto&，只做统计且元素较大时用 const auto&。对于要保留原值的小整数，拷贝到局部变量中再处理也很合适。',
  limit:'范围循环会记住遍历的终点。循环中对同一个 vector 增删元素可能使迭代器或终点失效。需要过滤时可以写到另一份容器。这里讨论普通 vector<int>，特殊的 vector<bool> 还有代理对象。',
  terms:[['auto x = v[0]','根据初始化表达式推导类型。这里推得 int，x 是副本。'],['auto& x = v[0]','保留引用，写 x 就是写 v[0]。'],['for (const auto& x : v)','冒号左边声明每轮使用的名字，右边是被遍历的范围。const 禁止通过 x 写入。']],
  headers:'#include <vector>',columns:['第 0 项','第 1 项','第 2 项'],
  steps:[
    ['std::vector<int> v{-2, 5, -1};','先记住两个异常值的位置。','−2','5','−1'],
    ['for (auto x : v) { if (x < 0) x = 0; }','每轮丢掉一个改过的副本，原数据没变。','−2','5','−1'],
    ['for (auto& x : v) { if (x < 0) x = 0; }','这一次 x 逐个绑定元素，两个负数都被写回。','0','5','0'],
    ['return v[0] + v[1] + v[2];','函数外面也能读到清洗后的三个值。','0','5','0']
  ],output:5,
  quiz:['日志只需要读出每帧的大型描述对象，且不希望意外改写。循环变量优先用哪种？','const auto& frame','绑定到当前对象，避免对象副本，还限制了通过 frame 写入。','auto frame','对普通对象容器，它会在每轮建立一个独立副本，可能连同动态数组一起复制。'],
  code:`#include <vector>

void calibrate(std::vector<int>& frames, int bias) {
    // TODO 把每个元素都加上 bias，原地写回
    for (auto x : frames) {
        x += bias;
    }
}`,
  request:'保持函数签名和 x += bias 不变。让原容器的每一个值都加上偏置，偏置可以是负数。',
  inputs:{a:[-50,50],b:[-50,50],c:[-50,50],bias:[-10,10]},examples:[[2,5,8,3],[1,1,1,-2],[-3,0,3,0],[4,2,1,1],[0,0,0,-1]],
  ref:(a,b,c,d)=>a+b+c+3*d,
  probe:`    std::vector<int> v{a, b, c};
    calibrate(v, bias);
    if (v.size() != 3) return -1001;
    if (v[0]!=a+bias || v[1]!=b+bias || v[2]!=c+bias)
        return -1002;
    return v[0]+v[1]+v[2];`,
  observe:'调用者逐项读取原容器。长度变化显示 −1001，任一值没有正确写回显示 −1002，全对才返回三项之和。',
  tips:['不要只观察循环内的 x，再看离开循环后的 frames。','函数已经按引用接收了容器。容器里的每个元素又是怎么交给 x 的？','把“传值与引用”里给整数取别名的声明方法用在 auto 后。'],
  reason:'−1002 表示至少一项没有写回。即便 frames 是引用，循环变量仍可单独复制元素。',
  interview:'函数参数是 vector<int>&，为什么 for (auto x : frames) 仍可能做拷贝？描述两个不同的初始化位置。',
  transfer:'把预处理拆成“只读统计”和“原地校正”两段，分别选择循环变量声明。'
},{
  id:'cpp_lambda',title:'Lambda 与捕获',prev:'cpp_range',link:'p95',mins:16,
  scene:'你要统计多少次推理超过预算。任务进队时预算是 10 ms，执行前配置被改成了 20 ms。统计应该遵循接单时的预算，怎样让回调记住它？',
  goal:'读懂捕获列表，创建能带着阈值离开函数的判断器',
  why:'Lambda 表达式会构造一个可调用的闭包对象。按值捕获 limit 会把那一刻的值保存到闭包中。按引用捕获则经由原对象读取新值，原对象必须活到最后一次使用。count_if 在半开区间内对每个元素调用判断器，累计返回 true 的次数。',
  choice:'接单时的预算属于任务快照，复制一个小整数很便宜，返回闭包后仍有自己的值。判断器只做一次比较，放在使用点附近容易核对阈值和边界。',
  limit:'要读不断变化的共享配置时，副本可能过期。先确保配置的生命周期覆盖所有调用，再处理并发同步。绝对不要把引用了局部形参的闭包返回给调用者。',
  terms:[['[limit]','捕获列表。按值记住外部的 limit，[] 表示无需捕获局部变量。'],['(int ms) -> bool','圆括号列出每次调用时的输入。箭头给出返回类型，简单情形可省略。'],['[&limit]','引用捕获，后续会看到外部变量的变化，对象死亡后不能再通过它读值。'],['std::count_if(first, last, pred)','遍历从 first 到 last 之前的元素。pred 是能返回真假结果的可调用对象。']],
  columns:['当前预算','快照判断 15','引用判断 15'],
  steps:[
    ['int limit = 10;','模拟一份仍然存活的配置。','10','—','—'],
    ['auto saved = [limit](int x){ return x > limit; };','记下此刻的 10。','10','真','—'],
    ['auto live = [&limit](int x){ return x > limit; };','两者先得到相同结论。','10','真','真'],
    ['limit = 20;','saved 仍读 10，live 读到新预算。','20','真','假'],
    ['return saved(15) + live(15);','布尔值参加加法时，真变为 1，假变为 0。','20','1','0']
  ],output:1,
  quiz:['函数返回一个回调，形参 int limit 在函数结束后销毁。回调还要读接单时的值。选哪一个？','[limit](int x){ return x > limit; }','闭包拥有整数副本，调用发生在函数返回之后也能读取。','[&limit](int x){ return x > limit; }','引用捕获不延长形参寿命。等调用者运行回调时，原来的形参已经销毁。'],
  code:`#include <algorithm>
#include <vector>

auto makeOverBudget(int limit) {
    // TODO 安全带走预算，严格超过预算才算超时
    return [](int ms) { return ms > 10; };
}`,
  request:'补全工厂函数返回的 Lambda。阈值由调用者给出，ms 等于预算时合格。它必须能在 makeOverBudget 返回后独立使用。',
  inputs:{a:[0,100],b:[0,100],c:[0,100],budget:[0,100]},examples:[[9,10,11,9],[0,3,4,4],[11,12,16,10],[5,5,5,5],[60,90,80,70],[0,1,2,0]],
  ref:(a,b,c,k)=>[a,b,c].filter(x=>x>k).length,
  probe:`    auto over = makeOverBudget(budget);
    std::vector<int> v{a, b, c};
    return std::count_if(v.begin(), v.end(), over);`,
  observe:'测试先取出回调，等工厂函数返回，再让算法逐一调用它。返回超时次数。数值测试无法证明引用的生命周期安全，请自己再检查捕获列表。',
  tips:['预算不能写死。闭包里要保存什么？','传给判断器的 ms 每次不同，limit 却应该保持接单时的值。','看演示第 2 行。把要保存的形参写进方括号，比较使用严格大于。'],
  reason:'换一组 budget 看答案是否跟着变。再让 ms 恰好等于 budget，检查是否意外计入超时。',
  interview:'把 [limit] 换成 [&limit]，在函数里立即调用和把回调退回队列分别有什么风险？',
  transfer:'分别设计“基于接单时预算”和“基于执行时预算”的判断器，说明哪个对象负责让配置活得足够久。'
},
{
  id:'cpp_sort',title:'排序与并列规则',prev:'cpp_lambda',link:'p95',mins:15,
  scene:'两台设备的 P95 都是 9 ms。换一次输入顺序，调度结果就换一台。需要一个可解释、可复现的并列规则。',
  goal:'为 std::sort 定义先比延迟、再比编号的严格顺序',
  why:'比较器回答“左边必须排在右边前面吗”。严格顺序要求自己不能排在自己前面，先后关系具有传递性，比较器判为等价的关系也要传递。把两个字段组成元组后按字典序比较，第一项相等才会看下一项。',
  choice:'先低延迟、后小编号的规则能让相同设备数据在输入顺序变化时仍得到同一结果。std::tie 把已有字段组成引用元组，可以直接用 < 表达优先级。',
  limit:'如果只关心排名第一，可以用 min_element 做一次线性扫描。若并列时要保留接收顺序，可只比较延迟并用 stable_sort。比较器写成 <= 违反算法前提，会导致未定义行为。',
  terms:[['const Device& a','算法只需要读记录。按只读引用接收，避免每次比较都复制记录。'],['std::tie(a.ms, a.id)','生成按上述次序排列的引用元组。这里只在字段还活着时立即比较。'],['a.ms < b.ms','严格比较，相等时结果为假。只比这一项没有规定并列设备的先后。'],['v.begin(), v.end()','指定整个范围。end 指向最后一个元素之后，不能解引用。']],
  headers:'#include <algorithm>\n#include <tuple>\n#include <utility>\n#include <vector>',columns:['第 1 位','第 2 位','第 3 位'],
  steps:[
    ['using Item = std::pair<int, int>;','用一对整数表示 (延迟, 编号)。','—','—','—'],
    ['std::vector<Item> v{{9,3},{15,2},{9,1}};','同为 9 ms 的编号 3 先出现。','9 / 3','15 / 2','9 / 1'],
    ['std::sort(v.begin(), v.end());','pair 的默认比较按字典序，先比较第一项，再比较第二项。','9 / 1','9 / 3','15 / 2'],
    ['return v.front().second;','首项的第二个字段是入选编号。','编号 1','编号 3','编号 2']
  ],output:1,
  quiz:['设备延迟相同时，业务要求原先排队靠前的设备先执行。比较器和算法怎么配合？','只按延迟做严格比较，使用 stable_sort','延迟相同的元素等价，稳定排序能保留它们在输入中的先后。','用编号打破并列，使用 sort','这样并列时会按编号排，可能打乱原排队顺序。'],
  code:`#include <algorithm>
#include <tuple>
#include <vector>

struct Device { int ms; int id; };

bool earlier(const Device& a, const Device& b) {
    // TODO 先比延迟，延迟相同再比设备编号
    return a.ms < b.ms;
}`,
  request:'只改 earlier。延迟小的在前，延迟相同时编号小的在前。两条完全一样的记录互相比都应返回 false。禁止用 <=。',
  inputs:{a:[0,50],b:[0,50],c:[0,50]},examples:[[9,9,9],[3,7,5],[8,3,3],[8,3,8],[2,2,17],[5,0,1]],
  ref:(a,b,c)=>[[a,3],[b,2],[c,1]].sort((x,y)=>x[0]-y[0]||x[1]-y[1]).reduce((acc,x)=>acc*10+x[1],0),
  probe:`    std::vector<Device> v{{a,3},{b,2},{c,1}};
    for (const auto& x : v) for (const auto& y : v) {
        int left = x.ms * 10 + x.id, right = y.ms * 10 + y.id;
        if (earlier(x,y) != (left < right)) return -1;
    }
    std::sort(v.begin(), v.end(), earlier);
    return v[0].id*100 + v[1].id*10 + v[2].id;`,
  observe:'a、b、c 对应设备 3、2、1。先逐对检查比较器，包括自己和自己，错误显示 −1。通过后才排序，把三个编号依次拼成一个数。',
  tips:['把 ms 和 id 都设为相同，比较器应该返回什么？','只有 a.ms 与 b.ms 相等时才轮到比较编号。','可写 if 分支。也可以把两个字段按优先级用 std::tie 组合起来，用 < 比较。'],
  reason:'−1 表示至少有一对先后关系不对。先看相等时怎么处理，然后核对字段优先级。',
  interview:'a.ms <= b.ms 为什么不能当作排序比较器？并列时更想按原到达顺序怎么办？',
  transfer:'在同延迟时加入功耗作为第二排序键，再以编号兜底。思考只选最快一台时能否避免完整排序。'
},
{
  id:'cpp_optional',title:'optional 与缺失值',prev:'cpp_const',link:'sensor_mask',mins:13,
  scene:'一次测量可能得到 0，也可能完全没有数据。如果把两种情况都写成 0，后面根本无法区分。',
  goal:'让函数明确表示“有一个读数”和“这次没有读数”',
  why:'optional<int> 保存一个是否处于有值状态的标记，有值时里面还存在一个 int。if (reading) 检查是否有值，因此装着 0 的 optional 也能进入分支。只有确认有值之后才能解引用。',
  choice:'缺测是正常分支，调用者会决定跳过还是补默认值。让返回类型带上缺失信息，可以保留全部合法读数，包括 0 和负数。',
  limit:'若还要区分未安装、传输失败和超时，单个“空”会丢掉原因。可用状态枚举和结构体传递来源。value_or 会提前求出参数，昂贵的回退计算宜用显式分支。',
  terms:[['std::optional<int>','C++17 的可选整数。它可以没有值，也可以含一个整数。'],['std::nullopt','明确返回空状态。'],['if (r) 与 *r','前者检查是否有值，后者读取里面的对象。先确认再解引用。'],['r.value_or(9)','有值时读出该值，没有值时给出 9，不改变 r。']],
  headers:'#include <optional>',columns:['是否有值','内部读数','回退为 9'],
  steps:[
    ['std::optional<int> r = std::nullopt;','空状态，不能用 *r 读取。','否','—','9'],
    ['r = 0;','已经有读数，0 本身是合法数据。','是','0','0'],
    ['int saved = r.value_or(9);','saved 得到内部值 0。','是','0','0'],
    ['r.reset();','新一轮测量开始，取消现有值，saved 不变。','否','—','9'],
    ['return saved + r.value_or(9);','前一轮的 0 加本轮回退值 9。','否','—','9']
  ],output:9,
  quiz:['下一步会根据“没安装”和“暂时断线”选择不同模型。只返回空的 optional 够用吗？','还需要明确的状态枚举','空状态只表示没有数值，无法独自说明缺失原因。','够用，把两种情况都置空','下游拿到同一个空状态后，无法恢复路由决策需要的原因。'],
  code:`#include <optional>

std::optional<int> readFrame(bool seen, int value) {
    // TODO 缺失时表达空状态，保留合法的 0
    return seen ? value : 0;
}`,
  request:'收到数据时原样返回 value，即便等于 0。没有收到时返回空。不要在你的函数里决定回退值。',
  inputs:{seen:[0,1],value:[-40,40],fallback:[50,99]},examples:[[0,7,60],[1,0,59],[1,-3,90],[0,0,52],[1,8,85]],
  ref:(s,v,d)=>s?v:d,
  probe:`    auto r = readFrame(seen != 0, value);
    return r.value_or(fallback);`,
  observe:'由调用者选择回退读数 fallback。测试刻意让它和所有合法读数不同，这样可以看出有没有正确表达缺失。',
  tips:['0 在这里也是合法的测量结果。','让调用者负责回退。你的函数只回答有没有数据，数据是什么。','用 if 分开两种返回，缺失分支使用 std::nullopt。'],
  reason:'若缺失时总得到 0，说明你返回的是一个含 0 的 optional。它会让 value_or 忽略回退值。',
  interview:'std::optional<int>{0} 放进 if 会走哪个分支？它能否独自表达两种缺测原因？',
  transfer:'回到传感器掩码实验，分别画出“是否安装”和“本窗是否收到”两个判断，找出哪些信息不能压成一个布尔值。'
}
]
