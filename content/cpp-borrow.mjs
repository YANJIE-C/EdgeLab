export default [
{
  id:'cpp_ref',title:'传值与引用',mins:10,prev:'cpp_values',link:'thread_index',
  scene:'推理结束后，计时器已经累计 12 ms。你调用 addTime(total, 3)，函数里看到了 15，外面打印却还是 12。到底改了谁？',
  goal:'让函数把耗时累加到调用者的同一个对象上',
  why:'传值时，形参是由实参初始化的新对象。这里它得到整数 12，改动只发生在副本上。引用在初始化时绑定已有对象，形参名和调用者的变量名都能访问同一个整数。对引用执行 +=，写入的就是调用者的对象。',
  choice:'函数职责是原地更新一个已经存在且不能为空的累计器时，用可写引用能把这个约定放进签名。输入的单次耗时只是一个小整数，按值传递就够了。',
  limit:'如果只是算出一个新值，让调用方决定是否覆盖旧值，按值接收再 return 更清楚。引用可能带来可见的副作用，也不会让一个已经失效的对象重新有效。',
  terms:[['int total','声明整数对象。调用函数时，形参名字即使也叫 total，按值传递照样是两个对象。'],['int& alias = total','这里 & 在声明里，表示引用。给同一个对象再取一个名字，之后不能让它改绑另一个对象。'],['alias = other','给被引用的对象赋值。它不会把 alias 改绑到 other。'],['&alias == &total','表达式里的 & 取地址。两个名字指向同一个 int，对它们取地址会相等。'],['void','函数不交回一个计算结果。这里要从调用者的变量里观察变化。']],
  columns:['原值 total','副本 copy','别名 alias'],
  steps:[
    ['int total = 12;', '只创建了一个整数对象。','12','—','—'],
    ['int copy = total;', 'copy 获得相同的初值，但有自己的存储。','12','12','—'],
    ['copy += 3;', '加在副本上，原对象仍是 12。','12','15','—'],
    ['int& alias = total;', '现在多了一个名字。它绑定的是 total，不是 copy。','12','15','→ total'],
    ['alias += 3;', '仍然加 3，这次通过 alias 写入。原对象 total 从 12 变成 15，copy 保持不变。','15','15','→ 15'],
    ['return total;', '两个地方都加过 3，原对象只增加一次。total 和 copy 数值相等，仍是不同对象。','15','15','→ 15']
  ],output:15,
  quiz:['做一份延迟预测，试算加上 3 ms 后是否超预算，但必须保留原测量值。参数怎么传更合适？','把小整数按值传入并返回预测值','试算需要独立副本，传值能把原观测和预测分开。','引用原值并直接做 +=','它会改写原测量值。只有明确要累加回原值时才适合这样做。'],
  code:`// 调用者希望 total 在函数结束后也发生变化。
void addTime(int total, int delta) {
    // TODO 先运行一次，再检查上面两个参数
    total += delta;
}`,
  blank:`// TODO 补全形参，让调用者观察到累计结果
void addTime(int total, int delta) {
}`,
  request:'先运行原程序，观察 12 和 3 这组输入。要求函数返回后，调用者的 total 变成 15。只改形参声明，保留 void 和函数体。delta 只负责提供本次耗时。',
  inputs:{initial:[0,300],delta:[0,90]},examples:[[12,3],[5,0],[0,9],[61,8],[143,27],[1,1]],
  ref:(a,b)=>a+b,
  probe:'    int total = initial;\n    addTime(total, delta);\n    return total;',
  observe:'调用者先设置 total，调用后再读它。判题只观察外面的 total，忽略函数里的打印。',
  tips:['点开“查看判题方式与调用代码”。函数执行完，哪一个对象还在？','total 要能改到调用者，delta 只供读取。它们的声明可以不同。','看看演示第 4 行。把给原对象取别名的符号放进第一个形参声明。'],
  reason:'调用后读到的还是初始值。想想 total += delta 修改的是调用者的累计器，还是一个新建的形参副本。',
  interview:'两个 int 都按引用传递会更快吗？先说明谁要被修改，再谈拷贝和别名。',
  transfer:'把函数改成只计算新总和并返回，调用方保留旧总和。说出这种接口更适合做哪类实验。'
},
{
  id:'cpp_const',title:'只读引用与拷贝',prev:'cpp_ref',link:'weights',
  scene:'每一帧都要查一次模型配置。配置里带着一张校准表。只读一个阈值，为什么拷贝构造函数却跑了几千次？',
  goal:'让读取函数借用配置，同时保留只读约束',
  why:'按值传入一个现成对象通常要构造形参副本。const Config& 可以直接绑定该对象，省去这份副本，并限制函数通过这个名字修改普通成员。调用者仍然拥有对象。这里用可观察的拷贝计数检查这个差异。',
  choice:'对象较大、调用期间保证有效、函数只读且不保存引用时，const 引用通常适合。接口也明确告诉读代码的人，输入不用于写回。',
  limit:'const 只限制这条访问路径。别处仍能修改原对象。把引用留给异步回调，需要另外保证对象还活着。小的 int 或 double 只读时一般按值即可。',
  terms:[['const Config& cfg','从右向左读，cfg 是引用，绑定到一个通过它只读的 Config。'],['const Config cfg','没有 & 时仍会构造一份独立的形参对象。const 只让副本保持只读。'],['Config(const Config& other)','拷贝构造函数。用现有 Config 初始化新 Config 会进入这里。'],['cfg.threshold','点号访问对象里的成员变量。']],
  headers:'struct Config { int threshold; };',
  columns:['原配置','副本','只读引用'],
  steps:[
    ['Config live{6};','用 6 初始化阈值。','6','—','—'],
    ['Config copy = live;','此时值相同，身份不同。','6','6','—'],
    ['const Config& view = live;','view 绑定已有配置。','6','6','→ 6'],
    ['live.threshold = 9;','所有者更新阈值。通过 view 再读会得到 9，独立副本保持 6。','9','6','→ 9'],
    ['return view.threshold;','只读引用没有冻结整个对象。','9','6','→ 9']
  ],output:9,
  quiz:['日志任务要在当前函数结束几秒后再读这个局部配置。最稳妥的选择是什么？','把需要的阈值按值交给日志任务','只复制一个小整数，任务拥有所需数据，外层对象销毁也不影响它。','保存配置的 const 引用','只读约束没有延长局部对象的生命周期，延迟读取可能悬空。'],
  code:`struct Config {
    int threshold;
    inline static int copies = 0;

    explicit Config(int n) : threshold(n) {}
    Config(const Config& other) : threshold(other.threshold) {
        ++copies;
    }
};

// TODO 让 readLimit 借用，不复制，且不能写入
int readLimit(Config cfg) {
    return cfg.threshold;
}`,
  blank:`struct Config {
    int threshold;
    inline static int copies = 0;
    explicit Config(int n) : threshold(n) {}
    Config(const Config& c) : threshold(c.threshold) { ++copies; }
};

// TODO 补全只读借用接口
int readLimit(Config cfg) { return 0; }`,
  request:'只改 readLimit 的形参，让它能接收只读的 Config，返回 threshold，又不触发复制。测试把拷贝次数大于 0 记作 −1。不要删除计数器。',
  inputs:{threshold:[0,8192]},examples:[[42],[0],[512],[7],[1024],[3]],ref:n=>n,
  probe:'    const Config cfg{threshold};\n    Config::copies = 0;\n    const int found = readLimit(cfg);\n    return Config::copies == 0 ? found : -1;',
  observe:'返回 −1 表示检测到一次或多次复制。只去掉 const 会导致只读实参无法传入可写引用。',
  tips:['先找 Config 在哪一行会增加 copies。','只写 const Config cfg，cfg 仍是一份副本。','同时表达“借用”和“只读”。查看拷贝构造函数接收 other 的写法。'],
  reason:'出现 −1 代表拷贝发生了。按值构造副本后即使完全不改它，复制的开销仍在。',
  interview:'调用一个只读函数，为什么仍有可能发生昂贵的复制？什么时候按值反而更简单？',
  transfer:'把 Config 换成一个单独的 int。重新判断是否还要使用引用。'
},{
  id:'cpp_ptr',title:'指针与空值',prev:'cpp_ref',link:'sensor_mask',
  scene:'推理函数总要给出结果，但只有开启性能采样时才有人接收耗时。没有人要这份额外数据，怎样表示？',
  goal:'用可空指针表达可选的写入目标',
  why:'指针变量保存一个地址或空指针值。把指针按值传给函数时，地址被复制，指向的对象仍然是原来的对象。给指针变量重新赋值只改变它自己的地址，用 * 访问才会读写目标。',
  choice:'可有可无的输出、存在就写入且调用者负责生存期，用 T* 很自然。一定存在的单个输出优先考虑 T&，只有一个结果时直接 return 通常最清晰。',
  limit:'空指针不能解引用。非空也不说明对象仍有效，离开作用域或释放后的旧地址可能看起来没变。',
  terms:[['int* out','声明指向一个 int 的指针。这里的 * 属于声明。'],['&ms','取 ms 的地址，交给一个指针。'],['*out = 5','表达式中 * 访问 out 指向的整数，随后把 5 写进去。'],['nullptr','表示不指向任何对象。if (out) 先检查是否非空。']],
  columns:['耗时 ms','指针 out','写入位置'],
  steps:[
    ['int ms = 4;','先有一个可写的整数。','4','—','—'],
    ['int* out = &ms;','out 保存 ms 的地址。','4','→ ms','ms'],
    ['*out = 8;','对象改变，地址没变。','8','→ ms','ms'],
    ['out = nullptr;','只清空指针，不会清掉 ms。','8','空','无'],
    ['if (out) *out = 9;','指针为空，跳过写入。','8','空','跳过'],
    ['return ms;','返回原对象最终的值。','8','空','—']
  ],output:8,
  quiz:['某函数必须更新一个已有的计数器，不允许缺省。哪个参数更直接？','int& counter','引用可以表达必须提供对象而且允许写回。','int* counter，空时跳过','这样悄悄允许了缺省，调用方漏传计数器也难发现。'],
  code:`void reportTime(int* out, int ms) {
    if (out == nullptr) return;
    // TODO 把 ms 写到调用者提供的位置
    out = nullptr;
}`,
  blank:`void reportTime(int* out, int ms) {
    // TODO 可以不提供目标。提供时写入
}`,
  request:'实现可选耗时输出。enabled 为 1 时 out 指向调用者的 result，写入 ms。为 0 时传入 nullptr，直接返回。初始哨兵值 −1 必须保留。',
  inputs:{enabled:[0,1],ms:[0,1000]},examples:[[1,13],[0,7],[1,0],[0,0],[1,42],[0,931]],ref:(on,n)=>on?n:-1,
  probe:'    int result = -1;\n    reportTime(enabled ? &result : nullptr, ms);\n    return result;',
  observe:'返回调用者的 result。未开启采样时没有写入目标，result 仍是 −1。',
  tips:['先读调用代码。enabled 为 0 时 out 里是什么？','先判空，再考虑改变的是地址还是地址处的整数。','声明里的 * 定义指针，写入目标时还需要在表达式里使用解引用。'],
  reason:'如果总得到 −1，有可能只改了指针变量。如果程序中断，检查写入前是否已经排除了空指针。',
  interview:'按值传入的指针为什么仍可以修改调用方的数据？如何表示可选输出？',
  transfer:'如果希望函数把调用者的指针也改为 nullptr，为什么现在的参数类型做不到？'
},
{
  id:'cpp_slice',title:'指针和长度一起用',prev:'cpp_ptr',link:'dot_product',
  scene:'一帧传感器数据放在一块连续内存里。只想统计其中一个窗口，不希望先把它整体复制出来。',
  goal:'把连续区间看作起始位置和元素个数',
  why:'对 int 指针加 1 会指向下一个 int，步长由元素类型决定。p[i] 和 *(p + i) 访问同一元素。数组作为普通函数形参时会调整成指针，无法从这个指针本身恢复原数组长度。',
  choice:'只读的连续区间在 C++17 接口里可以传 const int* 和长度。现有数据能直接使用。若接口只接收 vector，const vector<int>& 可把长度和对象绑在一起。',
  limit:'只能在同一数组的有效范围内访问。尾后位置可作为边界，不能解引用。空指针不做解引用，也不把 sizeof(p) 当作数组长度。',
  terms:[['const int* p','指针可改指向，通过 p 不能改所指的 int。'],['int* const p','指针本身不能再指向别处，所指 int 仍可写。'],['p + k','按元素移动 k 个位置。再乘 sizeof(int) 会把步长重复算一次。'],['[0, n)','读取从 0 开始的 n 个元素，最大下标为 n−1。']],
  columns:['原数组','当前指针','读到的值'],
  steps:[
    ['int x[] = {2, 5, 9};','画出连续的三个格子。','[2, 5, 9]','—','—'],
    ['const int* p = x + 1;','跳过第一个元素，窗口从 5 起步。','[2, 5, 9]','→ x[1]','5'],
    ['int a = p[0];','窗口的相对下标 0 对应整个数组的下标 1。','[2, 5, 9]','→ x[1]','5'],
    ['int b = *(p + 1);','从窗口起点再往前走一个元素。','[2, 5, 9]','→ x[1]','9'],
    ['return a + b;','整个过程没有复制数组。','[2, 5, 9]','→ x[1]','14']
  ],output:14,
  quiz:['p 指向 8 个 float 的首元素。取从 0 开始的第 3 号元素，怎么写？','*(p + 3)','指针算术会自动按 float 的元素宽度移动。','*(p + 3 * sizeof(float))','多乘了一次宽度，常见 4 字节 float 下会跳到第 12 号，越过数组。'],
  code:`int sumWindow(const int* p, int n) {
    int sum = 0;
    // TODO 只读从 p 开始的 n 个整数
    return sum;
}`,
  request:'测试数组是 [a,b,c]，start 表示跳过几个元素。调用者已把指针移到窗口起点，n 是剩余长度。返回这段元素的和。空窗口传 nullptr 和 0。',
  inputs:{a:[-20,20],b:[-20,20],c:[-20,20],start:[0,3]},examples:[[2,5,9,1],[2,5,9,0],[2,5,9,3],[-4,0,8,2],[10,-5,1,1],[-9,-8,-7,0]],
  ref:(a,b,c,k)=>[a,b,c].slice(k).reduce((s,x)=>s+x,0),
  probe:'    const int x[] = {a, b, c};\n    return sumWindow(start == 3 ? nullptr : x + start, 3 - start);',
  observe:'start 只在调用处使用。函数收到的 p 已经偏移，不能再跳过一次。',
  tips:['把窗口起点在纸上标成新的 0 号。','当 n 为 0 时，循环体一次都不该执行。','对每个有效的 i，读 p[i] 累加。小心别把 <= 当成 <。'],
  reason:'检查起点是否重复偏移、最后一个下标是否等于 n。空窗口不应该读到任何值。',
  interview:'为什么函数形参写成 int a[] 后，sizeof(a) 不能告诉你原来有几个元素？',
  transfer:'如果每个传感器有 14 个特征，只取下一路的第一个元素，起始指针应该前进多少个 float？'
},
{
  id:'cpp_cursor',title:'移动指针本身',prev:'cpp_slice',link:'ring',mins:14,
  scene:'解析连续帧时，函数里已经 ++p。回到外面却又读了一遍同一帧。指针能修改外部数据，为什么不能自动更新外部的读取位置？',
  goal:'区分借用数据和借用指针变量',
  why:'调用时只复制地址，函数里 ++p 改的是形参这份地址。const int*& cursor 从名字向左读，cursor 是一个引用，绑定到指向只读整数的指针变量。改变这个引用，就会更新外面的读取位置。',
  choice:'要同时返回一个状态并推进调用者的游标，可以传指针引用。若只需要下一个位置，直接返回新指针或下标往往更容易跟踪。',
  limit:'指针移动必须受剩余长度保护。不能让 cursor 指向已经离开作用域的局部数组。这里没有转移底层数据的所有权。',
  terms:[['const int* p','可以改变 p 的值，不能通过 p 修改元素。'],['const int*& alias = p','alias 绑定指针变量 p，写 alias 就是写 p。'],['++p 与 ++(*p)','前者改位置，后者改元素。所指数据是 const 时，后者不允许。']],
  columns:['外部指针','指针副本','指针引用'],
  steps:[
    ['int x[] = {8, 6, 4};','三个元素由同一数组拥有。','—','—','—'],
    ['const int* p = x;','p 指向第 0 项。','→ 8','—','—'],
    ['auto copy = p;','复制的是地址，数组仍然只有一个。','→ 8','→ 8','—'],
    ['++copy;','只移动副本，p 保持原位。','→ 8','→ 6','—'],
    ['const int*& ref = p;','ref 绑定 p 这个指针变量。','→ 8','→ 6','同 p'],
    ['++ref;','通过引用移动，外面的 p 也改了。','→ 6','→ 6','同 p'],
    ['return *p;','读取 p 现在指向的元素。','6','→ 6','同 p']
  ],output:6,
  quiz:['要读后一个样本，但原游标下次还要用。应怎样传游标？','复制 const int* 再移动副本','只移动本地指针即可，不应让外部游标跟着走。','传 const int*& 并修改它','这样会消耗调用者的游标，适合明确要求推进的位置。'],
  code:`void advanceOne(const int* cursor, int remaining) {
    // TODO 保持数据只读，让调用方的指针也前进
    if (remaining > 0) ++cursor;
}`,
  blank:`void advanceOne(const int* cursor, int remaining) {
    // TODO 非空才前进，改变调用者的指针
}`,
  request:'修改 advanceOne 的声明。还有元素时，让调用者的指针前进 1 个位置，已经到尾后则保持不动。不能改写数组。测试只比较位置，不会读取尾后元素。',
  inputs:{index:[0,3]},examples:[[0],[3],[1],[2]],ref:n=>Math.min(n+1,3),
  probe:'    const int x[] = {8, 6, 4};\n    const int* p = x + index;\n    advanceOne(p, 3 - index);\n    for (int i = 0; i <= 3; ++i) if (p == x + i) return i;\n    return -1;',
  observe:'返回调用后的下标。3 表示合法的尾后位置，不去读取 x[3]。',
  tips:['画出 p 和 cursor 两个保存地址的变量。','如果要使两个变量名变成同一个指针的别名，需要引用谁？','保留指向元素的 const 和 *，在指针声明上增加引用。'],
  reason:'如果下标不变，说明 ++cursor 只移动了地址的副本。原数组本身无需改动。',
  interview:'分别解释 const int*、int* const、const int*&。哪个能推进调用者的游标？',
  transfer:'如果输入区间经常变化，试试用整数偏移和长度表达同一接口。'
}
]
