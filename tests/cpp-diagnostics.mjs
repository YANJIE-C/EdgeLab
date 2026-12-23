import assert from 'node:assert/strict'
import {judge,closeCompiler} from '../core/judge.mjs'
import {findCpp} from '../content/cpp.mjs'
import {cppSolve} from './cpp-solutions.mjs'
const wrong=[
  ['cpp_ref','int& total','const int& total','compile',/const/],
  ['cpp_ref','void addTime','void addTimer','compile',/测试程序/],
  ['cpp_const','const Config& cfg','Config& cfg','compile',/测试程序/],
  ['cpp_lambda','[limit]','[&limit]','compile',/生命周期/],
  ['cpp_lambda','[limit]','[]','compile',/捕获/],
  ['cpp_unique','return std::move(src);','return src;','compile',/禁用/],
  ['cpp_life','Result snapshot(int score) {\n    return Result{score};','Result& snapshot(int score) {\n    Result r{score}; return r;','compile',/生命周期/],
  ['cpp_raii','--freeSlots;','', 'fail',/借|槽/],
  ['cpp_shared','return source;','return std::make_shared<int>(*source);','fail',/整数/],
  ['cpp_reuse','for(int& x:out)x=value;','for(auto x:out)x=value;','fail',/前缀/],
  ['cpp_forward','std::forward<T>(x)','std::move(x)','fail',/左值/],
  ['cpp_project','f.ms < best->ms','f.ms <= best->ms','fail',/并列/],
  ['cpp_project','!f.seen || ','','fail',/缺失/],
  ['cpp_project','f.ms > budget','f.ms >= budget','fail',/预算/]
]
try{
  let missed=0
  for(const [id,from,to,expected,hint] of wrong){
    const l=findCpp(id)
    const solved=cppSolve(l)
    assert(solved.includes(from),id+' fixture '+from)
    const r=await judge(l,solved.replace(from,to))
    if(r.status!==expected||!hint.test(r.hint)){
      console.log(id,expected,r.status,r.hint,r.raw?.slice(0,280));missed++
    }
  }
  assert.equal(missed,0)
  console.log(wrong.length,'incorrect variants identified, including dangling capture and local reference')
}finally{await closeCompiler()}
