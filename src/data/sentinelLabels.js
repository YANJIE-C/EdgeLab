// These are observation codes emitted by the exercise harness. A negative
// result alone is not evidence of failure. Include the raw value in the UI.
export const sentinels={
  cpp_const:{'-1':'检测到配置复制'},
  cpp_cursor:{'-1':'指针不在允许的位置'},
  cpp_life:{'-1':'返回类型不符合约定'},
  cpp_raii:{'-1':'构造时未正确借出','-2':'离开作用域后未恢复'},
  cpp_vector:{'-1001':'长度不对','-1002':'前缀或填充值不对'},
  cpp_range:{'-1001':'容器长度变化','-1002':'元素没有按要求写回'},
  cpp_sort:{'-1':'比较规则不符'},
  cpp_unique:{'-2':'源指针仍持有对象','-3':'接收方为空','-4':'对象地址发生变化'},
  cpp_move:{'-1':'发生了复制','-2':'移动次数不等于 1'},
  cpp_shared:{'-1':'没有指向同一对象','-2':'所有权组不同','-3':'对象过早销毁'},
  cpp_template:{'-1':'浮点路径的类型不对','-2':'整数路径的类型不对'},
  cpp_reuse:{'-1':'输出长度不对','-2':'写入值不对','-3':'缓冲区起点变化'},
  cpp_project:{'-1':'没有选出帧','-2':'帧编号超出范围'}
}
export function observationLabel(id,t){
  if(t?.pass!==false||!Number.isInteger(t.actual)||t.actual>=0||t.expected===t.actual)return ''
  if(id==='cpp_ptr'&&t.actual===-1&&t.args[0]===1)return '输出仍是初始值'
  return sentinels[id]?.[t.actual]||''
}
