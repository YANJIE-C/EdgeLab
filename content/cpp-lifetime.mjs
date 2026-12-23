export default [
{
  id:'cpp_life',title:'返回值与悬空引用',prev:'cpp_const',link:'reuse',mins:12,
  scene:'解码函数在栈上创建一份结果。为了省一次复制，把返回类型改成 const Result&。第一次打印似乎没问题，后面的帧却开始串值。',
  goal:'让函数返回一个离开当前作用域后仍然有效的结果',
  why:'非静态局部对象在退出所属作用域时结束生命。返回它的引用只传出访问方式，没有把对象带出去。按值返回会把结果交给调用方。C++17 中直接返回同类型的临时值可以直接构造结果对象，返回具名局部对象也常能消除复制，但不能假定一定发生。',
  choice:'创建新结果时倾向按值返回。只有外部对象确定比使用者活得更久，且确实需要借用其中数据时，才考虑引用返回。',
  limit:'返回局部变量的引用、地址或指向其内部的视图，都可能悬空。程序偶尔打印出预期值并不能证明安全。演示只读取仍然存活的对象。',
  terms:[['Result make(int x)','返回类型是 Result，调用者拿到一个对象。'],['const Result&','借用，不拥有。只读不会延长函数内部局部变量的寿命。'],['{ ... }','花括号限定局部对象的生存范围。退出这个范围时，自动对象按构造的逆序销毁。']],
  headers:'struct Result { int score; };',
  columns:['内部对象','外部结果','谁还活着'],
  steps:[
    ['Result out{0};','外层对象一直活到 demo 结束。','—','0','out'],
    ['{ Result local{7};','进入内层块，创建 local。','7','0','两个'],
    ['  out = local;','把值复制给外层对象，两个对象独立。','7','7','两个'],
    ['}','local 生命周期结束。屏幕上的记录只表示过往状态。','已销毁','7','out'],
    ['return out.score;','此时仍可安全访问 out。','已销毁','7','out']
  ],output:7,
  quiz:['需要把解码结果排队，函数结束后另一个线程才会读。哪种返回更可靠？','将新建的结果按值返回并让队列持有','队列中的对象具有独立的生命周期。','返回局部结果的 const 引用','函数返回时局部对象已销毁，另一个线程看到的是悬空访问路径。'],
  code:`#include <type_traits>
struct Result { int score; };

// TODO 从输入创建一份独立的快照
Result snapshot(int score) {
    return Result{0};
}`,
  request:'让 snapshot 返回包含 score 的独立 Result。不能依赖静态全局共享对象。测试连续调用两次，再读取第一份快照。返回引用类型时测试会拒绝该接口。',
  inputs:{first:[0,500],second:[0,500]},examples:[[7,9],[0,42],[4,4],[20,2],[81,0]],
  ref:first=>first,
  probe:'    if constexpr (!std::is_same_v<decltype(snapshot(first)), Result>) return -1;\n    auto keep = snapshot(first);\n    auto later = snapshot(second);\n    (void)later;\n    return keep.score;',
  observe:'按值返回才符合当前接口。−1 表示返回类型不符合约定。不会故意解引用已销毁对象。',
  tips:['先区分第一份结果和第二份结果。','看 Result 的成员名，它需要得到哪个输入？','用单个整数直接构造结果对象并按值返回，保留题目的返回类型。'],
  reason:'检查是否把本次输入放进了结果。返回 local 的引用会使调用者得到没有有效目标的引用。',
  interview:'怎样判断一个返回的引用会不会悬空？按值返回是否必然发生一次昂贵的深拷贝？',
  transfer:'把返回值改成指向内部数组的指针，解释为什么即使只读仍会出问题。'
},
{
  id:'cpp_class',title:'构造函数与只读成员',prev:'cpp_life',link:'int8',mins:13,
  scene:'一个量化器创建时接收缩放系数，之后反复计算。怎么让任何拿到它的模块都不需要先猜“初始化过没有”？',
  goal:'在构造时建立对象约束，并用 const 成员函数读取',
  why:'成员先构造，随后才进入构造函数体。初始化列表能在创建成员时提供值，尤其适合 const 成员和引用。成员函数尾部的 const 表示不能通过 this 改动普通非 mutable 成员，所以只读对象也能调用它。',
  choice:'当几项数据必须同时存在且始终满足某个关系，用对象把约束和操作放到一起。单次纯计算只需简单函数，不必为每个数字都建类。',
  limit:'真正的初始化顺序由成员声明顺序决定。把依赖项写在初始化列表前面，并不会改变声明顺序。const 也不是线程安全的保证。',
  terms:[['explicit Gain(int g)','构造函数没有返回类型。explicit 防止把任意 int 悄悄当成 Gain。'],[': gain(g)','冒号后面直接初始化成员。括号左边的 gain 是成员名，里面的 g 是参数。'],['int apply(int x) const','末尾 const 修饰这次对对象的访问方式。它与参数是否为 const 是两件事。']],
  headers:'struct Gain {\n    const int k;\n    explicit Gain(int n) : k(n) {}\n    int run(int x) const { return k * x; }\n};',
  columns:['输入 n','成员 k','计算结果'],
  steps:[
    ['int n = 3;','外部输入先取 3。','3','—','—'],
    ['const Gain model{n};','构造时把 3 存进成员。','3','3','—'],
    ['n = 5;','原变量变化，成员仍保留先前的值。','5','3','—'],
    ['int y = model.run(4);','只读对象调用 const 成员函数。','5','3','12'],
    ['return y;','结果取决于对象创建时保存的 k。','5','3','12']
  ],output:12,
  quiz:['成员是 const int limit，构造参数在运行时才知道。什么时候设置它？','在构造函数初始化列表中','成员创建时就得到目标值。','先在构造函数体里做 limit = value','在进入函数体之前成员就需要完成初始化，而且 const 成员不能再次赋值。'],
  code:`struct Offset {
    const int bias;

    // TODO 初始化成员，并使只读对象能使用 apply
    explicit Offset(int b) : bias(0) {}
    int apply(int x) const { return x + bias; }
};`,
  blank:`struct Offset {
    const int bias;
    explicit Offset(int b) : bias(0) {}
    int apply(int x) const { return 0; }
};`,
  request:'校准器 Offset 在构造时保存偏移量 b。让只读对象使用它计算 x + bias。不能把常量写死在 apply 内。',
  inputs:{b:[-50,50],x:[-50,50]},examples:[[3,5],[-2,6],[0,9],[-5,-9],[4,0]],
  ref:(b,x)=>x+b,probe:'    const Offset calibration{b};\n    return calibration.apply(x);',
  observe:'先用 b 构造 const 对象，再调用成员函数。',
  tips:['观察改变 b 时输出是否跟着改变。','检查构造函数冒号后括号里的值。','保持 apply 尾部的 const，把参数 b 用于初始化 bias。'],
  reason:'如果每次得到的都是 x，检查 bias 是何时、用什么值构造的。',
  interview:'为什么 const 成员通常要写在初始化列表中？成员函数尾部的 const 又约束了什么？',
  transfer:'把校准器扩充为乘数与偏移量两个成员，说明声明顺序是否会影响初始化。'
},{
  id:'cpp_raii',title:'提前返回也要释放',prev:'cpp_class',link:'bank',mins:15,
  scene:'边缘端只有两个缓冲槽。解码成功会归还一个，坏帧却提前 return。跑一会儿以后，进程还活着，但再也借不到空位。',
  goal:'用 RAII 让归还动作跟随对象生命周期',
  why:'把一次占用和一次归还放进同一个对象。构造时取得资源，析构时归还。每个正常离开作用域的路径都会销毁已构造的自动对象，包括中途 return。只要守卫活着，就代表这次租借尚未结束。',
  choice:'同一个资源有多条退出路径时，把释放动作集中起来更容易审查。已有合适的标准库对象时优先使用它，例如动态数组交给 vector。',
  limit:'不要让同一份独占资源被随意复制，否则两个析构函数可能各归还一次。进程被强行终止时不能依赖常规析构。实际 GPU 异步任务还必须等最后一次使用结束才能回收。',
  terms:[['int& used','保存计数器的别名。计数器要比守卫活得久。'],['~Lease()','析构函数。作用域正常退出时自动执行，不用手动调用。'],['= delete','明确禁止某种操作。这里禁止复制，避免两次释放同一份资源。']],
  headers:'struct Guard {\n    int& n;\n    explicit Guard(int& v) : n(v) { ++n; }\n    ~Guard() { --n; }\n    Guard(const Guard&) = delete;\n};',
  columns:['当前对象','占用数','到达位置'],
  steps:[
    ['int used = 0;','还没有租用缓冲槽。','—','0','外层'],
    ['{ Guard a{used};','a 构造，占用一个槽。','a','1','内层'],
    ['  { Guard b{used};','嵌套作用域构造 b。','a 和 b','2','更深一层'],
    ['  }','先销毁 b，归还一份。','a','1','内层'],
    ['}','再销毁 a。','无','0','外层'],
    ['return used;','观察外部计数器，资源已全部归还。','无','0','结束']
  ],output:0,
  code:`struct Lease {
    int& freeSlots;

    explicit Lease(int& n) : freeSlots(n) { --freeSlots; }
    Lease(const Lease&) = delete;
    Lease& operator=(const Lease&) = delete;
    ~Lease() {
        // TODO 归还这一次借走的槽
    }
};

void decode(int& n, bool bad) {
    Lease slot{n};
    if (bad) return;
    // 其他路径也要归还
}`,
  request:'构造 Lease 会把可用槽数量减 1。只完善析构函数，使正常结束和坏帧提前返回都恢复原来的可用数量。测试也会检查持有期间确实少了一个槽。',
  inputs:{slots:[1,16],bad:[0,1]},examples:[[2,1],[2,0],[1,1],[4,0],[12,1]],
  ref:n=>n,
  probe:'    int n = slots;\n    { Lease test{n}; if (n != slots - 1) return -1; }\n    if (n != slots) return -2;\n    decode(n, bad != 0);\n    return n;',
  observe:'−1 表示没有正确借出，−2 表示退出测试作用域后未恢复。最后再分别检查解码路径。',
  quiz:['函数有三条正常返回路径，哪种方式更不容易漏归还？','在成功借出后立刻创建一个负责归还的守卫','当守卫随作用域退出时，早返回也会触发析构。','只在函数最后一行归还','中途 return 会绕开最后一行。添加新分支时也容易漏掉。'],
  tips:['先明确 freeSlots 存的是剩余量还是已使用量。','一次借出对应一次反向操作，别在每个 return 前重复写。','构造时用了 --，在析构时对同一个被引用的计数器执行反向更新。'],
  reason:'遇到 −2 时，沿着构造、作用域结束、析构三个时点检查 freeSlots 的变化。',
  interview:'为什么提前 return 仍会释放作用域内的资源？异步任务没有完成时，析构能否直接复用它的缓冲区？',
  transfer:'如果任务比 decode 函数活得更久，谁应该持有这个守卫？'
}
]
