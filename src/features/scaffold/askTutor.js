// Study help starts with a public exercise. A local draft only enters the
// attachment, which the learner can preview and explicitly include.
export function askTutor(ask,{title,scope,question,suggestions,code,feedback,label='我的练习代码'}){
  const context=[code&&label,code,feedback&&'上次测试的反馈',feedback].filter(Boolean).join('\n')
  ask(title,context,{
    scope:'study:'+scope,suggestions,defaultAttach:false,
    initial:[question,'请先用一个小例子问我一个问题，等我回答后再给提示。先别给完整实现。'].join('\n'),
    lead:'下方的问题可以直接修改。想让我看代码时，勾选「附上当前材料」，点「预览」核对后再发送。',
  })
}
