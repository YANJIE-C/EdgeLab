export function demoSource(l){
  return (l.headers?l.headers.trim()+'\n\n':'')+'double demo() {\n'+l.steps.map(r=>'    '+r[0]).join('\n')+'\n}\n'
}
export const observationSource=l=>l.harness.replace(/^\s*#line[^\n]+\n/,'').trim()
export function standalone(l,body){
  const practice=typeof body==='string'
  const code=practice?body.trimEnd()+'\n\n// 测试调用者\n'+observationSource(l)+'\n':demoSource(l)
  const call=practice?'observe('+l.tests[0].args.join(', ')+')':'demo()'
  const note=practice?'这里取课堂第一组输入。可改动 observe 的参数，查看函数外观察到的值。':'修改上面的演示函数，重新运行，观察输出。'
  return {
    from:l.title+(practice?' · 我的练习':' · 逐行演示'),
    standalone:true,name:l.id+(practice?'-practice':'-demo')+'.cpp',
    code:'#include <cstdio>\n'+code+'\nint main() {\n    // '+note+'\n    std::printf("%.12g\\n", '+call+');\n    return 0;\n}\n'
  }
}
