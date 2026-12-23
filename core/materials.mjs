import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {root} from './paths.mjs'

// Construct deterministic, visibly fictional examples. No measurement file,
// account or research directory is consulted by this module.
export function materials(){
  const code=readFileSync(join(root,'content/demo/stream.cu'),'utf8').replaceAll('\r','').trimEnd()
  const guide=[
    [1,'三个核使用固定的教学形状，输入是传感器的五帧数据。每帧 14 个浮点数。'],
    [11,'传感器对应块，槽位的前 16 项是浮点特征，最后两项是状态。'],
    [17,'整个块在同一条件下提前退出，留下的线程都参与协作加载和同步。'],
    [26,'每个通道独立计算五帧均值。后续操作需要等共享缓冲区可用。'],
    [36,'离差描述数值波动，末帧减首帧衡量变化。本例没有训练权重。'],
    [56,'第 14、15 号线程分别写全通道变化均值与归一化峰值。'],
    [76,'只使用可见传感器。按组求均值、平方均值和绝对值均值。'],
    [89,'每窗一共写入 48 个值。和三门投影容量题里的 144 个值分开计算。'],
    [94,'从最老的有效位置开始，每次回放前把状态归零。'],
    [102,'一组四个线程分摊 48 个元素，合并两次后由组内第一个线程写结果。'],
    [111,'状态采用固定系数平滑，和完整 GRU 的输入依赖不同。'],
    [121,'最后八行是主机发射顺序的注释示意。运行还需要主机程序提供内存与输入。']
  ].map(([line,text])=>({line,notes:[text]}))
  const means=[],groups=[]
  for(let n=1;n<=6;n++){
    const summary={valid_steps:n,previous_steps:n-1,condition_windows:300}
    for(const [backend,base,step,extra] of [['cpu',120,18,3],['gpu',80,6,2],['events',32,2,1]]){
      const off=base+(n-1)*step,on=base+extra+(n-1)*step/4
      const drop=(a,b)=>Number((100*(a-b)/a).toFixed(3))
      for(const [index,dataset] of ['alpha','beta','gamma','short'].entries()){
        if(dataset==='short'&&n>2)continue
        const k=index===3?1.1:1+0.1*(index-1)
        groups.push({dataset,backend,valid_steps:n,condition_windows:100,p50_off_us:k*off,p50_on_us:k*on,p50_reduction_pct:drop(k*off,k*on)})
      }
      summary[backend+'_off_us']=off
      summary[backend+'_on_us']=on
      summary[backend+'_p50_drop_pct']=drop(off,on)
    }
    means.push(summary)
  }
  const model=Array.from({length:10},(_,j)=>({
    method:'样例 '+String.fromCharCode(65+j),params:20000+j*8000,mflops:1+j*0.3,
    cpu50:1+j*0.17,cpu95:1.5+j*0.19,gpu50:0.5+((j+3)%7)*0.1,gpu95:1.2+((j+3)%7)*0.12,tensor_mib:0.25+j*0.125
  }))
  return {source:{code,guide,example:true},data:{means,groups,model,example:true}}
}
