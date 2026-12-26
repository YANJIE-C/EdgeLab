// These functions form one portable project in examples/edge_starter.
// Starters intentionally include a small, observable mistake or a missing line.
export const units=[
  {
    context:'脚手架把一项任务拆成可复用的文件和调用步骤。把读数整理成模型输入放在 data.py，训练和验证都调用它。两处各写一次，日后改了列顺序就容易不一致。',caller:'run.py',call:'features = pack(x, mask)',
    id:'pack',file:'data.py',title:'保留缺失信息',tag:'张量与掩码',minutes:25,
    question:'读数是零，还是传感器失联了？',
    why:'如果只把缺失值填成零，模型就分不清这两种情况。给每条观测另附两个标记，保留它当时能看到什么。适合输入通道固定、每次可见情况不同的场景。',
    task:'先点「运行测试」，看看哪条读数没有被隐藏。再修改第 2 行，让失联那一路的值变成 0，保留在线的读数。',
    contract:'x 和 mask 都是两列的张量，每行是同一时刻的 A、B。返回四列，依次是 A 值、B 值、A 标记、B 标记。',
    starter:`def pack(x, mask):
    visible = x  # 现在丢失的信号还在
    return torch.cat([visible, mask], dim=1)
`,
    terms:[
      ['def pack(x, mask):','定义一个叫 pack 的函数。调用时，两个参数分别接收读数表和标记表。冒号下面缩进四个空格。'],
      ['x 和 mask','练习已导入 torch，也准备好了两个张量。这里的张量像数字表，标记表也叫掩码。1 表示在线，0 表示失联。'],
      ['visible = …','等号把右侧算出的结果命名为 visible。直接写 x 会原样保留失联前的旧读数。你也可以给结果起别的名字。'],
      ['return torch.cat([…], dim=1)','方括号把要拼的两张表装在一起。dim 从 0 数，沿第 1 维向右拼，行数不变。return 把新表交还给调用者。'],
    ],
    hints:['先看一格。标记为 0 时要清零，为 1 时要保留原数。哪种运算能同时做到？','两张同形状的表用 * 会逐格相乘。把运算结果起个名字，再把它和标记表向右拼在一起。','先写 kept = x * mask，再写 return torch.cat([kept, mask], dim=1)。如果沿用起始代码的 visible，两处变量名要一致。'],
    boundary:'两路都失联时，四个零仍能送进模型，但这条记录没有观测证据。可以等待下一条或拒答。示例只处理有限数值，NaN（无效数字）乘零仍是 NaN，实际项目要先清理。',
    transfer:'同样是 0，为什么一定要多给模型一个标记？如果从两路变成三路，输出一行要放几列，顺序怎样？',
  },
  {
    context:'signals 一次返回读数、标记、标签。星号把三个值依次交给 batches。训练循环每次取出一个批次，再把读数和标记传给 pack。',caller:'train.py',call:'data = batches(*signals(256, seed), size=16)',
    id:'batches',file:'data.py',title:'把样本分成批',tag:'Dataset · DataLoader',minutes:10,
    question:'打乱数据后，标签还跟得上吗？',
    why:'同一时刻的读数、标记和标签必须一起移动。先让数据集按下标取出三者，再让加载器决定抽取顺序和每次取多少条。',
    task:'把三份张量交给 TensorDataset。训练时打开打乱，按 size 分批，保留最后一个不满的批次。',
    contract:'5 条记录，size 为 2，应该依次交出 2、2、1 条。',
    starter:`def batches(x, mask, y, size):
    dataset = ...
    return DataLoader(dataset, batch_size=size, shuffle=False)
`,
    terms:[['TensorDataset','同一行号同时索引传进去的每个张量，要求第 0 维长度相同。'],['DataLoader','循环一次返回一批数据。batch_size 是每批条数，shuffle 会改变每轮遍历的抽取顺序。'],['关键字参数','batch_size=size 左边是接口规定的参数名，右边是本函数收到的变量。']],
    hints:['先把三个字段放进同一个数据集，不要分别打乱。','TensorDataset 按位置接收 x、mask 和 y。训练用 shuffle=True。','dataset = TensorDataset(x, mask, y)。接着把加载器的 shuffle 改为 True，保留默认的 drop_last=False。'],
    boundary:'有时间关系的窗口应先按主体或时间划分训练和验证集合。需要顺序状态的流式任务不应随意重排时间。',
    transfer:'最后一批只有一条时，为什么不能用固定的批大小去 reshape？',
  },
  {
    context:'TinyNet 在初始化时只搭一次网络，把它保存到 self.layers。每次前向都复用这组参数。若每次前向重新搭层，就无法保留刚学到的权重。',caller:'model.py',call:'self.layers = build_layers()',
    id:'build_layers',file:'model.py',title:'搭出分类器',tag:'nn.Module · Sequential',minutes:12,
    question:'为什么第一层要接收四个数？',
    why:'前一步给每条记录留下四列特征。线性层负责混合特征，ReLU 允许模型表示非线性关系，最后一层输出两个类别的原始分数。',
    task:'补上激活函数和第二个线性层。每条样本从 4 列变 8 列，最后给出 2 个分数。',
    contract:'一次处理 N 条，输入 [N, 4] → 隐藏 [N, 8] → 分数 [N, 2]。两个线性层都带偏置。',
    starter:`def build_layers():
    return nn.Sequential(
        nn.Linear(4, 8),
        ...,
        ...,
    )
`,
    terms:[['nn.Module','可训练模块的基类。完整工程中的 TinyNet 用 self.layers 保存子模块，参数会被自动登记。'],['nn.Sequential','让前一层的输出变成下一层的输入。TinyNet 的 forward 方法调用这条顺序链。'],['nn.Linear','括号内先写输入列数，再写输出列数。Linear(4, 8) 包含 32 个权重和 8 个偏置。']],
    hints:['ReLU 不改变张量形状。看最后一层应该接多少列、出多少列。','nn.ReLU() 放在两个 Linear 之间。交叉熵要用原始分数，最后保留线性层。','把两个占位符依次改成 nn.ReLU() 和 nn.Linear(8, 2)。参数数目是 (4+1)×8 + (8+1)×2。'],
    boundary:'有多路分支、循环状态或残差连接时，通常在 nn.Module.forward 里明确写出数据流。只看参数个数无法推断部署延迟。',
    transfer:'输入增加一路传感器和一个标记，第一层的形状和旧权重会发生什么变化？',
  },
  {
    context:'外面的 fit 负责多轮遍历和同一个优化器的生命周期。这个函数只负责一批。单批损失是均值，乘本批样本数再累加，最后才能算整轮平均值。',caller:'train.py',call:'total += train_step(net, opt, pack(x, mask), y) * len(y)',
    id:'train_step',file:'train.py',title:'让权重更新一次',tag:'梯度与优化器',minutes:15,
    question:'算出了损失，为什么模型还没学到？',
    why:'前向计算给出预测，损失衡量差距，反向传播求梯度，优化器才会修改参数。每个批次都独立更新时，先清掉上次的梯度。',
    task:'补齐清梯度、反向传播和参数更新。测试会连续训练两批，检查每次更新后的权重。',
    contract:'labels 给本批每条样本一个类别编号。函数返回一个 Python 浮点数，供每轮汇总。',
    starter:`def train_step(net, opt, features, labels):
    ...
    scores = net(features)
    loss = F.cross_entropy(scores, labels)
    ...
    ...
    return loss.item()
`,
    terms:[['net(features)','模型是可调用对象。PyTorch 经由模块入口运行 forward。'],['F.cross_entropy','比较两个类别的原始分数与整数标签。这里不用提前算 Softmax。'],['loss.item()','从只有一个元素的张量取出数值。GPU 上可能触发同步，测速时应明确计时边界。']],
    hints:['先处理旧梯度。损失属于张量，修改权重则由 opt 负责。','在求损失之前调用 opt.zero_grad()。先计算梯度再使用梯度。','依次写 opt.zero_grad()、loss.backward()、opt.step()，每一行都保留函数体缩进。'],
    boundary:'刻意做梯度累积时会跨多个小批次保留梯度。这个练习约定每个批次更新一次。',
    transfer:'如果忘记清梯度，只跑第一批为什么可能看不出来？',
  },
  {
    context:'先用训练结束时的模型预测，再对读回权重后的新模型做同样的预测。两份输出要相符，才能把后续差异归到导出或推理这一步。',caller:'run.py',call:'replay = predict(restored, features)',
    id:'predict',file:'deploy.py',title:'切换到推理',tag:'eval · inference_mode',minutes:8,
    question:'加载了同一份权重，为什么预测还在变？',
    why:'某些层在训练和评估时行为不同。评估模式决定层怎样工作，推理上下文决定是否记录求导信息。这两个开关彼此独立。',
    task:'补上缺少的模式切换。测试会临时加入 Dropout，让这个差别看得见。看完整工程时再找出权重保存和恢复各在哪一行。',
    contract:'相同输入得到稳定的输出，且输出不需要梯度。',
    starter:`def predict(net, features):
    # 写下模型模式切换
    with torch.inference_mode():
        return net(features)
`,
    terms:[['net.eval()','把模块和子模块设为评估模式。Dropout 在评估时不再随机丢弃元素。'],['with','缩进范围内临时改变上下文。离开后恢复原来的梯度设置，eval 状态则继续保留。'],['state_dict','训练后保存参数和持久缓冲区。新建相同结构的网络，用 load_state_dict 恢复，再进入评估模式。']],
    hints:['只关闭求导，Dropout 仍可能处于训练状态。','模型对象名为 net，评估模式方法为 eval。','把注释换成 net.eval()。保留下方的推理上下文和缩进。'],
    boundary:'需要继续做梯度计算或解释预测时，应根据用途选择梯度模式。重启训练时要调用 train()。',
    transfer:'如果模型里没有 Dropout 和 BatchNorm，为什么仍值得保留评估模式切换？',
  },
  {
    context:'程序只在导出阶段写一次模型文件。以后每次请求都能复用同一份模型和会话。把导出混进每次推理，会把准备时间算成服务时间。',caller:'run.py',call:'export_onnx(restored, sample, onnx_path)',
    id:'export_onnx',file:'deploy.py',title:'导出可交付模型',tag:'ONNX · torch.export',minutes:12,
    question:'训练用的 Python 模型怎样交给另一套运行时？',
    why:'ONNX 记录计算图、算子和权重。先约定输入名、输出名和形状，可以把模型转换与板端程序分开排查。',
    task:'给出模型、只含一个样例的元组和输出路径。核对名称，显式使用基于 torch.export 的导出器。',
    contract:'FP32、固定 batch=1。输入 features [1, 4]，输出 scores [1, 2]。',
    starter:`def export_onnx(net, sample, path):
    net.eval()
    torch.onnx.export(
        net, ..., path,
        input_names=["features"], output_names=["scores"],
        dynamo=True, external_data=False,
    )
`,
    terms:[['(sample,)','末尾逗号表示只有一个元素的元组。单独的括号只是表达式分组。'],['dynamo=True','选用基于 torch.export 的 ONNX 导出路径。运行时和目标设备仍需支持生成的算子。'],['external_data=False','此处小模型把权重装进同一个 ONNX 文件，方便检查和交付。']],
    hints:['模型这里只有一个位置参数。把它封装为 Python 元组。','单个元素后面的逗号很重要。文件路径已由练习提供。','用 (sample,) 替换占位符，保留它后面的参数分隔逗号。'],
    boundary:'只导出静态 batch=1。更换批大小需要重新导出或明确动态维度。模型越大越需要评估外置权重和运行时兼容性。',
    transfer:'当输出的类别次序变了，图检查通过能否证明语义仍然正确？',
  },
  {
    context:'逐行调用同一个推理会话。row[None] 在前面补一维，把四个数变成一行四列。把返回的每行分数拼在一起，才能与原模型逐条比较。',caller:'run.py',call:'actual = np.concatenate([infer(session, row[None]) for row in features])',
    id:'infer',file:'deploy.py',title:'核对两个后端',tag:'ONNX Runtime',minutes:10,
    question:'转换成功后，怎么证明答案没变？',
    why:'给两个后端同一行特征，先核对分数，再核对类别。只比最终标签可能掩盖分数漂移，尤其是接近决策边界的样本。',
    task:'把 CPU 张量转换成 NumPy 数组，按名称喂给 session。取出第一个输出数组，保留批次维度。',
    contract:'输入字典键为 features，请求输出 scores。返回形状 [1, 2] 的数组。',
    starter:`def infer(session, features):
    inputs = {"features": ...}
    return session.run(["scores"], inputs)
`,
    terms:[['session','加载好的 ONNX Runtime 推理会话。项目创建会话一次，多次复用。'],['字典','花括号内左边是模型输入名，右边是实际的数组。名字与数据必须同时对上。'],['[0]','run 返回输出列表。第一次索引取出第一个输出，第二次索引才会取出这个输出中的第一条样本。']],
    hints:['先检查输入数据类型。这里拿到的张量在 CPU 上且不需要梯度。','features.numpy() 返回 NumPy 数组。run 会把不同的输出放在列表里。','以 features.numpy() 替换占位符，在 session.run(["scores"], inputs) 后加 [0]。'],
    boundary:'练习比较固定小样本。正式部署还要分别覆盖各缺失组合、极值、目标硬件和真实预处理。',
    transfer:'最大误差很小却出现类别翻转时，你会先检查哪两项分数？',
  },
  {
    context:'benchmark 只负责为每次请求计时，循环结束后才做统计。这样不会把排序、打印和写文件的成本算进模型延迟。',caller:'bench.py',call:'p50, p95 = percentiles(samples)',
    id:'percentiles',file:'bench.py',title:'读懂尾延迟',tag:'预热 · P50 · P95',minutes:10,
    question:'平均一次耗时，就是 P50 吗？',
    why:'平均值容易受慢请求影响。中位数描述典型请求，P95 用于观察较慢的一端。要算分位数，先保留每次独立调用的样本。',
    task:'一次返回 P50 和 P95。先试一组含慢请求的数据，观察均值和分位数怎样分开。',
    contract:'输入是毫秒列表，按 NumPy 默认线性插值返回两个数。',
    starter:`def percentiles(samples):
    return np.mean(samples)
`,
    terms:[['np.percentile','第一个参数给全部样本，第二个参数给百分位序列。例如 [25, 75] 表示上下四分位。'],['线性插值','排序后，按 (n−1)×p 确定从 0 开始的位置。在相邻两个样本间插值，结果可能不是任何一次实际耗时。'],['预热','先运行若干次把初次初始化成本分开。冷启动也是需求时，另开一项记录。']],
    hints:['总耗时除以次数只能得到平均值。先换掉 mean。','要两个百分位，一起放进列表。percentile 接收 0 到 100 之间的值。','写 return np.percentile(samples, [50, 95])。再看同一组数据的平均值。'],
    boundary:'CPU 示例记录同步调用。GPU 异步提交要区分主机计时和设备事件，不能直接照搬。五条样本只用于手算。',
    transfer:'只有一次 200 轮的总耗时，可以恢复原来 200 次的 P95 吗？',
  },
]
