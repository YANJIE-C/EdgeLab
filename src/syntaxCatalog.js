import {useEffect,useState} from 'react'

export const CUSTOM_SYNTAX_KEY='edge:syntax-custom:v1'
export const CUSTOM_SYNTAX_EVENT='edgelab:syntax-custom'

export const SYNTAX_CATEGORIES=[
  {id:'all',label:'全部'},
  {id:'pytorch',label:'PyTorch'},
  {id:'python',label:'Python'},
  {id:'cpp',label:'C++17'},
  {id:'cuda',label:'CUDA'},
  {id:'numpy',label:'NumPy/SciPy'},
  {id:'edge',label:'端侧/TRT'},
  {id:'custom',label:'自定义'}
]

const E=(id,category,langLabel,symbol,aliases,signature,meaning,syntax,example,pitfall)=>({
  id,category,langLabel,symbol,aliases,signature,meaning,syntax,example,pitfall
})

export const DEFAULT_SYNTAX_CATALOG=[
  // ===== PyTorch (Default research direction) =====
  E('pt_module','pytorch','PyTorch','nn.Module',['torch.nn.Module','Module','super().__init__'],
    'class Net(nn.Module): def forward(self, x): ...',
    '所有 PyTorch 神经网络层的基类，自动追踪子模块、可学习参数与设备迁移。',
    '子类必须在 __init__ 首行调用 super().__init__()，前向计算写在 forward()，调用时用 model(x) 而非 model.forward(x)。',
    'class MLP(nn.Module):\n    def __init__(self, d): super().__init__(); self.fc = nn.Linear(d, 1)\n    def forward(self, x): return self.fc(x)',
    '忘记 super().__init__() 会直接报 AttributeError；直接调 forward() 会跳过 hooks。'),
  E('pt_linear','pytorch','PyTorch','nn.Linear',['torch.nn.Linear','Linear','全连接'],
    'nn.Linear(in_features, out_features, bias=True)',
    '对输入张量最后一维做仿射变换 y = xW^T + b，是全连接层与投影层的基础算子。',
    '接受任意前置维度 (*, in_features)，输出 (*, out_features)；参数量 = in*out (+ out)。',
    'proj = nn.Linear(16, 48)\ny = proj(x)  # (B, T, 16) -> (B, T, 48)',
    '只作用于最后一个维度；若通道在 dim=1（如 CNN 输出）需先 transpose/permute 或改用 Conv1d(1)。'),
  E('pt_lstm','pytorch','PyTorch','nn.LSTM',['torch.nn.LSTM','LSTM','长短期记忆'],
    'nn.LSTM(input_size, hidden_size, num_layers=1, batch_first=True)',
    '带遗忘门/输入门/输出门与细胞状态 c_t 的循环网络，常用于时序/流域径流与多步预测。',
    '设 batch_first=True 时输入形状为 (B, T, D)；返回 (out, (h_n, c_n))，out 含每一步隐藏状态。',
    'lstm = nn.LSTM(8, 64, batch_first=True)\nout, (h_n, c_n) = lstm(x)  # out: (B, T, 64)',
    '默认 batch_first=False（输入为 (T, B, D)），忘设 True 会把 batch 与时间步搞反。'),
  E('pt_gru','pytorch','PyTorch','nn.GRU',['torch.nn.GRU','GRU','门控循环'],
    'nn.GRU(input_size, hidden_size, num_layers=1, batch_first=True)',
    '把遗忘与输入合并为更新门的轻量化循环单元，比 LSTM 少一个状态向量、端侧推理更快。',
    '返回 (out, h_n)；单步更新公式 h_t = (1-z)*n + z*h_{t-1}，适合滑窗状态递推。',
    'gru = nn.GRU(14, 48, batch_first=True)\nout, h_n = gru(x)  # h_n: (num_layers, B, 48)',
    '双向 GRU (bidirectional=True) 输出维度会翻倍为 2*hidden_size，且不适合严格因果在线推理。'),
  E('pt_softplus','pytorch','PyTorch','nn.Softplus',['torch.nn.Softplus','F.softplus','Softplus','非负激活'],
    'nn.Softplus(beta=1, threshold=20)',
    '平滑版 ReLU：f(x) = (1/beta) * log(1 + exp(beta*x))，输出恒为正且处处可微。',
    'beta 越大越贴近 ReLU；超过 threshold 时退化为线性 y=x 避免 exp 溢出。常用于非负物理量（径流/方差）输出。',
    'act = nn.Softplus(beta=1.0)\nq_hat = act(raw_out)  # 保证预测值严格 > 0 且无死区',
    '与 clamp(min=0) 不同，Softplus 在 x<0 仍有梯度，不会导致梯度截断死区。'),
  E('pt_clamp','pytorch','PyTorch','torch.clamp',['clamp','Tensor.clamp','clip','截断'],
    'torch.clamp(input, min=None, max=None)',
    '把张量元素限制在 [min, max] 区间内，常用于物理边界约束、防 log(0) 或梯度裁剪。',
    '可只传 min 或 max；支持标量或同形状张量，原地版本为 clamp_()。',
    'q = torch.clamp(pred, min=0.0, max=1e4)\nprob = torch.clamp(p, min=1e-6, max=1-1e-6)',
    '落在边界外的位置导数为 0，若大面积触发会截断反传梯度；需反向传播平滑约束时优先 Softplus/Sigmoid。'),
  E('pt_layernorm','pytorch','PyTorch','nn.LayerNorm',['torch.nn.LayerNorm','LayerNorm','层归一化'],
    'nn.LayerNorm(normalized_shape, eps=1e-5)',
    '在单个样本的特征维度上做零均值单位方差归一化，不依赖 batch 大小，是 Transformer 与时序标配。',
    'normalized_shape 通常填最后一维大小（如 48 或 [H, W]）；含可学习缩放 weight 与偏置 bias。',
    'norm = nn.LayerNorm(48)\ny = norm(x)  # x: (B, T, 48) 按最后 48 维归一化',
    '与 BatchNorm 不同，LayerNorm 在 batch=1（端侧单条推理）时行为完全稳定。'),
  E('pt_gelu','pytorch','PyTorch','nn.GELU',['F.gelu','nn.SiLU','nn.ReLU','激活函数'],
    'nn.GELU(approximate="none") / nn.SiLU()',
    '平滑非线性激活函数：GELU 按高斯分布门控，SiLU 为 x*sigmoid(x)，广泛用于现代视觉与多模态网络。',
    '端侧部署时可传 approximate="tanh" 加速近似，或用 SiLU/ReLU 配合算子融合。',
    'act = nn.GELU(approximate="tanh")\nh = act(self.fc(x))',
    '某些老旧 NPU/TensorRT INT8 引擎对精确 erf 版 GELU 支持较弱，部署前需核对导出算子。'),
  E('pt_cat','pytorch','PyTorch','torch.cat',['cat','concat','拼接'],
    'torch.cat(tensors, dim=0)',
    '沿已有维度把多个张量拼接在一起，不新增维度。',
    '除拼接维度 dim 外，其余所有维度尺寸必须完全一致；tensors 需放在 list/tuple 中。',
    'z = torch.cat([feat_a, feat_b], dim=-1)  # (B,16)+(B,32) -> (B,48)',
    '与 torch.stack 区分：cat 沿已有维拉长，stack 会新建一个维度。'),
  E('pt_stack','pytorch','PyTorch','torch.stack',['stack','堆叠'],
    'torch.stack(tensors, dim=0)',
    '沿新维度堆叠多个形状完全相同的张量，输出维数比输入多 1。',
    '所有输入张量 shape 必须完全相同；常用于把多帧或多传感器特征拼成 batch/时间维。',
    'seq = torch.stack([f0, f1, f2], dim=1)  # 3 个 (B,14) -> (B,3,14)',
    '若各张量长度不一不能直接 stack，需先 pad_sequence。'),
  E('pt_view','pytorch','PyTorch','tensor.view / reshape',['view','reshape','变形'],
    'x.view(*shape) / x.reshape(*shape)',
    '在不改变元素总数的前提下重排张量形状，可用 -1 自动推断某一维大小。',
    'view 要求底层内存连续且零拷贝；reshape 在非连续时会自动拷贝再变形。',
    'flat = x.reshape(x.size(0), -1)\nheads = q.view(B, T, 4, 16).transpose(1, 2)',
    'transpose/permute 后直接调 .view() 常报 contiguous 错误，需先 .contiguous().view() 或直接用 .reshape()。'),
  E('pt_permute','pytorch','PyTorch','tensor.permute / transpose',['permute','transpose','维度交换'],
    'x.permute(*dims) / x.transpose(dim0, dim1)',
    '重新排列张量维度顺序（只改 stride 元数据，不搬运真实内存）。',
    'permute 一次指定全部新维顺序；transpose 仅交换两个维度。',
    'x_ncl = x_nlc.permute(0, 2, 1)  # (B, T, C) -> (B, C, T)',
    '返回的张量通常不再连续（is_contiguous()==False），导出 CUDA 指针或 view 前注意 contiguous()。'),
  E('pt_unsqueeze','pytorch','PyTorch','unsqueeze / squeeze',['unsqueeze','squeeze','增减维'],
    'x.unsqueeze(dim) / x.squeeze(dim=None)',
    'unsqueeze 在指定位置插入长度为 1 的维度，squeeze 移除长度为 1 的维度，常用于广播对齐。',
    'dim 支持负数索引（-1 表示末尾）；squeeze() 不传 dim 会压缩全部为 1 的维度。',
    'mask = valid.unsqueeze(-1)  # (B, T) -> (B, T, 1) 便于与 (B, T, C) 相乘',
    'batch=1 时盲目调 x.squeeze() 会把 batch 维一起抹掉，务必显式传入 dim！'),
  E('pt_einsum','pytorch','PyTorch','torch.einsum',['einsum','爱因斯坦求和'],
    'torch.einsum("bij,bjk->bik", A, B)',
    '用简洁下标字符串表达批量矩阵乘、内积、外积、转置与归约，公式到代码零歧义。',
    '箭头左侧是输入各维字母，未出现在右侧的字母自动求和消去。',
    'attn = torch.einsum("bhqd,bhkd->bhqk", q, k) / (d ** 0.5)',
    '导出 ONNX/TensorRT 时复杂 einsum 可能拆成多步低效算子，端侧推理热路径建议改写为 matmul/bmm。'),
  E('pt_nograd','pytorch','PyTorch','torch.no_grad / inference_mode',['no_grad','inference_mode','关闭梯度'],
    'with torch.no_grad(): / with torch.inference_mode():',
    '在验证与推理阶段关闭自动求导图构建，大幅降低显存占用并提升前向速度。',
    'inference_mode() 比 no_grad() 开销更低，且禁止后续对产出张量原地求导。',
    'model.eval()\nwith torch.inference_mode():\n    preds = model(x)',
    '只关闭求导不会关闭 Dropout 和 BatchNorm 的训练统计，推理前务必同时调用 model.eval()。'),
  E('pt_amp','pytorch','PyTorch','torch.amp.autocast',['autocast','cuda.amp','GradScaler','混合精度'],
    'with torch.amp.autocast("cuda", dtype=torch.bfloat16):',
    '自动混合精度上下文，把 MatMul/Conv 降到 FP16/BF16 加速 Tensor Core，同时把 Softmax/Norm 留在 FP32。',
    'FP16 训练需配合 GradScaler 防梯度下溢；4090/L20/Ampere+ 推荐 BF16（动态范围同 FP32，无需 scaler）。',
    'with torch.amp.autocast("cuda", dtype=torch.bfloat16):\n    loss = criterion(model(x), y)',
    'CPU 上不要误写 "cuda"；物理守恒/累和损失若对精度敏感应在 autocast 外转 .float() 计算。'),
  E('pt_backward','pytorch','PyTorch','zero_grad / backward / step',['backward','zero_grad','optimizer.step'],
    'optimizer.zero_grad(set_to_none=True); loss.backward(); optimizer.step()',
    'PyTorch 标准单步训练三联：清空旧梯度 → 反向传播算新梯度 → 按优化器规则更新权重。',
    'set_to_none=True 比置零省一次显存写；常在 backward() 后加 clip_grad_norm_ 防梯度爆炸。',
    'opt.zero_grad(set_to_none=True)\nloss.backward()\ntorch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)\nopt.step()',
    '忘记 zero_grad 会导致多步梯度不断累加（除非有意做 gradient accumulation）。'),
  E('pt_buffer','pytorch','PyTorch','register_buffer',['self.register_buffer','持久化缓冲区'],
    'self.register_buffer("mean", tensor, persistent=True)',
    '在 nn.Module 中注册不可学习但需随模型 .to(device) 和 state_dict 保存的常量张量（如均值/物理参数）。',
    '注册后直接通过 self.mean 访问；persistent=False 时仅随设备迁移、不写入权重文件。',
    'self.register_buffer("scale", torch.tensor([1.0, 2.0]))',
    '若直接写 self.scale = torch.tensor(...)，调 model.cuda() 时它仍留在 CPU 上导致设备不匹配报错。'),
  E('pt_loss','pytorch','PyTorch','F.mse_loss / F.kl_div / cross_entropy',['mse_loss','kl_div','cross_entropy','蒸馏损失'],
    'F.mse_loss(pred, target) / F.kl_div(log_p, q, reduction="batchmean")',
    '常用回归、分类与知识蒸馏损失函数：MSE 回归误差、CrossEntropy 分类、KL 散度对齐师生分布。',
    'kl_div 第一参数必须是 log_softmax，第二参数是概率分布（或传 log_target=True）；蒸馏时记得乘 T*T。',
    'loss_kd = F.kl_div(F.log_softmax(s/T, -1), F.softmax(t/T, -1), reduction="batchmean") * (T*T)',
    'F.kl_div 默认 reduction="mean" 在数学上不是标准 KL，必须显式写 reduction="batchmean"。'),
  E('pt_dataloader','pytorch','PyTorch','DataLoader',['torch.utils.data.DataLoader','Dataset'],
    'DataLoader(ds, batch_size=64, shuffle=True, num_workers=4, pin_memory=True)',
    '多线程批量加载、打乱与锁页内存预取数据集，消除 GPU 等数据加载的空转瓶颈。',
    'GPU 训练开 pin_memory=True + non_blocking=True；Windows 上多进程需把启动代码放进 if __name__=="__main__":。',
    'loader = DataLoader(ds, batch_size=64, num_workers=4, pin_memory=True)\nfor x, y in loader: x = x.cuda(non_blocking=True)',
    'num_workers 过大反而拖慢小数据集或引发共享内存 OOM，通常取 2–8 实测吞吐。'),
  E('pt_compile','pytorch','PyTorch','torch.compile',['compile','Inductor'],
    'model = torch.compile(model, mode="reduce-overhead")',
    'PyTorch 2.x 图捕获与算子融合编译器，reduce-overhead 模式可自动结合 CUDA Graphs 降低小算子发射开销。',
    '首次前向会触发编译热身（较慢），后续调用明显提速；动态 shape 可加 dynamic=True。',
    'fast_model = torch.compile(model, mode="reduce-overhead")\nfor _ in range(3): fast_model(dummy)  # 热身',
    '含数据依赖控制流（if tensor.item() > 0）会触发 graph break，降低融合收益。'),
  E('pt_onnx','pytorch','PyTorch','torch.onnx.export',['onnx.export','导出ONNX'],
    'torch.onnx.export(model, dummy, "m.onnx", opset_version=17, dynamic_axes=...)',
    '将 PyTorch 模型导出为跨框架 ONNX 计算图，供 TensorRT / ONNX Runtime / 端侧部署使用。',
    '导出前务必 model.eval()；支持 dynamic_axes 声明动态 batch/序列长度。',
    'torch.onnx.export(model.eval(), (x,), "model.onnx", opset_version=17,\n    input_names=["x"], output_names=["y"], dynamic_axes={"x":{0:"B"}})',
    '追踪式导出只记录 dummy 走过的分支，动态循环或分支需核对生成图是否固定死尺寸。'),

  // ===== Python 3 =====
  E('py_slice','python','Python','切片 x[start:stop:step]',['slicing','[:, -1]','[::-1]','切片'],
    'seq[start:stop:step] / arr[:, -1, :]',
    '按范围和步长抽取序列或张量子集，支持负索引（-1 为最后一项）与省略边界。',
    '左闭右开 [start, stop)；多维张量用逗号分隔各维，... (Ellipsis) 代表中间任意多维。',
    'last_step = out[:, -1, :]   # 取每条序列最后时间步\nrev = items[::-1]           # 反转序列',
    '切片在 NumPy/PyTorch 中返回视图（共享内存），原地修改会影响原数组，需独立副本时加 .copy()/.clone()。'),
  E('py_comp','python','Python','列表/字典推导式',['list comprehension','dict comprehension','推导式'],
    '[expr for x in iterable if cond]',
    '用一行高可读表达式生成新列表/字典，比手动 append 循环更紧凑且通常更快。',
    'if 过滤放末尾；带 if-else 条件表达式则放在 for 前面：[a if c else b for x in xs]。',
    'pos = [round(v, 3) for v in vals if v > 0]\nidx = {name: i for i, name in enumerate(names)}',
    '嵌套超过两层会大幅降低可读性，复杂逻辑应拆成普通 for 循环。'),
  E('py_dataclass','python','Python','@dataclass',['dataclass','数据类'],
    '@dataclass class ExpConfig: lr: float = 1e-3; seed: int = 42',
    '自动生成 __init__、__repr__、__eq__ 的配置与数据结构装饰器，极适合管理实验超参。',
    '可变默认值（list/dict）必须用 field(default_factory=list)；传 frozen=True 可设为只读不可变。',
    'from dataclasses import dataclass, field\n@dataclass\nclass Cfg: lr: float = 1e-3; layers: list = field(default_factory=list)',
    '直接写 layers: list = [] 会直接报 ValueError（防止所有实例共享同一个列表）。'),
  E('py_with','python','Python','with 上下文管理器',['with open','contextmanager','上下文管理'],
    'with open(path, "r", encoding="utf-8") as f:',
    '确保离开代码块时自动执行清理（关闭文件、释放锁、恢复梯度状态），即使中途抛异常也安全。',
    '对象需实现 __enter__ 与 __exit__，或用 contextlib.@contextmanager 装饰生成器。',
    'with open("metrics.csv", "w", encoding="utf-8") as f:\n    f.write("method,NSE\\nOurs,0.88\\n")',
    'Windows 下读写中文文本务必显式传 encoding="utf-8"，否则默认 GBK 容易乱码。'),
  E('py_zip','python','Python','zip / enumerate',['zip','enumerate','并行遍历'],
    'for i, (a, b) in enumerate(zip(xs, ys)):',
    'enumerate 同时给出索引和元素；zip 并行配对多个可迭代对象，避免易错的 range(len(x)) 下标写法。',
    'Python 3.10+ zip 支持 strict=True，在两序列长度不等时立即报错防静默截断。',
    'for i, (pred, gt) in enumerate(zip(preds, targets, strict=True)):\n    print(i, pred - gt)',
    '默认 zip 会按最短序列静默截断，对齐实验标签与预测值时强烈建议加 strict=True。'),
  E('py_args','python','Python','*args / **kwargs',['*args','**kwargs','解包传参'],
    'def run(model, *args, **kwargs): ...',
    '收集任意数量的位置参数（元组 args）与关键字参数（字典 kwargs），或在调用时解包展开。',
    '定义时 * 收拢参数，调用时 *list / **dict 展开传参，常用于配置字典透传给模型构造函数。',
    'cfg = {"hidden_size": 64, "num_layers": 2}\nnet = nn.LSTM(8, **cfg)',
    '过度透传 **kwargs 会隐藏接口签名，公共核心函数应显式列出主要参数名。'),
  E('py_pathlib','python','Python','pathlib.Path',['Path','跨平台路径'],
    'p = Path(root) / "reports" / "exp.json"',
    '面向对象跨平台路径库，用 / 拼接路径，天然兼容 Windows 反斜杠与 Linux 正斜杠。',
    '常用：p.parent.mkdir(parents=True, exist_ok=True)、p.read_text("utf-8")、p.glob("*.csv")。',
    'from pathlib import Path\nout = Path("reports") / "run1.md"\nout.parent.mkdir(parents=True, exist_ok=True)',
    '部分老 C 扩展 API 只认字符串，传入时包一层 str(p) 即可。'),
  E('py_yield','python','Python','yield 生成器',['yield','generator','惰性迭代'],
    'def batches(items, n): for i in range(0, len(items), n): yield items[i:i+n]',
    '按需逐个产出元素的惰性迭代器，不必一次性把整个大数据集装进内存。',
    '每次 next() 执行到下一个 yield 暂停并保存局部状态；适合流式读大日志或滑窗切片。',
    'def windows(arr, w):\n    for i in range(len(arr) - w + 1): yield arr[i:i+w]',
    '生成器只能消费遍历一次，第二次遍历为空；如需复用需重新调用函数或转为 list。'),
  E('py_ternary','python','Python','a if cond else b（Python 三元表达式）',['if else','三元表达式','条件表达式'],
    'val = a if cond else b',
    'Python 的单行二选一条件表达式：条件为真取左侧 a，否则取右侧 b（等价于 C/C++ 的 cond ? a : b）。',
    '先判断中间的 cond，只求值被选中的那一侧；可嵌套但超过一层建议改写为 if/else 块。',
    'device = "cuda" if torch.cuda.is_available() else "cpu"\ndtype = torch.float16 if device == "cuda" else torch.float32',
    '注意顺序和 C++ 相反：Python 把条件写在中间，且 else 分支不能省略。'),
  E('py_fstring','python','Python','f-string 格式化 f"{v:.3f}"',['f-string','格式化输出',':.3f',':.2f'],
    'print(f"P50: {p50:.3f} ms, BW: {bw:.1f} GB/s ({pct:.1%})")',
    '在字符串前加 f，大括号内直接写变量或表达式，冒号后接精度/对齐格式符，是写压测日志的首选。',
    '.3f 保留 3 位小数，.1% 自动乘 100 加百分号，, 加千分位逗号，>8 右对齐占 8 格。',
    'print(f"P50={p50:.4f}ms | Speedup={eager/graph:.2f}x")',
    '大括号内不要放带副作用的复杂语句；在 f-string 里输出字面量花括号需双写 {{ }}。'),

  // ===== C++17 核心语法、运算符与高频简写 =====
  E('cpp_ternary','cpp','C++17','cond ? a : b（三元条件运算符）',['?:','三元运算符','问号冒号','ternary','? :'],
    'float v = (lane == 0) ? w[SEQ_BH + row] : 0.f;',
    '单行 if-else 表达式：先算 ? 前的条件，条件为真返回 : 前的表达式，为假返回 : 后的表达式。',
    '优先级要点：== / != / < / > 和 + - * / 优先级均高于 ? :，因此 lane==0?a:b 等价于 (lane==0) ? a : b；CUDA 核内极常用它实现无分支选择（编译成 SEL 指令减少 Warp 分歧）。',
    'int row = g * 48 + i;\nfloat v = lane == 0 ? w[SEQ_BH + row] : 0.f;  // 只有 0 号 lane 读偏置，其余填 0',
    '冒号两侧表达式应尽量同类型（如都写 float：0.f 而非 0.0），否则会发生隐式类型提升；嵌套三元运算符极难读，建议加括号或改 if/else。'),
  E('cpp_float_literal','cpp','C++17','0.f / 1.0f / 1e-5f（单精度浮点字面量）',['0.f','.f','0.0f','float字面量','浮点后缀'],
    'float a = 0.f; float b = 1.5f; float eps = 1e-5f;',
    'C++ / CUDA 中小数默认是 64 位 double！末尾加 f/F 明确指定为 32 位 float；小数点后为 0 时可简写为 0.f（完全等价于 0.0f）。',
    '0.f = 0.0f，1.f = 1.0f，.5f = 0.5f；整数后加 u 表示无符号 unsigned int（如 0xffffffffu），加 ULL 表示 64 位无符号整数。',
    'float v = lane == 0 ? bias[row] : 0.f;   // 全程 FP32\nfloat y = x * 0.5f + 1.f;                // 避免退化为 FP64',
    '在消费级 GPU（3060/4070Ti/4090/L20/Orin）上 FP64 吞吐仅为 FP32 的 1/64！漏写 f（写成 0.0 或 0.5）会悄悄把整条表达式提升成 double，性能暴跌！'),
  E('cpp_flat_index','cpp','C++17','arr[base + row * stride + col]（一维扁平寻址）',['扁平索引','一维数组','行优先','offset','row*'],
    'int row = g * 48 + i;\nfloat bias = w[SEQ_BH + row];',
    'GPU 显存与 C++ 推理引擎通常把多维张量或打包权重拉平成一维连续数组，通过「基址偏移 + 行号×行宽 + 列号」直接定位元素。',
    '对形状 (G, C) 的行优先（Row-Major）数组，第 (g, i) 个元素的线性下标是 g * C + i；若多块权重拼在同一个大数组 w 里，再额外加上段起始偏移量（如 SEQ_BH）。',
    '// 3 组门 × 48 维偏置拼在 w 的 SEQ_BH 偏移处：\nint row = g * 48 + i;\nfloat b = w[SEQ_BH + row];',
    '务必核对行宽 stride 与是否越界（g < G && i < C）；行号和列号乘反会导致读错内存且破坏显存合并访问（coalescing）。'),
  E('cpp_bitwise','cpp','C++17','位运算与掩码 & | ^ ~ << >>',['位运算','移位','0xffffffffu','tid & 31','tid >> 5','掩码'],
    'int lane = tid & 31; int warp = tid >> 5; unsigned mask = 0xffffffffu;',
    '直接按二进制位操作整数：& 按位与、| 按位或、^ 异或、~ 按位取反、<< 左移（乘 2^k）、>> 右移（除以 2^k）。',
    'CUDA 极高频写法：tid & 31 等价于 tid % 32（取 Warp 内 0–31 号 lane）；tid >> 5 等价于 tid / 32（取 Warp 编号）；1 << k 生成第 k 位为 1 的掩码；0xffffffffu 是 32 位全 1 活跃掩码。',
    'int lane = threadIdx.x & 31;           // 等价 threadIdx.x % 32\nint warp_id = threadIdx.x >> 5;        // 等价 threadIdx.x / 32\nval += __shfl_xor_sync(0xffffffffu, val, 16);',
    '位运算优先级低于 == 和 !=！判断掩码位必须加括号：if ((flags & MASK) != 0)，切勿写成 flags & MASK != 0。'),
  E('cpp_compound_inc','cpp','C++17','复合赋值与自增 += -= *= |= ++i',['+=','-=','*=','|=','++i','i++','复合赋值'],
    'acc += x[i] * w[i]; mask |= (1u << k); ++i;',
    '把运算与写回合并的简写：a += b 等价于 a = a + b；++i 先自增再返回新值，i++ 先返回旧值再自增。',
    '支持 += -= *= /= %= &= |= ^= <<= >>=；C++ 中遍历迭代器或整数循环习惯写 ++i（对迭代器省一次临时拷贝）。',
    'for (int i = tid; i < n; i += blockDim.x) {\n    sum += x[i];\n}',
    '不要在同一表达式里对同一变量多次自增（如 a[i] = i++），属于未定义行为（UB）。'),
  E('cpp_cmp_logic','cpp','C++17','比较与短路逻辑 == != && || !',['==','!=','&&','||','短路求值'],
    'if (ptr != nullptr && idx < n) { bool is_zero = (lane == 0); }',
    '== 判断相等（单个 = 是赋值！），!= 判断不等；&& 逻辑与、|| 逻辑或均具「短路求值」特性：左侧已能决定真假时右侧根本不执行。',
    '经典防崩溃写法：把空指针检查或边界检查写在 && 左侧（idx < n && a[idx] > 0），越界时右侧不会访存。',
    'if (i < n && mask[i] != 0) { sum += x[i]; }',
    '初学者最容易把 == 误写成 =（if (lane = 0) 会把 0 赋给 lane 并永远为假），建议开启编译器 -Wall 告警。'),
  E('cpp_cast','cpp','C++17','类型转换 static_cast / reinterpret_cast / (float)',['static_cast','reinterpret_cast','强制类型转换','float4'],
    'float ratio = static_cast<float>(hit) / total;\nconst float4* v4 = reinterpret_cast<const float4*>(x);',
    '显式转换数据类型：static_cast 用于数值/安全类型转换；reinterpret_cast 用于按不同内存视图重新解释指针（如把 float* 当成 128-bit float4* 做向量化读写）。',
    'C 风格 (float)x 简短但掩盖风险；工程代码推荐 C++ 具名转换，一眼看出意图。',
    'float avg = static_cast<float>(sum) / count;  // 防止整数除法截断小数\nfloat4 pack = reinterpret_cast<const float4*>(in)[idx];',
    'reinterpret_cast<const float4*>(ptr) 要求 ptr 满足 16 字节内存对齐，未对齐指针直接强转解引用会触发硬件总线错/性能退化！'),
  E('cpp_ptr_arrow','cpp','C++17','指针解引用 *p、取址 &x 与箭头 ptr->m',['->','*p','&x','指针','解引用'],
    'int* p = &x; *p = 10; float v = cfg->threshold;',
    '三个指针核心符号：声明里 T* 是指针类型；表达式里 &x 取变量地址、*p 读写指针指向的对象；ptr->m 等价于 (*ptr).m，访问指针所指结构体的成员。',
    '普通对象或引用用点号 obj.m；指针用箭头 ptr->m；判断空指针统一用 nullptr。',
    'void update(State* st) {\n    if (!st) return;\n    st->count += 1;\n}',
    '解引用空指针或已释放内存的悬垂指针会直接段错误（Segmentation Fault）崩溃。'),
  E('cpp_fixed_int','cpp','C++17','固定位宽类型 size_t / int32_t / uint32_t / int8_t / __half',['size_t','int32_t','uint32_t','int8_t','__half','uint8_t'],
    'int8_t q = ...; uint32_t mask = 0xffffffffu; size_t bytes = n * sizeof(float);',
    '跨平台确定字节数的数值类型：int8_t (1B 有符号量化权重)、uint8_t (1B 无符号)、int32_t/uint32_t (4B)、size_t (无符号字节/长度计数)、__half (CUDA 2B FP16)。',
    '引入 <cstdint> 使用 int8_t/uint32_t；引入 <cuda_fp16.h> 使用 __half 与 __half2（单指令双 FP16 打包）。',
    'size_t bytes = static_cast<size_t>(M) * K * sizeof(int8_t);',
    'size_t 是无符号类型！做减法或倒序循环 for (size_t i = n-1; i >= 0; --i) 会在 0 减 1 时下溢成极大正数导致死循环！'),
  E('cpp_const_ref','cpp','C++17','const T& 只读引用',['const&','const std::vector','引用传参'],
    'float sum(const std::vector<float>& xs)',
    '零拷贝借用调用方的对象且承诺不修改它，是 C++ 传递容器和大结构体的默认首选方式。',
    'const 写在类型前表示通过该引用只读；既能绑定左值变量也能绑定临时右值。',
    'float mean(const std::vector<float>& v) {\n    return v.empty() ? 0.f : std::accumulate(v.begin(), v.end(), 0.f) / v.size();\n}',
    '内置小标量（int/float/指针）直接按值传递更清晰，无需写 const int&。'),
  E('cpp_ref','cpp','C++17','T& 可写引用',['int&','引用','原地修改'],
    'void add_time(int& total, int delta)',
    '为已有对象建立别名，函数内写入会直接修改调用方原对象，且不能为空。',
    '声明时必须绑定到有效对象，之后不能改绑到别的对象；比指针更安全（无空指针风险）。',
    'void scale_inplace(float& x, float k) { x *= k; }',
    '切勿返回局部变量的引用（悬垂引用 UB）；需要「可缺省输出」时才考虑指针 T*。'),
  E('cpp_vector','cpp','C++17','std::vector<T>',['vector','emplace_back','reserve','动态数组'],
    'std::vector<float> buf; buf.reserve(n); buf.push_back(v);',
    '连续内存动态数组，缓存局部性最好，是 C++ 工程里替代裸 new[] 的默认容器。',
    '已知容量时先 reserve(n) 避免多次扩容重分配；.data() 可直接交给 C/CUDA 接口。',
    'std::vector<float> xs;\nxs.reserve(1024);\nxs.emplace_back(3.14f);',
    '扩容会使指向元素的指针、引用和迭代器全部失效！循环中不要长期缓存 &v[i]。'),
  E('cpp_unique_ptr','cpp','C++17','std::unique_ptr<T>',['unique_ptr','make_unique','独占所有权'],
    'auto p = std::make_unique<Engine>(cfg);',
    '独占堆对象所有权的零开销智能指针，离开作用域自动析构释放，禁止拷贝但可 std::move 转移。',
    '优先用 std::make_unique 创建；需要借用给只读函数时传 *p 或 p.get()，不转移所有权。',
    'auto ctx = std::make_unique<Session>(48);\nrun_step(*ctx);  // 借用，不转移所有权',
    '不要对裸指针重复构造两个 unique_ptr，会触发 double free 崩溃。'),
  E('cpp_move','cpp','C++17','std::move',['move','右值转换','移动语义'],
    'dst = std::move(src);',
    '仅在编译期把左值强制转换为右值引用，允许调用移动构造/赋值接管内部资源（如堆指针），避免深拷贝。',
    'std::move 本身不搬运任何字节！真正省拷贝依赖目标类型实现了移动构造/赋值。',
    'std::vector<float> big(100000, 1.f);\nqueue.push_back(std::move(big));  // O(1) 接管指针',
    '对 const 对象 std::move 会悄悄退化为拷贝；函数 return 局部变量时不要画蛇添足写 return std::move(x)（会破坏 NRVO）。'),
  E('cpp_lambda','cpp','C++17','Lambda 表达式',[ '[&]','[=]','lambda','匿名函数' ],
    '[capture](params) -> ret { body }',
    '就地定义匿名函数对象，广泛用于 std::sort、异步回调与算法定制。',
    '[=] 按值捕获外部变量，[&] 按引用捕获；捕获列表只写用到的变量最安全。',
    'std::sort(v.begin(), v.end(), [](float a, float b) { return a > b; });',
    '异步回调若用 [&] 捕获局部变量，原函数返回后回调再触发就是悬垂引用 UB！'),
  E('cpp_constexpr','cpp','C++17','constexpr',['constexpr','编译期常量'],
    'constexpr int kWin = 6; constexpr int bytes = kWin * 48 * 4;',
    '声明变量或函数可在编译期求值，零运行时开销，可用于数组长度与模板实参。',
    'C++17 还支持 if constexpr (...) 在编译期裁剪模板分支，未命中分支无需合法。',
    'constexpr int kDim = 48;\nfloat hidden[kDim]{};',
    'constexpr 函数在传入运行期实参时也会退化为普通运行期函数，并非强制编译期执行。'),
  E('cpp_struct_bind','cpp','C++17','auto [a, b] 结构化绑定',['structured binding','auto [','解包'],
    'for (const auto& [k, v] : table) { ... }',
    'C++17 语法糖，把 pair、tuple 或聚合结构体成员一键拆包成具名变量。',
    '遍历 map/unordered_map 时推荐 const auto& [k, v] 避免每次拷贝 key/value。',
    'auto [min_it, max_it] = std::minmax_element(v.begin(), v.end());',
    '绑定非引用 auto [a, b] 会复制整个底层对象，大对象记得加 & 或 const &。'),
  E('cpp_optional','cpp','C++17','std::optional<T>',['optional','nullopt','可能为空'],
    'std::optional<float> find_peak(const float* x, int n)',
    '在栈上表达「有值或无值」的安全容器，比返回 -1 / NaN 魔数或裸指针清晰得多。',
    '用 if (res) / res.has_value() 判断，res.value_or(0.f) 提供兜底值。',
    'if (auto p = find_peak(a, n); p) use(*p);',
    '未检查直接 *res 访问空 optional 属于未定义行为（.value() 则会抛异常）。'),
  E('cpp_raii','cpp','C++17','RAII 析构清理',['RAII','~','scoped guard','资源管理'],
    'struct StreamGuard { cudaStream_t s; ~StreamGuard(){ cudaStreamDestroy(s); } };',
    '把资源生命周期绑定到栈对象：构造获取、析构释放，任何提前 return 或异常都不会泄漏。',
    '管理独占资源的 RAII 类应禁用拷贝（= delete），按需实现移动构造/赋值。',
    'struct File { FILE* f; ~File(){ if(f) fclose(f); } File(const File&)=delete; };',
    '忘记禁用默认拷贝构造函数会导致两个对象析构时释放同一句柄（double free）。'),

  // ===== CUDA C++ =====
  E('cu_global','cuda','CUDA','__global__ / <<<grid, block>>>',['__global__','kernel launch','核函数'],
    '__global__ void kernel(const float* in, float* out, int n) { ... }\nkernel<<<grid, block, smem, stream>>>(in, out, n);',
    '声明由主机(CPU)发起、在 GPU 设备端并行执行的核函数，返回类型必须是 void。',
    '发射配置 <<<块数, 每块线程数, 动态共享内存字节, CUDA流>>>；核函数发射是异步的。',
    'int block = 128, grid = (n + block - 1) / block;\nscale_kernel<<<grid, block, 0, stream>>>(d_x, n);',
    '核内务必检查 if (idx < n) 防止末尾多余线程越界写显存；发射后若要读回主机需同步。'),
  E('cu_idx','cuda','CUDA','threadIdx / blockIdx / blockDim',['threadIdx','blockIdx','blockDim','线程索引'],
    'int idx = blockIdx.x * blockDim.x + threadIdx.x;',
    '计算当前线程在全局网格中的唯一坐标，用于把并行任务映射到数组元素或通道。',
    'blockIdx 为块号，blockDim 为每块线程数，threadIdx 为块内线程序号（均有 .x/.y/.z）。',
    'int tid = blockIdx.x * blockDim.x + threadIdx.x;\nfor (int i = tid; i < n; i += gridDim.x * blockDim.x) out[i] = in[i];',
    '跨步循环（grid-stride loop）能适配任意 n，即使线程总数少于元素数也不会漏算。'),
  E('cu_shared','cuda','CUDA','__shared__ 共享内存',['__shared__','shared memory','共享内存'],
    '__shared__ float tile[32][33];',
    '位于 SM 片上的高速低延迟内存，同一线程块内所有线程共享，常用于数据复用与块内归约。',
    '带宽远高于全局显存但容量有限（每 SM 通常 48–164 KB）；写入后须 __syncthreads() 才可跨线程读。',
    '__shared__ float smem[70];\nfor (int i = threadIdx.x; i < 70; i += blockDim.x) smem[i] = gmem[i];\n__syncthreads();',
    '32 列共享内存按列访问易发生 32-way bank conflict，常把第二维写成 [33] 错开 bank。'),
  E('cu_sync','cuda','CUDA','__syncthreads()',['__syncthreads','块内同步','屏障'],
    '__syncthreads();',
    '线程块内屏障：确保块内所有线程都到达此处且此前对共享/全局内存的写入彼此可见。',
    '仅同步同一个 block 内的线程，不能跨 block 同步！',
    'smem[tid] = val;\n__syncthreads();\nfloat neighbor = smem[tid ^ 1];',
    '切勿放在条件分支中让部分线程跳过（如 if (tid < 16) __syncthreads()），否则会直接死锁！'),
  E('cu_shfl','cuda','CUDA','__shfl_down_sync',['__shfl_down_sync','warp shuffle','归约'],
    'val += __shfl_down_sync(0xffffffffu, val, offset);',
    '在同一 Warp（32 线程）内直接通过寄存器交换数据，无需共享内存和 __syncthreads()，延迟极低。',
    '第 1 参数是活跃线程掩码（全参与用 0xffffffffu），offset 依次取 16,8,4,2,1（或 4 线程组取 2,1）。',
    'val += __shfl_down_sync(0xffffffffu, val, 2);\nval += __shfl_down_sync(0xffffffffu, val, 1);  // lane 0 拿到 4 线程和',
    '参与 shuffle 的源线程必须处于 mask 且未分歧退出，否则读到未定义值。'),
  E('cu_fmaf','cuda','CUDA','fmaf(a, b, c)',['fmaf','融合乘加','FMA'],
    'float acc = fmaf(x[i], w[i], acc);',
    '单条硬件指令完成 a * b + c 且仅做一次舍入，比分开乘加更快且数值精度更高。',
    '单精度用 fmaf，双精度用 fma；在点积与门控更新 fmaf(z, h - n, n) 中极常见。',
    'acc = fmaf(a[i], b[i], acc);  // 精度与吞吐优于 acc += a[i] * b[i]',
    '需要严格可复现数值时应显式写 fmaf，避免不同编译优化级别自动收缩不一致。'),
  E('cu_event','cuda','CUDA','cudaEventRecord / ElapsedTime',['cudaEvent','cudaEventRecord','GPU计时'],
    'cudaEventRecord(start, stream); ...; cudaEventRecord(stop, stream); cudaEventSynchronize(stop);',
    '在 GPU 流内插入硬件时间戳，精确测量核函数纯设备端执行耗时，不受 CPU 调度噪声影响。',
    '测量前须先做几次热身（warmup）；ElapsedTime 返回毫秒 (ms)。',
    'cudaEventElapsedTime(&ms, start, stop);',
    '忘记 cudaEventSynchronize(stop) 直接调 ElapsedTime 会报 cudaErrorNotReady！'),
  E('cu_graph','cuda','CUDA','CUDA Graph (Capture / Launch)',['cudaStreamBeginCapture','cudaGraphLaunch','CUDAGraph'],
    'cudaStreamBeginCapture(st, ...); /* 多次核发射 */ cudaStreamEndCapture(st, &graph);',
    '将一串小算子核函数录制为静态执行图，推理时单次 Launch 整图，彻底消除频繁 CPU 发射开销。',
    '适用于小模型/端侧高频推理（微秒级核函数链）；要求输入输出显存地址与网格尺寸固定。',
    'cudaGraphLaunch(graphExec, stream);  // 一次提交整条算子链',
    '录制期间不能有 CPU-GPU 同步（如 .item() 或 cudaMemcpy 同步拷回主机），否则捕获失败。'),
  E('cu_device_qual','cuda','CUDA','__device__ / __forceinline__ / __restrict__',['__device__','__host__','__forceinline__','__restrict__'],
    '__device__ __forceinline__ float clip(float x) { ... }\n__global__ void k(const float* __restrict__ in, float* __restrict__ out)',
    'CUDA 常用函数与指针限定符：__device__ 表示仅在 GPU 上可调用的辅助函数；__forceinline__ 强制内联消除函数调用开销；__restrict__ 向编译器承诺指针互不重叠。',
    '__host__ __device__ 可同时在 CPU 和 GPU 编译运行；加了 const float* __restrict__ 后 nvcc 可放心地通过只读数据缓存（LDG）激进优化加载。',
    '__device__ __forceinline__ float silu(float x) { return x / (1.f + expf(-x)); }',
    '如果对实际存在内存重叠的两个输入/输出指针误加 __restrict__，编译器指令重排会导致极其隐蔽的数值错乱！'),
  E('cu_math_fast','cuda','CUDA','fminf / fmaxf / fabsf / expf / rsqrtf',['fminf','fmaxf','fabsf','expf','__expf','rsqrtf','sqrtf'],
    'float y = fminf(fmaxf(x, -1.f), 1.f); float inv = rsqrtf(var + 1e-5f);',
    'CUDA 单精度(FP32)设备端数学函数：末尾带 f 避免退化为 FP64 double；rsqrtf 直接算 1/sqrt(x)（LayerNorm/RMSNorm 标配）；__expf 是更快但精度略低的硬件 SFU 近似指令。',
    '在 __global__/__device__ 内优先写 fminf/fmaxf/fabsf/expf/rsqrtf，而非 C 标准的 std::min/exp（后者常引入双精度转换）。',
    'float inv_std = rsqrtf(var + 1e-5f);  // 单条硬件指令算 1/sqrt(var+eps)\nfloat out = fmaxf(0.f, x);            // ReLU 截断',
    '__expf / __dividef 属于快速近似（--use_fast_math 也会全局开启），精度要求极高的累加或物理守恒验证前需做数值误差对比。'),

  // ===== NumPy / SciPy / Pandas =====
  E('np_where','numpy','NumPy','np.where',['numpy.where','条件选择'],
    'np.where(cond, x_if_true, y_if_false)',
    '向量化三元选择：按条件逐元素从 x 或 y 取值，替代慢速 Python for 循环。',
    '只传 cond 一个参数时返回满足条件的索引元组；传三个参数时自动广播并输出同形数组。',
    'safe_q = np.where(mask > 0, raw_q, 0.0)',
    'x 和 y 两个表达式都会先完整求值再挑选（如除以 0 仍会触发 warning，需先掩码或用 out/where 参数）。'),
  E('np_clip','numpy','NumPy','np.clip',['numpy.clip','区间截断'],
    'np.clip(a, a_min, a_max)',
    '将数组所有元素裁剪到 [a_min, a_max] 范围内，等价于 PyTorch 的 torch.clamp。',
    '可把一端设为 None 表示单边截断；传 out=a 可原地修改省内存。',
    'rain = np.clip(rain, 0.0, None)',
    'NaN 经过 np.clip 仍保持为 NaN，处理缺失观测需先 np.nan_to_num 或掩码。'),
  E('np_nanmean','numpy','NumPy','np.nanmean / np.mean(axis=)',['nanmean','np.mean','axis'],
    'np.nanmean(arr, axis=0, keepdims=False)',
    '忽略 NaN 缺失值计算均值；axis 指定沿哪一维压缩求平均。',
    'axis=0 按列（跨样本/时间）压缩，axis=1 按行（跨特征）压缩；keepdims=True 便于广播减均值。',
    'col_mean = np.nanmean(data, axis=0, keepdims=True)',
    '如果整列全是 NaN 会返回 NaN 并发出 RuntimeWarning，评估指标前需过滤有效掩码。'),
  E('pd_groupby','numpy','Pandas','df.groupby / rolling',['groupby','rolling','分组滚动统计'],
    'df.groupby("basin_id")["flow"].rolling(7).mean()',
    '按站点/类别分组聚合或计算滑动时间窗口统计量（如 7 日滑动平均径流）。',
    'groupby 后常接 .agg({"nse":"mean","rmse":"std"})；rolling(w, min_periods=1) 避免前 w-1 行为 NaN。',
    'summary = df.groupby("method")[["P50", "P95"]].agg(["mean", "std"])',
    'rolling 默认严格要求凑满窗口长度，开头几步会出现 NaN，必要时设 min_periods=1。'),
  E('sp_opt','numpy','SciPy','scipy.optimize.minimize',['minimize','参数率定','优化'],
    'res = minimize(loss_fn, x0, method="L-BFGS-B", bounds=bounds)',
    '数值优化求解器，常用于物理模型参数率定（如 HBV 水文参数）与带边界约束拟合。',
    '有参数上下界优先 L-BFGS-B 或 SLSQP；无梯度/不可微目标可用 Nelder-Mead 或 Powell。',
    'res = minimize(obj, x0=[0.5, 100.0], method="L-BFGS-B", bounds=[(0, 1), (10, 500)])',
    '目标函数量级差异太大易导致早停，建议把各参数缩放到同一量级 [0, 1] 再优化。'),

  // ===== Edge / TensorRT / ONNX =====
  E('edge_ort','edge','TensorRT/ONNX','onnxruntime.InferenceSession',['InferenceSession','ORT','ONNX推理'],
    'sess = ort.InferenceSession("m.onnx", providers=["CUDAExecutionProvider", "CPUExecutionProvider"])',
    '跨平台轻量推理引擎，一份 ONNX 模型即可在 CPU、GPU、Jetson 与树莓派上部署并测时延。',
    '输入需转为 numpy 连续数组并按 input_name 传入字典；可配 SessionOptions 开图优化与线程数。',
    'out = sess.run(None, {"x": x_np.astype(np.float32)})[0]',
    'providers 写错或缺少 CUDA 库时会静默回退到 CPUExecutionProvider，测速前务必打印 sess.get_providers()。'),
  E('edge_int8','edge','TensorRT/ONNX','INT8 对称/非对称量化',['quantize','INT8','scale','zero_point'],
    'q = clamp(round(x / scale) + zp, -128, 127); x_hat = (q - zp) * scale',
    '将 FP32 权重/激活压缩为 8 位整数，减少 4 倍访存带宽并激活端侧 INT8 指令/Tensor Core。',
    '权重常用 per-channel 对称量化（zp=0）；激活需用代表性校准集统计动态范围或做 QAT。',
    'scale = max_abs / 127.0\nq = np.clip(np.round(w / scale), -127, 127).astype(np.int8)',
    '存在离群异常值（outlier）的通道会拉大 scale 导致整体精度崩塌，需逐通道量化或 SmoothQuant。')
]

