// Relate one failed observation to the contract without guessing the submitted code.
export function cppFeedback(lesson,failed){
  const [x,y,z,w]=failed.args
  const {actual:a,expected:e}=failed
  if(a===null)return '观察值不是有限数。检查是否存在除零、对象失效或越界。'
  switch(lesson.id){
    case 'cpp_values':
      if(!y)return '本次没有任何帧。在做除法之前先处理 frames 为 0 的分支。'
      if(a===Math.trunc(x/y))return x+' ÷ '+y+' 的小数部分消失了。最先发生的是整数除法，还是类型转换？'
      break
    case 'cpp_loop':
      if(!w)return 'n 为 0 时，给出的三个读数都不应参与。先检查初值和循环入口。'
      if(w<3&&a===[x,y,z].reduce((s,n)=>s+Math.max(0,n),0))return '这次只扫描前 '+w+' 项。请看看循环读取了多少项。'
      break
    case 'cpp_ref':
      if(a===x)return '外面的 total 仍是 '+x+'。先看形参 total 和调用者的 total 是不是同一个对象。'
      if(a===y)return '外面只剩本次耗时 '+y+'。累加之前，原有的 '+x+' 还在吗？'
      return '起点 '+x+'，本次只增加 '+y+'。检查写入的对象和累加次数。'
    case 'cpp_const':
      if(a!==-1)return '没有检测到复制，但读到的阈值发生了变化。请核对访问的成员。'
      break
    case 'cpp_ptr':
      if(!x)return '这次未提供输出地址，调用后哨兵值应保持 −1。'
      if(a===-1)return '地址存在却保留了 −1。你改的是指针变量，还是这个地址上的整数？'
      break
    case 'cpp_slice':
      if(w===3)return '起点已到尾后，收到的长度为 0，不能读取 p[0]。'
      if(w>0)return '传给函数的 p 已从第 '+w+' 项开始，只剩 '+(3-w)+' 个元素。不要再次平移。'
      break
    case 'cpp_cursor':
      if(a===-1||x===3)return '游标必须在原数组及其尾后位置内。remaining 为 0 时停止前进。'
      break
    case 'cpp_life':
      if(a===-1)return '返回类型检查没有通过。调用者需要拥有一个独立的 Result 值。'
      break
    case 'cpp_class':
      if(a===y)return 'apply 原样交回了输入 '+y+'。构造函数收到的偏置 '+x+' 最后存到了哪里？'
      break
    case 'cpp_raii':
      if(a===-1)return '借出测试失败。Lease 构造后，可用槽应从 '+x+' 变为 '+(x-1)+'。检查是否修改了同一个计数器。'
      if(a===-2)return '借出成功，离开作用域后却没有恢复到 '+x+' 个槽。请检查析构时哪一个对象负责归还。'
      return (y?'坏帧提前返回':'正常解码结束')+'后只剩 '+a+' 个槽，应恢复为 '+x+'。核对这个分支上的对象何时析构。'
    case 'cpp_vector':
      if(a===-1001)return '调用后 size 应为 '+y+'。reserve 不改变已有元素的数量，缩小时也要处理。'
      if(a===-1002)return '长度已经正确。检查原值 '+x+' 是否保留，新增项是否都用 −1 填充。'
      break
    case 'cpp_range':
      if(a===-1001)return '只能原地修改三个元素，不能改变容器的长度。'
      if(a===-1002)return '检查第一项 '+x+' 有没有变成 '+(x+w)+'。函数形参借用了整个容器，循环变量是否也借用了元素？'
      break
    case 'cpp_lambda':
      if([x,y,z].includes(w)&&a>e)return '这次有读数刚好等于预算 '+w+'。相等算不算超时？还要检查捕获的是哪一次预算。'
      break
    case 'cpp_sort':
      return new Set([x,y,z]).size<3?'存在并列耗时。先检查延迟相同的两台设备，再检查一条记录与自己比较时是否返回 false。':'先按耗时比较。若自己与自己比较也返回 true，比较器就不满足严格顺序。'
    case 'cpp_optional':
      if(x&&y===0)return '这次确实收到了数值 0。检查你判断的是有无读数，还是读数的真假。'
      if(!x)return '没有读数。调用者会选择 '+z+' 做回退，你的函数应保存缺失信息。'
      break
    case 'cpp_unique':
      if(a===-2)return '原句柄仍持有对象。请检查是否将整个智能指针的所有权交给接收者。'
      break
    case 'cpp_move':
      if(a===-1)return '发现了复制构造。即使形参声明为 Frame&&，写下 f 这个名字时，表达式又是哪一类值？'
      if(a===-2)return '复制次数为 0，但移动次数不等于 1。绑定引用或只读值都不会创建接收对象。'
      break
    case 'cpp_shared':
      if(a===-2)return '地址相同，控制块却不相同。检查是否用裸地址新建了另一份共享所有权。'
      if(a===-3)return '生产者放手后原对象已经销毁，读者没有成功保留它。'
      break
    case 'cpp_weak':
      if(!x)return '目标已经过期，无法取得有效的临时句柄。此时走 fallback 分支。'
      break
    case 'cpp_template':
      if(a===-1)return '本次两个参数都带小数，检查 cap 的返回类型是否仍是 double。'
      if(a===-2)return '整数版本应该保留 int。想想能否让返回类型也跟随推导出的 T。'
      break
    case 'cpp_callable':
      return '本次调用者要求统计'+['负值','严格大于 5 的数','偶数'][w]+'。循环中是执行传进来的判断器，还是写死了一个条件？'
    case 'cpp_forward':
      return y?'右值输入却没走期望的分支。看看形参 x 单独出现时的值类别。':'左值输入没有被保留。检查包装层有没有无条件把所有参数都变为右值。'
    case 'cpp_reuse':
      if(a===-1)return '两轮长度应该依次为 '+x+'、'+y+'。注意空的输出也必须调整 size。'
      if(a===-3)return '原容量已足够，但两轮起点发生了变化。检查是否分配了新容器替换旧容器。'
      if(a===-2&&x&&y)return '两轮有 '+Math.min(x,y)+' 项前缀重叠。resize 只填充新增项，原来的 −1 是否已被覆盖？'
      break
    case 'cpp_project':{
      const v=[x,y,z].slice(0,failed.args[4])
      if(!v.length)return '这次传入空容器。没有候选时，应该返回空状态。不能直接访问第一帧。'
      if(a===-2)return '无候选时由调用方显示 −1。函数本身要交回空状态，不能返回含无效编号的整数。'
      if(a>=0&&v[a]<0)return '选中了缺失帧。缺失项的 ms 被填成 0，先检查 seen 再比耗时。'
      if(a>=0&&v[a]>w)return '入选的帧超过预算 '+w+'。挑选最快项前，先确定哪些帧合格。'
      if(a>=0&&e>=0&&v[a]===v[e])return '有同样快的并列帧。后到者与当前候选耗时相等时，是否应该替换？'
      if(e>=0&&v[e]===w)return '耗时恰好是预算 '+w+'，也算合格。核对排除超时的边界。'
      if(e===0)return '编号 0 是合法结果。要区分“没有候选”和“选中了第一帧”。'
      break
    }
  }
  return lesson.reason
}
