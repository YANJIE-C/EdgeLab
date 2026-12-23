// Verification fixtures are excluded from all client bundles and API data.
const fixes={
  cpp_values:['return ms / frames;','return static_cast<double>(ms) / frames;'],
  cpp_loop:['// TODO 仅把有效读数累加进去','if (x[i] >= 0) sum += x[i];'],  cpp_ref:['addTime(int total','addTime(int& total'],
  cpp_const:['readLimit(Config cfg)','readLimit(const Config& cfg)'],
  cpp_ptr:['out = nullptr;','*out = ms;'],
  cpp_slice:['// TODO 只读从 p 开始的 n 个整数','for(int i=0;i<n;++i) sum+=p[i];'],
  cpp_cursor:['advanceOne(const int* cursor','advanceOne(const int*& cursor'],
  cpp_life:['return Result{0};','return Result{score};'],
  cpp_class:[': bias(0)',': bias(b)'],
  cpp_raii:['// TODO 归还这一次借走的槽','++freeSlots;'],
  cpp_vector:['out.reserve(n);','out.resize(n,-1);'],
  cpp_range:['auto x : frames','auto& x : frames'],
  cpp_lambda:['[](int ms) { return ms > 10; }','[limit](int ms) { return ms > limit; }'],
  cpp_sort:['return a.ms < b.ms;','return std::tie(a.ms,a.id) < std::tie(b.ms,b.id);'],
  cpp_optional:['return seen ? value : 0;', 'if(seen) return value; return std::nullopt;'],
  cpp_unique:['return nullptr;','return std::move(src);'],
  cpp_move:['Frame next(f);','Frame next(std::move(f));'],
  cpp_shared:['return std::make_shared<int>(*source);','return source;'],
  cpp_weak:['return fallback;','if(auto p = target.lock())return *p; return fallback;'],
  cpp_template:['int cap(T x, T top)','T cap(T x, T top)'],
  cpp_callable:['if (x < 0) ++n;','if (pred(x)) ++n;'],
  cpp_forward:['return send(x);','return send(std::forward<T>(x));'],
  cpp_reuse:['out.resize(n, value);','out.resize(n); for(int& x:out)x=value;'],
  cpp_project:['return std::nullopt;',`std::optional<Frame> best;
    for(const auto& f : frames) {
        if(!f.seen || f.ms > budget) continue;
        if(!best || f.ms < best->ms) best = f;
    }
    if(best) return best->id;
    return std::nullopt;`],
  // more
}
export function cppSolve(l) {
  const fix=fixes[l.id]
  if(!fix)throw Error('No solution fixture '+l.id)
  return (Array.isArray(fix[0])?fix:[fix]).reduce((s,[old,change])=>{
    if(!s.includes(old))throw Error('Incorrect marker for '+l.id+' '+old)
    return s.replace(old,change)
  },l.starter)
}