export function loadCustomSyntax(){
  try{
    const raw=localStorage.getItem(CUSTOM_SYNTAX_KEY)
    const list=raw?JSON.parse(raw):[]
    if(!Array.isArray(list))return []
    return list.filter(x=>x&&typeof x.symbol==='string'&&x.symbol.trim()).map(x=>({
      id:String(x.id||'custom_'+Date.now()),
      category:'custom',
      langLabel:String(x.langLabel||'自定义').slice(0,24),
      symbol:String(x.symbol).trim().slice(0,80),
      aliases:Array.isArray(x.aliases)?x.aliases.map(a=>String(a).trim()).filter(Boolean).slice(0,10):[],
      signature:String(x.signature||x.symbol).trim().slice(0,180),
      meaning:String(x.meaning||'').trim().slice(0,320),
      syntax:String(x.syntax||'').trim().slice(0,320),
      example:String(x.example||'').trim().slice(0,480),
      pitfall:String(x.pitfall||'').trim().slice(0,240)
    })).slice(0,120)
  }catch{return []}
}

export function saveCustomSyntax(list){
  try{localStorage.setItem(CUSTOM_SYNTAX_KEY,JSON.stringify(list))}catch{/* ignore */}
  window.dispatchEvent(new CustomEvent(CUSTOM_SYNTAX_EVENT,{detail:list}))
  return list
}

