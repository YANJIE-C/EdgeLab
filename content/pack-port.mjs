// Inputs are exactly representable in FP32. Compare this table to pack() in
// the Python kit in tests/scaffold.mjs, including negative and zero values.
export const packCases=[
  {x:[3,8],mask:[1,0],expected:[3,0,1,0],name:'屏蔽 B 的旧值'},
  {x:[0,0],mask:[1,1],expected:[0,0,1,1],name:'两路都是实测零'},
  {x:[5,-2],mask:[0,1],expected:[0,-2,0,1],name:'保留 B 的负数'},
  {x:[-1,2],mask:[0,0],expected:[0,0,0,0],name:'两路都缺失'},
  {x:[0,-0.25],mask:[1,1],expected:[0,-0.25,1,1],name:'零与小数并存'},
  {x:[2.5,0],mask:[1,0],expected:[2.5,0,1,0],name:'缺失的零'},
  {x:[2.5,0],mask:[1,1],expected:[2.5,0,1,1],name:'真实的零'},
]

export const portStarter=`#include <array>
using Pair = std::array<float, 2>;
using Row = std::array<float, 4>;

Row pack(const Pair& x, const Pair& mask) {
    Row out{};
    // 在这里填入四个输出值
    return out;
}
`

export function portFile(code){
  const rows=packCases.map(({x,mask,expected})=>
    '    if (pack(Pair{'+x+'}, Pair{'+mask+'}) != Row{'+expected+'}) return 1;')
  return [code.trimEnd(),'','int main() {',...rows,'    return 0;','}',''].join('\n')
}
