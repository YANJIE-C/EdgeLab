// Every program here is a finite, local example. UI choices are indices into these lists.
const qualifiers=['int*','const int*','int* const','const int* const']
const pointer={
  title:'const 究竟限制了谁',
  prompt:'先猜能否编译。一次只换一个因素，比较指针本身和它指向的对象。',
  controls:[['声明',...qualifiers],['操作','*p = 9;','++p;']],
  build:([type,op])=>{
    const blocked=op?type>=2:type%2===1
    const meaning=op?'++p 改变指针自身，使它指向下一个元素。':'*p = 9 改变 p 指向的那个整数。'
    const verdict=blocked?(op?'星号右边的 const 固定了指针。':'星号左边的 const 禁止经 p 写整数。'):(op?'指针本身可移动，现在读的是第二个数 7。':'这里可以通过 p 写入，首元素变成 9。')
    return ['int a[] = {4, 7};\n'+qualifiers[type]+' p = a;\n'+(op?'++p;':'*p = 9;')+'\nreturn *p;',blocked?null:op?7:9,meaning+verdict]
  }
}
const share={
  title:'窗口关掉后数据还在吗',
  prompt:'改变回调保存的句柄。0 表示没有取到对象，12 表示仍能读到。',
  controls:[['持有方式','shared_ptr','weak_ptr'],['主窗口','保持','关闭']],
  build:([weak,closed])=>['auto window = std::make_shared<int>(12);\n'+
      (weak?'std::weak_ptr<int> watch = window;':'auto watch = window;')+
      (closed?'\nwindow.reset();':'')+'\nauto p = '+(weak?'watch.lock()':'watch')+';\nreturn p ? *p : 0;',
      weak&&closed?0:12,weak?(closed?'没有强拥有者了，弱句柄 lock 得到空指针。':'主窗口还持有数据，本次 lock 可以取得临时的共享句柄。'):'回调多持有了一份共享句柄。即便主窗口关闭，这个句柄也会继续保留数据。','#include <memory>']
}
export const labs={
  cpp_ref:{
    title:'同一笔耗时，改的是谁',
    prompt:'把函数的形参换一种传法。试着预测函数外面的 total 会留下多少。',
    controls:[['形参','int x','int& x','const int& x'],['增加','3 ms','7 ms']],
    build:([t,n])=>['int total = 12;\nauto add = []('+['int x','int& x','const int& x'][t]+') { x += '+(n?7:3)+'; };\nadd(total);\nreturn total;',
      t===2?null:t===1?12+(n?7:3):12,
      ['形参是副本，计算发生在 x 自己身上。调用者的 total 保持 12。','形参绑定调用者的整数。+= 改动同一个对象，函数返回后仍然生效。','这是只读引用。能借用这个整数，但不能通过 x 对它做 +=。'][t]]
  },
  cpp_ptr:pointer,cpp_cursor:pointer,
  cpp_const:{
    title:'写入限制和复制是两件事',
    prompt:'尝试改写形参。为什么形参带了 const 可能仍然复制？',
    controls:[['接收方式','int x','const int x','int& x','const int& x'],['函数体','读取','x = 9;']],
    build:([t,w])=>['int original = 5;\nauto visit = []('+['int x','const int x','int& x','const int& x'][t]+') { '+(w?'x = 9; ':'')+'return x; };\nvisit(original);\nreturn original;',
      w&&t%2?null:w&&t===2?9:5,(t<2?'这里接收一个单独的整数。':'这里借用原整数。')+(t%2?'const 限制了通过形参写入。':'形参允许写。')+'外面读取的是 original。']
  },
  cpp_vector:{
    title:'预留空间能访问第 0 项吗',
    prompt:'只看 size 和有效元素，避开对不存在对象的读取。',
    controls:[['准备方式','reserve(4)','resize(4)'],['后续操作','不追加','push_back(8)']],
    build:([r,a])=>['std::vector<int> v;\nv.'+(r?'resize':'reserve')+'(4);\n'+(a?'v.push_back(8);\n':'')+'return v.size();',
      4*r+a,(r?'resize 创建四个整数，初始值都是 0。':'reserve 后还没有任何元素。')+(a?'追加一个元素，size 增加 1。':'')+(r||a?'现在下标 0 存在。':'此时访问下标 0 越界。'),'#include <vector>']
  },
  cpp_range:{
    title:'容器是引用，元素也是吗',
    prompt:'调整循环变量，比较循环结束后原容器的第一项。',
    controls:[['循环变量','auto x','auto& x','const auto& x']],
    build:([t])=>['std::vector<int> v{3, 8};\nfor ('+['auto x','auto& x','const auto& x'][t]+' : v) x += 2;\nreturn v[0];',[3,5,null][t],
      ['拷贝出的整数在每轮结束时销毁，原来的 3 留下了。','x 绑定到当前元素，通过它把第一项改成了 5。','只读引用可以用来统计，但这里试图修改元素，编译器会拒绝。'][t],'#include <vector>']
  },
  cpp_lambda:{
    title:'接单后把预算从 10 改成 20',
    prompt:'两种闭包都在 limit 仍然活着时使用。1 表示超时，0 表示未超时。',
    controls:[['捕获','[limit]','[&limit]'],['耗时','10 ms','15 ms','21 ms']],
    build:([ref,k])=>{
      const n=[10,15,21][k],limit=ref?20:10
      return ['int limit = 10;\nauto over = ['+(ref?'&':'')+'limit](int ms) {\n    return ms > limit;\n};\nlimit = 20;\nreturn over('+n+');',
        Number(n>limit),(ref?'这里仍然读原变量，现在是 20。':'闭包保留创建时的整数 10。')+'这次比较 '+n+' > '+limit+'，结果为'+(n>limit?'真。':'假。')]
    }
  },
  cpp_move:{
    title:'写了 move，一定会移动吗',
    prompt:'让两种构造函数分别留下标签。1 表示复制，2 表示移动。',
    controls:[['源对象','Box','const Box'],['表达式','src','std::move(src)']],
    build:([ro,m])=>['struct Box {\n    int tag = 0;\n    Box() = default;\n    Box(const Box&) : tag(1) {}\n    Box(Box&&) : tag(2) {}\n};\n'+(ro?'const ':'')+'Box src;\nBox dst('+(m?'std::move(src)':'src')+');\nreturn dst.tag;',
      m&&!ro?2:1,!m?'有名字的 src 是左值，匹配复制构造。':ro?'move 后仍带 const，绑定不到 Box&&。这里可以绑定到 const Box&，所以执行复制。':'可写对象转换为右值表达式，选中 Box(Box&&)。','#include <utility>']
  },
  cpp_unique:{
    title:'独占指针交出去之后',
    prompt:'比较句柄能不能复制，以及交接后源是否还持有对象。返回 1 表示源仍持有。',
    controls:[['接收方式','auto b = a','auto b = std::move(a)','auto& b = a']],
    build:([i])=>['auto a = std::make_unique<int>(6);\n'+['auto b = a;','auto b = std::move(a);','auto& b = a;'][i]+'\nreturn a ? 1 : 0;',
      [null,0,1][i],['unique_ptr 禁用复制构造，不能同时产生两个独占拥有者。','接收者移动构造成功，源 unique_ptr 变空。','引用只是给同一个句柄取了别名，释放责任没有交接。'][i],'#include <memory>\n#include <utility>']
  },
  cpp_shared:share,cpp_weak:share,
  cpp_template:{
    title:'两个 T 推得一致吗',
    prompt:'比较同类型、混合类型和显式指定 double 这三种调用。',
    controls:[['调用','min(3, 2)','min(3, 2.5)','min<double>(3, 2.5)']],
    build:([i])=>['return std::'+['min(3, 2)','min(3, 2.5)','min<double>(3, 2.5)'][i]+';',
      [2,null,2.5][i],['两个实参都推得 int。','两个位置给出的类型不一致，双参数 min 无法推导出同一个 T。','显式指定 double 后，第一个整数按 double 类型传入。'][i],'#include <algorithm>']
  },
  cpp_forward:{
    title:'借用与消费，让谁做决定',
    prompt:'比较三种包装方式。1 表示下游收到左值，2 表示收到右值。',
    controls:[['转交方式','x','std::move(x)','std::forward'],['调用者','左值','右值']],
    build:([t,r])=>['struct Tag {\n    int operator()(int&) const {return 1;}\n    int operator()(int&&) const {return 2;}\n};\nauto pass = [](auto&& x) {\n    return Tag{}('+['x','std::move(x)','std::forward<decltype(x)>(x)'][t]+');\n};\nint v = 5;\nreturn pass('+(r?'std::move(v)':'v')+');',
      t===0?1:t===1?2:1+r,['x 有了名字，总按左值传递。','无条件转成右值，即使调用者传进来的是左值。','利用推导出的引用类型恢复输入原来的值类别。'][t],'#include <utility>']
  }
}
export function labSample(id,picks){
  const lab=Object.hasOwn(labs,id)&&labs[id]
  if(!lab||!Array.isArray(picks)||picks.length!==lab.controls.length||
     !lab.controls.every((c,i)=>Number.isInteger(picks[i])&&picks[i]>=0&&picks[i]<c.length-1))throw Error('请选择有效的对照条件。')
  const [body,value,reason,headers]=lab.build(picks)
  const source=(headers?headers+'\n\n':'')+'double probe() {\n'+body.replace(/^/gm,'    ')+'\n}\n'
  return {source,value,reason,lesson:{name:'probe',id:'probe_'+id,tests:[{args:[],expected:value}]}}
}