export function useCustomSyntax(){
  const [items,setItems]=useState(()=>loadCustomSyntax())
  useEffect(()=>{
    const onEv=e=>setItems(Array.isArray(e.detail)?e.detail:loadCustomSyntax())
    const onSt=e=>{if(e.key===CUSTOM_SYNTAX_KEY)setItems(loadCustomSyntax())}
    window.addEventListener(CUSTOM_SYNTAX_EVENT,onEv)
    window.addEventListener('storage',onSt)
    return()=>{
      window.removeEventListener(CUSTOM_SYNTAX_EVENT,onEv)
      window.removeEventListener('storage',onSt)
    }
  },[])
  const normalizeInput=(entry,existingId='')=>({
    id:existingId||('custom_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,5)),
    category:'custom',
    langLabel:String(entry.langLabel||'自定义').trim()||'自定义',
    symbol:String(entry.symbol||'').trim(),
    aliases:Array.isArray(entry.aliases)?entry.aliases.map(s=>String(s).trim()).filter(Boolean):String(entry.aliases||'').split(/[,，\s]+/).map(s=>s.trim()).filter(Boolean),
    signature:String(entry.signature||entry.symbol||'').trim(),
    meaning:String(entry.meaning||'').trim(),
    syntax:String(entry.syntax||'').trim(),
    example:String(entry.example||'').trim(),
    pitfall:String(entry.pitfall||'').trim()
  })
  const addEntry=entry=>{
    const item=normalizeInput(entry)
    if(!item.symbol||!item.meaning)return null
    const next=[item,...items]
    setItems(saveCustomSyntax(next))
    return item
  }
  const updateEntry=(id,patch)=>{
    const cur=items.find(x=>x.id===id)
    if(!cur)return null
    const updated=normalizeInput({...cur,...patch},id)
    if(!updated.symbol||!updated.meaning)return null
    const next=items.map(x=>x.id===id?updated:x)
    setItems(saveCustomSyntax(next))
    return updated
  }
  const importEntries=raw=>{
    const arr=Array.isArray(raw)?raw:JSON.parse(String(raw||'[]'))
    if(!Array.isArray(arr))throw Error('JSON 格式需为词条数组')
    const valid=arr.map(x=>normalizeInput(x)).filter(x=>x.symbol&&x.meaning)
    if(!valid.length)throw Error('未识别到有效词条（至少包含 symbol 与 meaning）')
    const seen=new Set(items.map(x=>x.symbol.toLowerCase()))
    const merged=[...valid.filter(v=>!seen.has(v.symbol.toLowerCase())),...items].slice(0,200)
    setItems(saveCustomSyntax(merged))
    return valid.length
  }
  const removeEntry=id=>setItems(saveCustomSyntax(items.filter(x=>x.id!==id)))
  return {items,addEntry,updateEntry,importEntries,removeEntry}
}

/**
 * Extract a structured syntax-catalog draft from a selected code snippet + AI mentor reply,
 * enabling 1-click "Save to Syntax Catalog" right after asking the mentor.
 */
export function draftSyntaxFromReply(selectedCode='',replyText='',langHint=''){
  const cleanSel=String(selectedCode||'').trim().replace(/\s+/g,' ').slice(0,72)
  const text=String(replyText||'').trim()
  const codeBlock=text.match(/```[\w+-]*\n([\s\S]*?)```/)?.[1]?.trim()||''
  const firstInline=text.match(/`([^`\n]{2,48})`/)?.[1]?.trim()||''
  const plainLines=text.replace(/```[\s\S]*?```/g,'').split(/\r?\n/).map(l=>l.replace(/^[\s#>*\-•\d.]+/,'').trim()).filter(l=>l.length>=6)
  const meaning=(plainLines.find(l=>!/^(?:是什么|基本语法|怎么用|示例)/.test(l))||plainLines[0]||'').replace(/\*\*/g,'').slice(0,220)
  const pitLine=plainLines.find(l=>/坑|注意|陷阱|不要|切勿|避免|容易错/.test(l))||''
  const guessLang=()=>/python|torch|nn\.|np\./i.test(langHint+' '+cleanSel)?'PyTorch/Python':/cuda|__global__|__device__|__shfl|threadIdx|blockIdx/i.test(langHint+' '+cleanSel)?'CUDA':/cpp|c\+\+/i.test(langHint)?'C++17':'C++ / CUDA'
  return {
    langLabel:guessLang(),
    symbol:cleanSel||firstInline||'新语法写法',
    signature:cleanSel||firstInline||'',
    meaning:meaning||'（补充一句话作用说明）',
    example:codeBlock.slice(0,380),
    pitfall:pitLine.replace(/\*\*/g,'').slice(0,180)
  }
}

// Syntactic pattern detectors so real code expressions like `lane==0?w[SEQ_BH+row]:0.f;`
// match operator & literal idioms immediately even when written without spaces.
const PATTERN_RULES=[
  {id:'cpp_ternary',re:/\?[^?:;]+:/,score:98},
  {id:'cpp_float_literal',re:/(?:\b\d+\.\d*[fF]\b|\b\.\d+[fF]\b|\b\d+[eE][+-]?\d+[fF]\b)/,score:96},
  {id:'cu_global',re:/<<<[^>]+>>>/,score:98},
  {id:'cu_device_qual',re:/\b(?:__device__|__host__|__forceinline__|__restrict__)\b/,score:96},
  {id:'cu_math_fast',re:/\b(?:fminf|fmaxf|fabsf|expf|__expf|rsqrtf|sqrtf)\b/,score:96},
  {id:'cpp_flat_index',re:/[A-Za-z_]\w*\s*\[[^\]]*[+*][^\]]*\]/,score:92},
  {id:'cpp_bitwise',re:/\b0x[0-9a-fA-F]+[uUlL]*\b|(?:<<|>>|\s&\s|\s\|\s|\^)/,score:92},
  {id:'cpp_cast',re:/\b(?:static_cast|reinterpret_cast|const_cast)\b|\(\s*(?:float|double|int|unsigned|size_t|int\d+_t|uint\d+_t)\s*\*?\s*\)/,score:92},
  {id:'cpp_ptr_arrow',re:/->/,score:90},
  {id:'cpp_compound_inc',re:/[+\-*/%&|^]=|\+\+|--/,score:88},
  {id:'cpp_cmp_logic',re:/(?<![=!<>])==(?!=)|!=|&&|\|\|/,score:86},
  {id:'cpp_fixed_int',re:/\b(?:size_t|int8_t|uint8_t|int16_t|uint16_t|int32_t|uint32_t|int64_t|uint64_t|__half|__half2)\b/,score:93},
  {id:'py_ternary',re:/\bif\b.+\belse\b/,score:94},
  {id:'py_fstring',re:/\bf["'][^"']*\{[^}]+\}/,score:94},
  {id:'py_slice',re:/\[[^\]]*:[^\]]*\]/,score:91}
]

const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,'')

function bigrams(str){
  const s=norm(str)
  if(s.length<2)return new Set(s?[s]:[])
  const out=new Set()
  for(let i=0;i<s.length-1;i++)out.add(s.slice(i,i+2))
  return out
}

function diceSim(a,b){
  const sa=bigrams(a),sb=bigrams(b)
  if(!sa.size||!sb.size)return 0
  let hit=0
  for(const g of sa)if(sb.has(g))hit++
  return (2*hit)/(sa.size+sb.size)
}

function extractCandidates(raw){
  const text=String(raw||'').trim().slice(0,220)
  if(!text)return []
  const set=new Set()
  const clean=text.replace(/["'`]/g,' ')
  set.add(clean.trim())
  // Qualified names like torch.nn.Softplus, nn.Softplus, std::vector, F.kl_div, np.where, x.permute
  const qualified=clean.match(/(?:[A-Za-z_]\w*(?:\.|::))+[A-Za-z_]\w*/g)||[]
  for(const q of qualified){
    set.add(q)
    const parts=q.split(/\.|::/)
    if(parts.length>=2){
      set.add(parts.slice(-2).join(q.includes('::')?'::':'.'))
      const tail=parts[parts.length-1]
      if(tail.length>=3)set.add(tail)
    }
  }
  // Standalone identifiers & decorators & C++ patterns
  const ids=clean.match(/@[A-Za-z_]\w*|__[A-Za-z_]\w*|[A-Za-z_]\w{2,}|const\s+[\w:<>]+\s*&|auto\s*\[/g)||[]
  for(const t of ids)set.add(t.trim())
  return [...set].filter(Boolean).slice(0,20)
}

