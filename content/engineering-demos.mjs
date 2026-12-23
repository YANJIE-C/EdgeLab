// Reviewed C++17 examples. ID-only requests run these fixed programs under the
// existing local Clang/WASI limits, without opening or grading a practice file.
const example=(title,question,options,expected,explain,source)=>({
  title,question,options,expected,explain,code:'#include <cstdio>\n'+source.trim()+'\n'
})
export const engineeringDemos={
  cpp_ref:example('两次写入，谁变了？','最终打印原值和副本，分别是多少？',['12 15','15 15','18 15'],'15 15',
    '第一次增加的是副本，第二次增加的是原对象。它们最后数值相等，仍然是两个独立的整数。',String.raw`
int main() {
    int elapsed = 12;
    int copy = elapsed;
    int& same = elapsed;
    copy += 3;
    same += 3;
    std::printf("%d %d\n", elapsed, copy);
}
`),
  cpp_ptr:example('可选输出与真实的零','关闭采样，再记录一次零耗时。两次打印什么？',['0 0','-1 0','-1 -1'],'-1 0',
    '空指针让第一次写入跳过。第二次指向仍存活的 sample，零是本次真正写入的值。',String.raw`
void record(int ms, int* dst) {
    if (dst) *dst = ms;
}
int main() {
    int sample = -1;
    record(8, nullptr);
    int before = sample;
    record(0, &sample);
    std::printf("%d %d\n", before, sample);
}
`),
  cpp_raii:example('提前返回与两层清理','先打印析构对象名，再打印返回值和剩余占用数。输出哪一行？',['ab 2 0','ba 0 0','ba 2 0'],'ba 2 0',
    '返回表达式先读到 2。退出时先析构 b，再析构 a。调用者拿到 2，外部 used 已恢复成 0。',String.raw`
struct Slot {
    char name;
    int& used;
    Slot(char c, int& n) : name(c), used(n) { ++used; }
    Slot(const Slot&) = delete;
    Slot& operator=(const Slot&) = delete;
    ~Slot() { --used; std::putchar(name); }
};
int decode(int& used) {
    Slot a{'a', used};
    {
        Slot b{'b', used};
        return used;
    }
}
int main() {
    int used = 0;
    int value = decode(used);
    std::printf(" %d %d\n", value, used);
}
`),
  cpp_vector:example('前缀与新增位','先预留容量，再扩到 3 项，最后用另一个填充值做等长 resize。输出什么？',['1 7 -1 -1','4 7 -1 -1','1 9 9 9'],'1 7 -1 -1',
    'reserve 后只有一个元素。第一次 resize 只补两个 −1，第二次长度相同，没有新元素要构造。',String.raw`
#include <vector>
int main() {
    std::vector<int> v{7};
    v.reserve(4);
    int oldSize = static_cast<int>(v.size());
    v.resize(3, -1);
    v.resize(3, 9);
    std::printf("%d %d %d %d\n",
        oldSize, v[0], v[1], v[2]);
}
`),
  cpp_move:example('哪个构造函数真的运行了？','用 C 表示复制，M 表示移动。三个构造依次输出什么？',['MMM','CMC','CCM'],'CMC',
    '具名 f 在这里是左值。第二次显式转换后选中移动构造。第三次保留 const，普通 Frame&& 不能接收，本例有可用的拷贝构造。',String.raw`
#include <utility>
struct Frame {
    Frame() = default;
    Frame(const Frame&) { std::putchar('C'); }
    Frame(Frame&&) { std::putchar('M'); }
};
void inspect(Frame&& f) {
    Frame first(f);
    Frame second(std::move(f));
    const Frame frozen;
    Frame third(std::move(frozen));
}
int main() {
    inspect(Frame{});
    std::putchar('\n');
}
`),
  cpp_weak:example('最后一个拥有者','先让主句柄放手，再让临时强引用离开作用域。两次读取的结果是什么？',['8 8','8 -1','-1 -1'],'8 -1',
    '第一次读取时 p 仍然拥有对象。离开内层后最后一个强引用消失，再 lock 得空句柄，返回约定的回退值。',String.raw`
#include <memory>
int main() {
    auto a = std::make_shared<int>(8);
    std::weak_ptr<int> w = a;
    if (auto p = w.lock()) {
        a.reset();
        std::printf("%d ", *p);
    }
    auto q = w.lock();
    std::printf("%d\n", q ? *q : -1);
}
`),
  thread_index:example('手算两种块大小','第 1 块的 3 号线程，在块宽 8 和 4 时分别对应什么下标？',['3 3','11 7','11 11'],'11 7',
    '这是一维映射的 CPU 算术检查。块宽改变会移动块起点，块内编号仍为 3。实机验证另用 CUDA 核记录返回值。',String.raw`
int indexOf(int block, int width, int lane) {
    return block * width + lane;
}
int main() {
    std::printf("%d %d\n",
        indexOf(1, 8, 3), indexOf(1, 4, 3));
}
`)
}
