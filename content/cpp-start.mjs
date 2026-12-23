// "读一段代码" check-in. A full compiler regression checks each displayed answer.
export const startCards=[
  {id:'cpp_values',title:'整数和小数',code:'int total = 7, count = 2;\ndouble average = total / count;\nreturn average;',options:[3.5,3,4],value:3,
    text:'除法的两个操作数都是 int，先得到整数 3，之后赋给 double 才变成 3.0。想保留半毫秒，除之前就要转换。'},
  {id:'cpp_ref',title:'谁会被修改',code:'int a = 6;\nint& b = a;\nauto c = b;\nb += 2;\nc += 5;\nreturn a;',options:[8,6,13],value:8,
    text:'b 是 a 的别名，所以 b += 2 改到了 a。auto c 得到的是整数副本，给 c 加 5 不会改到 a。'},
  {id:'cpp_ptr',title:'指针与只读',code:'int a[] = {4, 9};\nconst int* p = a;\n++p;\nreturn *p;',options:[4,5,9],value:9,
    text:'星号左侧的 const 限制通过 p 写整数。指针本身能前进一项，最后解引用得到第二项 9。'},
  {id:'cpp_raii',title:'对象何时离开',code:'int n = 4;\nstruct Ticket {\n    int& count;\n    ~Ticket(){ ++count; }\n};\n{\n    Ticket t{n};\n    --n;\n}\nreturn n;',options:[3,4,5],value:4,
    text:'大括号内 n 减到 3。走到内层右括号，局部对象 t 析构。count 绑定 n，析构时又加回 1。'},
  {id:'cpp_vector',title:'已经创建几个元素',headers:'#include <vector>',code:'std::vector<int> v{8, 9};\nv.reserve(5);\nv.push_back(4);\nreturn v.size();',options:[3,5,6],value:3,
    text:'一开始两个整数，预留容量不改变元素个数。只实际追加了一项，所以最后有三个。'},
  {id:'cpp_lambda',title:'闭包里的旧值',code:'int budget = 8;\nauto good = [budget](int t) {\n    return t <= budget;\n};\nbudget = 12;\nreturn good(10) ? 1 : 0;',options:[1,0],value:0,
    text:'按值捕获在闭包创建时保存 8。之后外部预算改成 12，这次比较仍然是 10 ≤ 8，结果为假。'},
  {id:'cpp_move',title:'右值引用与移动',headers:'#include <memory>\n#include <utility>',code:'auto a = std::make_unique<int>(9);\nauto&& b = std::move(a);\nreturn a ? *a : 0;',options:[0,9],value:9,
    text:'这条语句只绑定了引用 b。没有构造新的智能指针来接管对象，a 仍然持有原来的整数。'},
  {id:'cpp_weak',title:'共享所有权',headers:'#include <memory>',code:'auto a = std::make_shared<int>(5);\nstd::weak_ptr<int> w = a;\nauto b = w.lock();\na.reset();\nreturn b ? *b : 0;',options:[5,0],value:5,
    text:'lock 成功后 b 持有共享所有权。即使 a 已放手，b 仍能维持对象的寿命。'},
  {id:'cpp_template',title:'同一段代码，两种类型',code:'auto half = [](auto x){\n    return x / 2;\n};\nreturn half(3) + half(3.0);',options:[2,3,2.5],value:2.5,
    text:'这是泛型 Lambda。第一次推导为 int，3 / 2 得到 1。第二次推导为 double，3.0 / 2 得到 1.5。相加得 2.5。'}
]
// Version the option order independently of the rest of the lesson catalogue.
export const placementVersion=1
export function validAnswers(answers){
  return Array.isArray(answers)&&answers.length<=startCards.length&&
    Array.from(answers).every((v,i)=>v===null||startCards[i].options.includes(v))
}