function langMatchBonus(entry,langHint){
  const h=String(langHint||'').toLowerCase()
  if(!h)return 0
  if(h==='python'&&(entry.category==='pytorch'||entry.category==='python'||entry.category==='numpy'))return 6
  if((h==='cpp'||h==='cuda')&&(entry.category==='cpp'||entry.category==='cuda'))return 6
  return 0
}

export function fuzzyLookupSyntax(rawText,{category='all',langHint='',customEntries=[],limit=6}={}){
  const all=[...(customEntries||[]),...DEFAULT_SYNTAX_CATALOG].filter(e=>category==='all'||e.category===category)
  const raw=String(rawText||'').trim()
  if(!raw)return {best:null,hits:all.slice(0,limit)}

  const qNorm=norm(raw)
  const candidates=extractCandidates(raw).map(norm).filter(Boolean)
  const patternBoosts=new Map()
  for(const rule of PATTERN_RULES){
    if(rule.re.test(raw))patternBoosts.set(rule.id,Math.max(patternBoosts.get(rule.id)||0,rule.score))
  }

  const scored=[]
  for(const entry of all){
    const keys=[entry.symbol,...(entry.aliases||[])].map(norm).filter(Boolean)
    const sig=norm(entry.signature)
    const meaning=norm(entry.meaning+' '+entry.syntax)
    let bestScore=patternBoosts.get(entry.id)||0

    for(const k of keys){
      if(qNorm===k)bestScore=Math.max(bestScore,100)
      for(const c of candidates){
        if(c===k)bestScore=Math.max(bestScore,96)
        else if(k.endsWith('.'+c)||k.endsWith('::'+c))bestScore=Math.max(bestScore,90)
        else if(c.length>=4&&k.includes(c))bestScore=Math.max(bestScore,76)
        else if(k.length>=4&&c.includes(k))bestScore=Math.max(bestScore,80)
        else if(c.length>=4&&k.length>=4){
          const sim=diceSim(c,k)
          if(sim>=0.52)bestScore=Math.max(bestScore,Math.round(sim*82))
        }
      }
      if(qNorm.length>=3&&k.includes(qNorm))bestScore=Math.max(bestScore,74)
      if(k.length>=4&&qNorm.includes(k))bestScore=Math.max(bestScore,84)
    }

    if(qNorm.length>=3&&sig.includes(qNorm))bestScore=Math.max(bestScore,64)
    if(qNorm.length>=3&&meaning.includes(qNorm))bestScore=Math.max(bestScore,56)
    if(bestScore===0&&qNorm.length>=3){
      const sim=diceSim(qNorm,keys[0]||sig)
      if(sim>=0.48)bestScore=Math.round(sim*72)
    }

    if(bestScore>0){
      scored.push({...entry,score:bestScore+langMatchBonus(entry,langHint)})
    }
  }

  scored.sort((a,b)=>b.score-a.score)
  const hits=scored.slice(0,limit)
  const top=hits[0]||null
  return {best:top&&top.score>=54?top:null,hits}
}
