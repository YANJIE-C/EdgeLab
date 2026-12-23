export default [
{
  id:'cpp_unique',title:'unique_ptr 与交接',prev:'cpp_raii',link:'bank',mins:15,
  scene:'采集线程把一帧特征交给处理队列。交接完成后，哪一方负责释放这块内存？如何让编译器拒绝“两份所有权”？',
  goal:'让接收者取得同一个对象的独占所有权，交出方变为空',
  why:'unique_ptr 是拥有资源的对象。其析构函数会在仍持有对象时调用删除器，复制构造被禁用。把它移动构造给新拥有者，会连同释放责任一起交接，原 unique_ptr 移动后为空。',
  choice:'每一帧始终能指出唯一负责人时，把所有权写进参数或返回类型，省去手动追踪 delete 的路径。只需要读一眼的函数可以借用 const Frame&，不接管资源。',
  limit:'get() 只给出可借用的地址，不能再据此创建另一个独立拥有者。两个模块都需要独立延长同一帧寿命时再考虑共享所有权。GPU 资源需要匹配的删除器以及异步完成约束。',
  terms:[['std::make_unique<int>(7)','创建一个值为 7 的整数对象，得到独占它的智能指针。'],['std::unique_ptr<int>& src','这里借用的是智能指针本身，可以改变它是否持有对象。'],['std::move(src)','把表达式转换为允许选择移动操作的形式。实际交接发生在接收者的移动构造或赋值中。'],['src.get() 与 *src','前者取裸地址，后者访问对象。空指针不能解引用。']],
  headers:'#include <memory>\n#include <utility>',columns:['采集端 a','队列 b','同一份数据'],
  steps:[
    ['auto a = std::make_unique<int>(7);','一个对象，一个所有者。','拥有','—','7'],
    ['int* view = a.get();','增加一个观察地址，释放责任仍在 a。','拥有','—','7'],
    ['auto b = std::move(a);','调用移动构造。这里的 unique_ptr 明确保证源变空。','空','拥有','7'],
    ['*b += 2;','对象地址没变，通过 b 写入 9。','空','拥有','9'],
    ['return *view;','此时 b 尚未析构，借用地址仍可读。函数结束后不能再用它。','空','拥有','9']
  ],output:9,
  quiz:['同步计算均值，调用结束后采集端还要保留该帧，且帧一定存在。参数怎么设计？','用 const Frame& 只读借用','函数无需接管资源。借用的有效期在调用者保证的范围内。','按值接收 unique_ptr<Frame> 并要求采集端交出它','这会迫使调用者转交所有权。调用结束后采集端不再持有该帧。'],
  code:`#include <memory>
#include <utility>

using Packet = std::unique_ptr<int>;

Packet enqueue(Packet& src) {
    // TODO 把原对象的所有权交给返回值
    return nullptr;
}`,
  request:'输入可能为空。请将 src 持有的同一对象交给返回值，交接后 src 为空。不要新建内容相同的副本，也不要手动 delete。',
  inputs:{present:[0,1],x:[0,80]},examples:[[1,7],[0,4],[1,0],[1,71],[0,0],[1,23]],
  ref:(p,x)=>p?x:-1,
  probe:`    Packet src;
    if (present) src = std::make_unique<int>(x);
    auto before = src.get();
    Packet dst = enqueue(src);
    if (src) return -2;
    if (!dst) return present ? -3 : -1;
    if (dst.get() != before) return -4;
    return *dst;`,
  observe:'先看源是否变空，再看去向和地址。原本就空返回 −1，未交出返回 −2，丢了对象返回 −3，换了地址返回 −4。成功时读原值。',
  tips:['src 已经是一个有名字的独占指针。它能复制吗？','要交给返回对象的是整个智能指针，仅返回 get() 无法表达释放责任。','看第 3 行如何构造接收者。返回表达式也能触发这种构造。'],
  reason:'−2 表示 src 仍持有对象，−3 表示没有接收者，−4 表示换成了另一个对象。检查所有权在哪一步移动。',
  interview:'为什么可以把 unique_ptr 移动给队列，却不应该把 get() 交给第二个 unique_ptr？',
  transfer:'给采集、同步查看、异步接管各写一个接口签名。用箭头标出谁负责销毁，谁仅在调用期间查看。'
},
{
  id:'cpp_move',title:'std::move 触发了什么',prev:'cpp_unique',link:'fusion',mins:17,
  scene:'把一帧对象放进队列，明明写了 &&，计数器却显示触发了复制。到底哪一个表达式决定选中哪个构造函数？',
  goal:'区分右值引用变量、表达式值类别与真正执行的移动构造',
  why:'有名字的变量在普通表达式里按左值使用，即使它声明成 Frame&&。std::move 本身只做类型转换。接收方根据表达式选择重载，有匹配的移动构造函数时，资源转移才可能发生。移动具体做什么由类型实现决定。',
  choice:'你已经获得消费这帧的许可，调用后不再依赖旧内容，显式表示可以移动，能让拥有动态缓冲的类型有机会接管资源。',
  limit:'const 对象经 std::move 后仍带 const，常见的 T(T&&) 无法接收，可能仍会复制。移动内联数组也可能逐项搬运。普通局部变量按值返回常可直接 return name，额外 std::move 可能妨碍返回值优化。',
  terms:[['Frame&& f','本例是具体类型的右值引用形参，调用者可以交给它一个可被消费的对象。'],['Frame next(f)','这里表达式 f 是左值。匹配到复制构造。'],['Frame next(std::move(f))','转换后可选择接受 Frame&& 的移动构造。'],['移动后的状态','很多标准库对象仍有效，具体值未指定。不要假定所有容器移动后都空。unique_ptr 另有明确保证。']],
  headers:'#include <utility>',columns:['源 a','副本 b','接收者 c'],
  steps:[
    ['struct Box { int n; Box(int v):n(v){} Box(const Box&)=default; Box(Box&& o):n(o.n){o.n=-1;} };','示例类型自己规定，移动构造完成后源记成 −1。','—','—','—'],
    ['Box a(8);','构造一个记录。','8','—','—'],
    ['Box&& link = std::move(a);','只绑定了引用，还没有创建新 Box，也没有调用移动构造。','8','—','—'],
    ['Box b(link);','有名字的 link 在这里是左值，选择复制。','8','8','—'],
    ['Box c(std::move(link));','移动构造被调用，本例的构造函数主动改写源。','−1','8','8'],
    ['return b.n + c.n;','两个新对象都保留了原来的数据。','−1','8','8']
  ],output:16,
  quiz:['代码只执行 auto&& ref = std::move(frame)，还没有传给构造函数或赋值运算符。此时发生了什么？','只绑定了一个引用','这里没有创建第二个 Frame，也没有调用移动构造函数。','数据已经全部转移，frame 一定为空','表达式转换不会主动搬走任何数据。是否为空还取决于后续操作和类型约定。'],
  code:`#include <utility>

struct Counts { int copies = 0, moves = 0; };
struct Frame {
    int value;
    Counts& stats;
    Frame(int v, Counts& s) : value(v), stats(s) {}
    Frame(const Frame& f) : value(f.value), stats(f.stats) {
        ++stats.copies;
    }
    Frame(Frame&& f) : value(f.value), stats(f.stats) {
        ++stats.moves;
    }
};

int consume(Frame&& f) {
    // TODO 只改下一行，让接收者调用移动构造
    Frame next(f);
    return next.value;
}`,
  request:'保留 Frame 和计数器的实现，只改 consume 里面构造 next 的那行。要求 0 次复制、恰好 1 次移动，并读出原始 value。',
  inputs:{value:[0,100]},examples:[[17],[0],[1],[42],[100]],
  ref:x=>x,
  probe:`    Counts stats;
    Frame src(value, stats);
    int got = consume(std::move(src));
    if (stats.copies != 0) return -1;
    if (stats.moves != 1) return -2;
    return got;`,
  observe:'构造时会累加计数。出现复制返回 −1，移动次数不等于 1 返回 −2，满足条件时才比较读出的值。',
  tips:['先看用 f 初始化 next 时，编译器会挑中哪一个构造函数。','传给 consume 时使用过 std::move。进函数后，f 又有了名字。','把演示第 5 行的实参写法迁移到 next 的构造里。'],
  reason:'−1 表示选中了复制重载，−2 表示没有恰好创建一次移动得到的对象。不要只返回 f.value 绕过构造。',
  interview:'std::move 会立刻清空源对象吗？为什么 std::move(constFrame) 仍可能选择复制？',
  transfer:'在一个拥有大 vector 的类型里记录复制和移动次数，再单独测端到端延迟。次数变少是否一定能测到加速？'
},{
  id:'cpp_shared',title:'shared_ptr 的共享对象',prev:'cpp_unique',link:'reuse',mins:14,
  scene:'同一份特征要给两个独立的异步读者。生产端可能先结束，读者的先后顺序不固定。要怎样保证最后一个读者结束之前数据还在？',
  goal:'让两个句柄共享同一份对象与释放责任',
  why:'共享所有者持有指向对象的句柄，控制块记录共享所有权。复制 shared_ptr 会增加拥有者，复制它指向的对象则会得到另一份数据。最后一个共享所有者离开时销毁受管对象。若还有弱引用，控制块可能继续存在。',
  choice:'两个任务独立结束，任何一个都可能最后用完数据。复制共享句柄，可以让每个任务在需要的时间内保留同一个对象。对只读帧可以进一步使用 shared_ptr<const Frame>。',
  limit:'引用计数有代价，也不会自动保护对象内部的数据。多线程写入仍需同步。只在一次同步调用内读取时用 const T& 更直接。彼此强持有会形成无法自动释放的环。',
  terms:[['std::make_shared<int>(4)','在共享所有权下构造一个初值为 4 的整数。'],['auto b = a','这里 a 是 shared_ptr，b 获得共享所有权，两个句柄能访问同一对象。'],['a.reset()','让 a 放弃所有权。如果还有其他共享所有者，对象仍活着。'],['std::make_shared<int>(*a)','复制整数，得到另一个对象和另一套控制块。']],
  headers:'#include <memory>',columns:['生产端 a','读者 b','整数对象'],
  steps:[
    ['auto a = std::make_shared<int>(4);','生产端独自拥有。','持有','—','4'],
    ['auto b = a;','b 共享同一对象。','持有','持有','4'],
    ['*a += 6;','通过 a 写入，b 也能观察到。这里只模拟单线程顺序访问。','持有','持有','10'],
    ['a.reset();','生产端结束，仍有 b。','已放手','持有','10'],
    ['return *b;','读者可以安全读取。离开函数后 b 也释放。','已放手','持有','10']
  ],output:10,
  quiz:['同一线程里立刻读取一帧，调用者在读取结束前一直持有对象。需要把 shared_ptr 按值传入吗？','只借用 const Frame& 就足够','这段代码没有独立延长寿命的需求。借用能把使用范围说清楚。','每次读一个字段都复制 shared_ptr','复制会参与共享所有权管理。这里无需为一次同步读取额外保留对象。'],
  code:`#include <memory>

using View = std::shared_ptr<int>;

View subscribe(const View& source) {
    // TODO 让读者保留同一个对象
    return std::make_shared<int>(*source);
}`,
  request:'输入 source 保证有值。让调用者拿到一个独立的共享句柄，指向同一个对象，并在生产端 reset 后仍能读到最新数据。',
  inputs:{x:[0,100],delta:[0,30]},examples:[[7,5],[8,0],[0,9],[14,2],[29,8]],
  ref:(x,d)=>x+d,
  probe:`    auto source = std::make_shared<int>(x);
    std::weak_ptr<int> observer = source;
    auto reader = subscribe(source);
    if (!reader || source.get() != reader.get()) return -1;
    if (reader.owner_before(source) || source.owner_before(reader))
        return -2;
    *source += delta;
    source.reset();
    if (observer.expired()) return -3;
    return *reader;`,
  observe:'检查对象地址和共享所有权，再修改原值并让生产端放手。−1 代表没有共享同一地址，−2 代表不属于同一所有权组，−3 表示对象过早销毁。',
  tips:['复制 *source 和复制 source，分别复制了什么？','新建一个 int 无法让原来的修改同步过去。','看演示第 2 行。返回类型已经是共享句柄，返回它时可以正常复制句柄。'],
  reason:'如果显示 −1，检查有没有新建第二个整数。不要用 source.get() 重新构造拥有者，这可能让两个控制块分别释放同一地址。',
  interview:'为何共享控制块的计数安全不代表共享 Frame 的数据可以随意并发写？',
  transfer:'设计一个只读推理分支和一个日志分支，各自独立结束。给出谁持有共享句柄，哪些内部函数仍只接收引用。'
},
{
  id:'cpp_weak',title:'weak_ptr 与过期回调',prev:'cpp_shared',link:'reuse',mins:14,
  scene:'预览窗口关掉后，后台偶尔还会送来一帧。希望窗口存在时更新它，关闭后则自动跳过，同时不能让回调一直拖住窗口。',
  goal:'临时取得共享所有权，在对象已经过期时安全跳过',
  why:'weak_ptr 观察一组共享所有权，自身不延长对象寿命。lock() 尝试一次性取得临时 shared_ptr。成功时局部句柄在使用期间维持对象存活，失败时得到空句柄。把相互拥有中的一方向改成观察也可以打破引用环。',
  choice:'回调只在目标还存在时才有价值。保存弱句柄并在使用点 lock，既允许目标按期销毁，又能在单次处理期间保护对象的寿命。',
  limit:'若投递成功就必须处理完，需要明确的持有者或任务协议。单独查询 expired() 再稍后访问，中间目标可能已经销毁。lock 保护的是寿命，不能替代对共享数据的同步。',
  terms:[['std::weak_ptr<int> w = a','记录如何找到同一份共享所有权，不增加强拥有者。'],['auto p = w.lock()','取得临时共享指针，目标不存在时得到空指针。'],['if (auto p = w.lock())','先初始化 p 再检查是否有值。p 在分支中保持存活，离开后释放。'],['a.reset()','这个拥有者放手。若它是最后一个拥有者，对象就会销毁。']],
  headers:'#include <memory>',columns:['主句柄','临时句柄','再次 lock'],
  steps:[
    ['auto a = std::make_shared<int>(8);','主句柄持有对象。','有','—','—'],
    ['std::weak_ptr<int> w = a;','w 不承担长期持有。','有','—','可成功'],
    ['auto p = w.lock();','本次处理先取得临时所有权。','有','有','可成功'],
    ['a.reset();','主句柄放手，临时句柄仍在保护对象。','无','有','可成功'],
    ['p.reset();','最后一个强拥有者离开，对象销毁。','无','无','将失败'],
    ['return w.lock() ? 1 : 0;','弱句柄仍可用于尝试，失败时得到空指针。','无','无','空']
  ],output:0,
  quiz:['窗口持有一个回调，回调又长期持有窗口的 shared_ptr。外部关闭后仍无法释放。怎么改？','回调只保存弱句柄，需要时再 lock','切断强拥有的环，回调不再阻止最后一个外部拥有者销毁窗口。','给回调再增加一份窗口的 shared_ptr','增加的拥有者会延长窗口寿命，原来的循环持有依旧存在。'],
  code:`#include <memory>

int display(std::weak_ptr<int> target, int fallback) {
    // TODO 只在目标存活时读它，否则返回 fallback
    return fallback;
}`,
  request:'完成 display。用一个局部句柄保护读取期间的寿命。目标存在就返回其值，目标过期就返回 fallback。不要解引用空指针。',
  inputs:{live:[0,1],x:[0,40],fallback:[-10,-1]},examples:[[1,8,-1],[0,8,-1],[1,0,-3],[0,0,-2],[1,17,-4]],
  ref:(live,x,f)=>live?x:f,
  probe:`    auto owner = std::make_shared<int>(x);
    std::weak_ptr<int> w = owner;
    if (!live) owner.reset();
    return display(w, fallback);`,
  observe:'当 live 为 0，测试会先销毁最后一个拥有者再触发回调。两种路径都必须能返回，数据为 0 时也可能仍有对象。',
  tips:['weak_ptr 本身不能像普通指针一样直接解引用。','哪一个成员函数能把“还活着吗”和“本次先拿住它”并成一步？','看语法里的 if 初始化写法。成功时读临时句柄里的整数，失败时保留原来的回退。'],
  reason:'如果总是读到 fallback，检查是否真的取得了一个共享句柄。只有取得并确认非空后才能读 *p。',
  interview:'为什么先检查 expired() 再调用 lock() 仍然需要检查返回值？如何利用 weak_ptr 打破引用环？',
  transfer:'想象关闭预览之后有两件事要做，停止刷新窗口、保全已经提交的结果。哪一件该用弱引用，哪一件需要明确持有者？'
}
]
