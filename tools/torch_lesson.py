"""Run limited, editable Python exercises. No evaluation of arbitrary user code.

The exercise editor understands small function bodies. Resolve each supported
operation explicitly against objects created here. The unrestricted project
is a separate download that the learner can run in their own Python process.
"""
import ast
import base64
import contextlib
import io
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import zipfile

KIT = Path(__file__).resolve().parents[1] / "examples" / "edge_starter"
UNITS = {
    "pack": ("data.py", "x mask"),
    "batches": ("data.py", "x mask y size"),
    "build_layers": ("model.py", ""),
    "train_step": ("train.py", "net opt features labels"),
    "predict": ("deploy.py", "net features"),
    "export_onnx": ("deploy.py", "net sample path"),
    "infer": ("deploy.py", "session features"),
    "percentiles": ("bench.py", "samples"),
}
CALLS = {
    "pack": {"torch.cat", "torch.concat", "torch.stack", "torch.mul"},
    "batches": {"TensorDataset", "DataLoader"},
    "build_layers": {"nn.Sequential", "nn.Linear", "nn.ReLU", "nn.Softmax"},
    "train_step": {"net.train", "net", "F.cross_entropy", "opt.zero_grad", "opt.step", "backward", "item"},
    "predict": {"net", "net.eval", "net.train", "torch.no_grad", "torch.inference_mode"},
    "export_onnx": {"net.eval", "torch.onnx.export"},
    "infer": {"session.run", "numpy", "detach", "cpu"},
    "percentiles": {"np.percentile", "np.quantile", "np.mean", "np.median"},
}
TIPS = {
    "pack": "每行保留两路观测值，再把两个可见标记放到同一行的末尾。用 dim=1 沿列拼接。",
    "batches": "先将 x、mask、y 按行组成一个数据集，再让 DataLoader 负责打乱和分批。保留最后一小批。",
    "build_layers": "先把四列映射到八列，接 ReLU，再输出两个原始分数。检查相邻层的维度。",
    "train_step": "每批先清梯度，再前向、求交叉熵、反向、更新。返回损失的 Python 数值。",
    "predict": "先切换到 eval()，再在 inference_mode() 的缩进块里调用模型。两者作用不同。",
    "export_onnx": "切到评估模式。训练好的 net、单元素元组 (sample,) 和指定的 path 依次传给导出器。",
    "infer": "核对输入键 features、输出名 scores。CPU 浮点张量转为 NumPy 数组，取第一个输出。",
    "percentiles": "传入每次调用的耗时。np.percentile 的百分位参数在 0 到 100 之间。",
}


class Guide(Exception):
    def __init__(self, message, line=1, **info):
        self.detail = {"ok": False, "message": message, "line": line, **info}


def require(condition, message, line=1, **info):
    if not condition:
        raise Guide(message, line, **info)


def call_name(node):
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        if node.attr in {"backward", "item", "numpy", "cpu", "detach"}:
            return node.attr
        return call_name(node.value) + "." + node.attr
    return "?"


def parse(unit, code):
    require(unit in UNITS and isinstance(code, str) and 0 < len(code.strip()) <= 4000, "先写下函数头和第一条语句，最多 4000 字符。")
    try:
        tree = ast.parse(code)
    except SyntaxError as err:
        if "indented" in err.msg or isinstance(err, IndentationError):
            message = "检查缩进。def 和 with 下面通常多缩进四个空格。"
        elif ":" in err.msg:
            message = "检查 def 或 with 的行尾是否有冒号。"
        else:
            message = "Python 暂时读不懂这里。先检查上一行的括号、逗号和缩进。"
        raise Guide(message, err.lineno or 1, raw=err.msg, column=err.offset or 1) from err
    args = UNITS[unit][1].split()
    signature = f"def {unit}({', '.join(args)}):"
    require(len(tree.body) == 1 and isinstance(tree.body[0], ast.FunctionDef),
            f"这里只写一个函数。导入语句已经在文件里，第一行用 {signature}")
    fn = tree.body[0]
    a = fn.args
    require(fn.name == unit and [x.arg for x in a.args] == args and not
            (a.defaults or a.kwonlyargs or a.posonlyargs or a.vararg or a.kwarg or
             fn.decorator_list or fn.returns or getattr(fn, "type_params", []) or any(x.annotation for x in a.args)),
            f"保留练习约定的函数签名 {signature}", fn.lineno)
    nodes = list(ast.walk(fn))
    require(len(nodes) <= 150, "这一步只需要写一个短函数。较长的自由方案可下载工程后在本机测试。")
    allowed = (ast.FunctionDef, ast.arguments, ast.arg, ast.Return, ast.Assign, ast.Expr, ast.Name,
               ast.Load, ast.Store, ast.BinOp, ast.Mult, ast.Add, ast.Call, ast.Attribute, ast.keyword,
               ast.List, ast.Tuple, ast.Dict, ast.Constant, ast.Subscript, ast.With, ast.withitem,
               ast.UnaryOp, ast.USub)
    for n in nodes:
        line = getattr(n, "lineno", 1)
        if isinstance(n, ast.Pass) or (isinstance(n, ast.Constant) and n.value is Ellipsis):
            raise Guide("这里还留着占位符。先把这一处换成你的第一行实现。", line)
        if unit == "pack" and isinstance(n, (ast.If, ast.IfExp)):
            raise Guide("if 要求一个真假值。这里的 mask 有多行多列，每个位置都有自己的开关。想想怎样用 0 和 1 逐格控制读数。", line)
        require(isinstance(n, allowed) and (not isinstance(n, ast.FunctionDef) or n is fn),
                "练习区只支持本节的短函数和列出的 API。自由写法可以在下载的工程里运行。", line)
        if isinstance(n, ast.Call):
            name = call_name(n.func)
            if unit == "pack" and name == "torch.where":
                raise Guide("PyTorch 支持 torch.where 按条件选值。本练习区只检查有限数值上的乘法与拼接。可在下载的工程中验证 where 写法。", line)
            require(name in CALLS[unit], f"这节的可用调用里没有 {name[:38]}。检查对象、函数名和括号。", line)
            require(all(k.arg for k in n.keywords) and len({k.arg for k in n.keywords}) == len(n.keywords),
                    "每个参数只写一次，直接传值。", line)
        elif isinstance(n, ast.Assign):
            require(len(n.targets) == 1 and isinstance(n.targets[0], ast.Name) and
                    n.targets[0].id not in {"torch", "np", "nn", "F", "TensorDataset", "DataLoader", "net", "opt", "session", "path"},
                    "用新的局部变量接住结果。", line)
        elif isinstance(n, ast.Constant):
            v = n.value
            require(v is None or type(v) is bool or
                    (type(v) in (float, int) and 0 <= v <= 256) or (isinstance(v, str) and len(v) <= 60),
                    "练习使用小常数和简短名称。", line)
        elif isinstance(n, ast.Dict):
            require(all(isinstance(k, ast.Constant) and type(k.value) is str for k in n.keys),
                    "输入字典以字符串作为键。", line)
        elif isinstance(n, ast.Subscript):
            require(isinstance(n.slice, ast.Constant) and n.slice.value == 0, "这里只有一个输出，请取下标 0。", line)
        elif isinstance(n, ast.With):
            require(unit == "predict" and len(n.items) == 1 and n.items[0].optional_vars is None
                    and isinstance(n.items[0].context_expr, ast.Call) and not n.items[0].context_expr.args
                    and not n.items[0].context_expr.keywords and call_name(n.items[0].context_expr.func) in
                    {"torch.no_grad", "torch.inference_mode"}, "用 with torch.inference_mode(): 包住前向调用。", line)
    return fn


class Exercise:
    """Tiny value interpreter. Only the operations registered in invoke are available."""
    def __init__(self, name, code):
        self.name = name
        self.fn = parse(name, code)
        self.line = 1

    def __call__(self, *values, **kwargs):
        self.env = dict(zip(UNITS[self.name][1].split(), values), **kwargs)
        self.events = []
        self.assignments = {}
        self.joins = []
        try:
            return self.block(self.fn.body)[1]
        except Guide:
            raise
        except (Exception, RecursionError) as err:
            raise Guide(TIPS[self.name], self.line, raw=type(err).__name__) from err

    def block(self, body):
        for s in body:
            self.line = s.lineno
            if isinstance(s, ast.Return):
                return True, self.value(s.value)
            if isinstance(s, ast.Assign):
                self.env[s.targets[0].id] = self.value(s.value)
                self.assignments[s.targets[0].id] = s.lineno
            elif isinstance(s, ast.Expr):
                self.value(s.value)
            elif isinstance(s, ast.With):
                context = call_name(s.items[0].context_expr.func)
                with (torch.inference_mode() if context == "torch.inference_mode" else torch.no_grad()):
                    returned, value = self.block(s.body)
                if returned:
                    return True, value
        return False, None

    def value(self, expr):
        ev = self.value
        if expr is None:
            return None
        self.line = expr.lineno
        if isinstance(expr, ast.Name):
            require(expr.id in self.env, f"找不到 {expr.id}。先定义变量，再核对形参名和大小写。", self.line)
            return self.env[expr.id]
        if isinstance(expr, ast.Constant):
            return expr.value
        if isinstance(expr, ast.UnaryOp) and isinstance(expr.operand, ast.Constant) and expr.operand.value == 1:
            return -1
        if isinstance(expr, ast.List):
            return [ev(v) for v in expr.elts]
        if isinstance(expr, ast.Tuple):
            return tuple(ev(v) for v in expr.elts)
        if isinstance(expr, ast.Dict):
            return {k.value: ev(v) for k, v in zip(expr.keys, expr.values)}
        if isinstance(expr, ast.Subscript):
            value = ev(expr.value)
            require(isinstance(value, (tuple, list, np.ndarray, torch.Tensor)), TIPS[self.name], self.line)
            return value[0]
        if isinstance(expr, ast.BinOp):
            a, b = ev(expr.left), ev(expr.right)
            if self.name == "pack" and torch.is_tensor(a) != torch.is_tensor(b):
                scalar = b if torch.is_tensor(a) else a
                if isinstance(expr.op, ast.Mult) and type(scalar) in (int, float) and scalar == 0:
                    raise Guide("乘以同一个 0 会把在线的读数也清空。第一行 A 应保留 3，只有 B 要变 0。哪张表能为每格提供不同的开关？", expr.lineno)
                raise Guide("这里要用两张同形状的表逐格运算。单个数字会对所有位置做同一种改动。", expr.lineno)
            require(self.name == "pack" and torch.is_tensor(a) and torch.is_tensor(b)
                    and a.shape == b.shape and a.numel() <= 2000, TIPS[self.name], expr.lineno)
            return a * b if isinstance(expr.op, ast.Mult) else a + b
        if isinstance(expr, ast.Call):
            name = call_name(expr.func)
            args = [ev(v) for v in expr.args]
            kw = {v.arg: ev(v.value) for v in expr.keywords}
            self.line = expr.lineno
            self.events.append(name)
            return self.invoke(name, args, kw, expr)
        raise Guide("检查是否漏写了调用括号，或者使用了本节之外的表达式。", self.line)

    def invoke(self, name, a, kw, expr):
        env = self.env
        check = lambda good: require(good, TIPS[self.name], expr.lineno)
        if name in {"torch.cat", "torch.concat", "torch.stack"}:
            require(a and type(a[0]) in (list, tuple) and len(a[0]) == 2,
                    "把两张表放在同一个列表里，例如 [读数表, 标记表]。拼接方向 dim 是另一个参数。", expr.lineno)
            check(len(a) in (1, 2) and set(kw) <= {"dim"} and type(a[0]) in (list, tuple)
                  and len(a[0]) == 2 and all(torch.is_tensor(t) and t.numel() <= 1000 for t in a[0]))
            axis = a[1] if len(a) == 2 else kw.get("dim", 0)
            require(type(axis) is int and not (len(a) == 2 and kw),
                    "dim 只写一次。二维表沿第 0 维增加行，沿第 1 维增加列。", expr.lineno)
            if name != "torch.stack" and a[0][0].ndim == 2:
                require(-2 <= axis <= 1, "二维表的维度从 0 开始编号，只有行和列。", expr.lineno)
            out = (torch.stack if name == "torch.stack" else torch.cat)(*a, **kw)
            # Capture the actual operands at the call site, before any reassignment.
            parts = expr.args[0]
            lines = [expr.lineno, expr.lineno]
            if isinstance(parts, (ast.List, ast.Tuple)):
                for i, arg in enumerate(parts.elts):
                    lines[i] = self.assignments.get(arg.id, arg.lineno) if isinstance(arg, ast.Name) else arg.lineno
            self.joins.append((out, expr.lineno, lines))
            return out
        if name == "torch.mul":
            check(len(a) == 2 and not kw and all(torch.is_tensor(t) for t in a) and a[0].shape == a[1].shape)
            return torch.mul(*a)
        if name == "TensorDataset":
            check(len(a) == 3 and not kw and all(torch.is_tensor(t) for t in a))
            return torch.utils.data.TensorDataset(*a)
        if name == "DataLoader":
            check(1 <= len(a) <= 3 and isinstance(a[0], torch.utils.data.TensorDataset) and
                  set(kw) <= {"batch_size", "shuffle", "drop_last"})
            return torch.utils.data.DataLoader(*a, **kw)
        if name == "nn.Linear":
            check(not kw and len(a) == 2 and all(type(i) is int and 1 <= i <= 64 for i in a))
            return torch.nn.Linear(*a)
        if name in {"nn.Softmax", "nn.ReLU"}:
            require(name != "nn.Softmax", "交叉熵接收每类的原始分数，最后一层保留 Linear。", expr.lineno)
            check(not a and not kw)
            return torch.nn.ReLU()
        if name == "nn.Sequential":
            check(1 <= len(a) <= 4 and not kw and all(type(x) in (torch.nn.Linear, torch.nn.ReLU) for x in a))
            return torch.nn.Sequential(*a)
        if name == "net":
            check(len(a) == 1 and not kw and torch.is_tensor(a[0]))
            return env["net"](a[0])
        if name in {"net.eval", "net.train", "opt.step", "opt.zero_grad"}:
            check(not a and (not kw or (name == "opt.zero_grad" and set(kw) == {"set_to_none"}
                                         and type(kw["set_to_none"]) is bool)))
            if name == "net.eval":
                return env["net"].eval()
            if name == "net.train":
                return env["net"].train()
            if name == "opt.step":
                return env["opt"].step()
            return env["opt"].zero_grad(**kw)
        if name == "F.cross_entropy":
            check(not kw and len(a) == 2 and all(torch.is_tensor(t) for t in a))
            return torch.nn.functional.cross_entropy(*a)
        if name in {"backward", "item", "numpy", "cpu", "detach"}:
            check(not kw and not a and isinstance(expr.func, ast.Attribute))
            t = self.value(expr.func.value)
            check(torch.is_tensor(t))
            return {"backward": t.backward, "item": t.item, "numpy": t.numpy, "cpu": t.cpu, "detach": t.detach}[name]()
        if name == "torch.onnx.export":
            require("net.eval" in self.events and self.events.count(name) == 1 and len(a) == 3
                    and a[0] is env["net"] and a[2] is env["path"] and type(a[1]) is tuple and
                    len(a[1]) == 1 and a[1][0] is env["sample"], TIPS[self.name], expr.lineno)
            require(kw.get("dynamo") is True and kw.get("external_data") is False and
                    kw == {"input_names": ["features"], "output_names": ["scores"], "dynamo": True, "external_data": False},
                    "检查输入名 features、输出名 scores。显式选择 dynamo=True 和 external_data=False，生成一个文件。", expr.lineno)
            torch.onnx.export(*a, **kw)
            return None
        if name == "session.run":
            check(len(a) == 2 and not kw and (a[0] is None or a[0] == ["scores"]) and type(a[1]) is dict and
                  set(a[1]) == {"features"} and type(a[1]["features"]) is np.ndarray)
            return env["session"].run(*a)
        if name in {"np.percentile", "np.quantile", "np.median", "np.mean"}:
            check(1 <= len(a) <= 2 and a[0] is env["samples"] and (not kw or kw == {"method": "linear"}))
            if name in {"np.percentile", "np.quantile"}:
                check(len(a) == 2)
                q = a[1] if type(a[1]) in (tuple, list) else [a[1]]
                check(1 <= len(q) <= 2 and all(type(v) in (int, float) for v in q))
            else:
                check(len(a) == 1 and not kw)
            return {"np.percentile": np.percentile, "np.quantile": np.quantile,
                    "np.median": np.median, "np.mean": np.mean}[name](*a, **kw)
        raise Guide(TIPS[self.name], expr.lineno)


def verify(ex, rewrite=False):
    name = ex.name
    checked = []

    def test(ok, success, fail, **info):
        require(ok, fail, ex.line, checks=checked, **info)
        checked.append(success)

    torch.manual_seed(41)
    if name == "pack":
        x = torch.tensor([[3., 8.], [0., 0.], [5., -2.], [-1., 2.]])
        m = torch.tensor([[1., 0.], [1., 1.], [0., 1.], [0., 0.]])
        out = ex(x, m)
        test(torch.is_tensor(out), "返回张量", "函数需要用 return 交出结果。")
        join_line, lines = next(((line, parts) for result, line, parts in ex.joins if result is out),
                                (ex.line, [ex.line, ex.line]))
        ex.line = join_line
        if out.shape == (4, 2):
            hint = "每条记录只交出了两列。还需要把标记接在读数右边。"
        elif out.shape == (8, 2):
            hint = "行数翻倍了。cat 省略 dim 时默认沿第 0 维向下接。要保留同一条记录，应该沿哪一维向右接？"
        elif out.ndim == 3:
            hint = "多出了一维。stack 新建维度，cat 能在已有的列方向接长每一行。"
        else:
            hint = "对整批的每一行同时操作。每条记录有两列读数和两列标记。"
        test(out.shape == (4, 4), "4 行输入仍是 4 行，列数从 2 变为 4",
             f"实际形状 {list(out.shape)}，期望 [4, 4]。{hint}")
        expected = torch.tensor([[3., 0., 1., 0.], [0., 0., 1., 1.], [0., -2., 0., 1.], [0., 0., 0., 0.]])
        for i, desc in enumerate(("屏蔽 B", "区分真实的零", "屏蔽 A", "两路缺失的编码")):
            values_ok = torch.equal(out[i, :2], expected[i, :2])
            flags_ok = torch.equal(out[i, 2:], m[i])
            if torch.equal(out[:, :2], m) and torch.equal(out[:, 2:], expected[:, :2]):
                ex.line, hint = join_line, "两组列放反了。先读数，再标记。检查拼接列表里的先后顺序。"
            elif not flags_ok:
                ex.line, hint = lines[1], "最后两列要保留输入的标记。标记说明是否收到数据，与数值大小无关。"
            else:
                ex.line = lines[0]
                col = 0 if out[i, 0] != expected[i, 0] else 1
                why = "在线，保留原读数" if m[i, col] else "缺失，旧读数要被屏蔽"
                hint = f"第 {i + 1} 条的 {'AB'[col]} {why}。请检查读数和标记之间的运算。"
            test(values_ok and flags_ok, desc, f"{desc} 未通过。{hint}",
                 actual=out[i].tolist(), expected=expected[i].tolist(),
                 inputs={"x": x[i].tolist(), "mask": m[i].tolist()})
        test(torch.equal(ex(x[:1], m[:1]), expected[:1]), "单条请求也适用", "确认 batch=1 仍然返回一个二维张量。")
        if rewrite:
            # Counterfactual pair: identical clean values but different observability.
            for x, mask, desc in (
                ([[9., 0.], [9., 0.]], [[1., 0.], [1., 1.]], "同样的零，保留两种状态"),
                ([[-3., 7., 0.], [6., -4., 2.]], [[1., 0., 1.], [0., 1., 1.]], "三路输入，两条记录得到 2 × 6"),
            ):
                x, mask = torch.tensor(x), torch.tensor(mask)
                actual = ex(x, mask)
                expected = torch.cat((x * mask, mask), 1)
                test(torch.is_tensor(actual) and torch.equal(actual, expected), desc,
                     f"换到 {x.shape[1]} 路后输出不符。每行先放全部处理后的读数，再放同一行的全部标记。")
    elif name == "batches":
        x = torch.arange(10).reshape(5, 2).float()
        y = torch.arange(5)
        loader = ex(x, x + 1, y, 2)
        test(isinstance(loader, torch.utils.data.DataLoader), "返回 DataLoader", "需要返回加载器，不能停在创建数据集这一步。")
        test(isinstance(loader.sampler, torch.utils.data.RandomSampler), "训练时打乱顺序", "为训练加载器开启 shuffle，三种字段共用同一排列。")
        rows = list(loader)
        sizes = [len(row[0]) for row in rows]
        test(sizes == [2, 2, 1], "5 条数据分为 2、2、1", "最后一个不足整批的样本也要保留。", actual=sizes, expected=[2, 2, 1])
        test(all(torch.equal(a[:, 0], c * 2) and torch.equal(b, a + 1) for a, b, c in rows),
             "传感器、掩码、标签仍一一对应", TIPS[name])
        test(ex(x, x + 1, y, 3).batch_size == 3, "批大小可改", "请使用 size 形参，不要写死 2。")
    elif name == "build_layers":
        layers = ex()
        nn = torch.nn
        test(isinstance(layers, nn.Sequential) and len(layers) == 3, "用 Sequential 串联三层", TIPS[name])
        test([type(layer) for layer in layers] == [nn.Linear, nn.ReLU, nn.Linear], "线性 → 激活 → 线性", TIPS[name])
        shapes = [(v.in_features, v.out_features) for v in (layers[0], layers[2])]
        test(shapes == [(4, 8), (8, 2)], "输入 4，隐藏 8，输出 2", TIPS[name], actual=shapes, expected=[[4, 8], [8, 2]])
        test(layers(torch.zeros(3, 4)).shape == (3, 2) and sum(t.numel() for t in layers.parameters()) == 58,
             "3 条输入得到 3×2 个分数，共 58 个参数", TIPS[name])
    elif name == "train_step":
        import copy
        a = model.TinyNet()
        b = copy.deepcopy(a)
        opt_a = torch.optim.SGD(a.parameters(), lr=0.05)
        opt_b = torch.optim.SGD(b.parameters(), lr=0.05)
        for i in range(2):
            features, labels = torch.randn(5, 4), torch.tensor([0, 0, 1, 0, 1])
            value = ex(a, opt_a, features, labels)
            ref = train.train_step(b, opt_b, features, labels)
            if i == 0:
                for mark, hint in (("opt.zero_grad", "每次反向前清掉上一次的梯度。"), ("backward", "算出 loss 之后还要反向传播。"),
                                   ("opt.step", "梯度已就绪，接下来需要优化器更新参数。")):
                    test(mark in ex.events, mark + " 已调用", hint)
                test(ex.events.index("opt.zero_grad") < ex.events.index("backward") < ex.events.index("opt.step"),
                     "清梯度、反向、更新顺序正确", TIPS[name])
            test(isinstance(value, float) and abs(ref - value) < 1e-6, f"第 {i+1} 批损失一致", "返回 loss.item()，保留原始交叉熵的数值。")
            test(all(torch.allclose(p, q) for p, q in zip(a.parameters(), b.parameters())),
                 f"第 {i+1} 批更新后权重一致", "权重与参考实现不同。第二批开始前也要清梯度。")
    elif name == "predict":
        net = torch.nn.Sequential(model.TinyNet(), torch.nn.Dropout(0.7))
        x = torch.ones(3, 4)
        out = ex(net, x)
        test(not net.training, "模型退出训练模式", "先调用 net.eval()。仅关闭梯度不会关闭 Dropout。")
        test(torch.is_tensor(out) and not out.requires_grad, "推理没有记录梯度", "把调用模型的语句缩进到 inference_mode 或 no_grad 内。")
        test(torch.equal(out, ex(net, x)) and torch.equal(out, deploy.predict(net, x)), "重复前向得到一致的两个分数", TIPS[name])
    elif name in ("export_onnx", "infer"):
        net = model.TinyNet()
        features = torch.randn(3, 4)
        with TemporaryDirectory() as folder:
            path = Path(folder) / "tiny.onnx"
            if name == "export_onnx":
                ex(net, features[:1], path)
                test(path.is_file(), "生成单个 ONNX 文件", TIPS[name])
            else:
                deploy.export_onnx(net, features[:1], path)
            session = deploy.open_session(path)
            test(session.get_inputs()[0].shape == [1, 4], "ONNX 检查通过，输入为 1×4", TIPS[name])
            predict = deploy.infer if name == "export_onnx" else ex
            rows = [predict(session, f[None]) for f in features]
            test(all(isinstance(r, np.ndarray) and r.shape == (1, 2) for r in rows),
                 "每次得到 1×2 个分数", "run 的返回值是输出列表。取第一个数组，保留 batch 维。")
            delta = abs(np.concatenate(rows) - deploy.predict(net, features).numpy()).max()
            test(delta <= 1e-5, f"三条样本对照，最大绝对误差 {delta:.2g}", "核对输入名和特征顺序，确认相同权重下的推理模式。")
    else:
        for values in ([1, 1, 1, 1, 9], [5, 3, 4, 9], [0.02] * 99 + [1.2]):
            out = ex(values)
            ref = np.percentile(values, [50, 95])
            test(np.shape(out) == (2,) and np.allclose(out, ref),
                 f"{len(values)} 次测量得到 {ref[0]:g} 和 {ref[1]:g} ms",
                 "先把所有单次耗时交给百分位函数，返回 P50 和 P95 两个值。", expected=ref.tolist())
    return {"ok": True, "checks": checked, "message": "本节的 CPU 测试通过了。"}


def load_torch():
    global torch, np, data, model, train, deploy, bench, project
    if 'project' in globals():
        return
    sys.path.insert(0, str(KIT))
    import torch
    import numpy as np
    import data
    import model
    import train
    import deploy
    import bench
    import run as project
    torch.set_num_threads(1)


def project_report(units):
    # Replace all imported aliases. No student Python file is imported or executed.
    for name, ex in units.items():
        for module in (data, train, model, deploy, bench, project):
            if hasattr(module, name):
                setattr(module, name, ex)
    with TemporaryDirectory() as root:
        import edge_probe
        folder = Path(root) / "trial"
        report = project.run(folder)
        report["probe"] = edge_probe.run(folder)
        for timing in report["probe"]["timings"].values():
            del timing["samples_ms"]
    for timing in report["timings"].values():
        del timing["samples_ms"]
    return {"ok": True, "report": report, "message": "八个函数已连通，结果来自本机 CPU 和合成样本。"}


def archive(sources):
    files = {file for file, _ in UNITS.values()} | {"run.py", "test_project.py", "edge_probe.py", "README.md", "requirements.txt"}
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as bundle:
        for file in sorted(files):
            text = (KIT / file).read_text("utf-8")
            if file.endswith(".py") and sources:
                lines = text.splitlines(keepends=True)
                for fn in reversed(ast.parse(text).body):
                    if isinstance(fn, ast.FunctionDef) and fn.name in sources and file == UNITS[fn.name][0]:
                        parse(fn.name, sources[fn.name])
                        lines[fn.lineno - 1:fn.end_lineno] = [sources[fn.name].rstrip() + "\n"]
                text = "".join(lines)
            bundle.writestr("edge_starter/" + file, text)
    return {"ok": True, "zip": base64.b64encode(zip_buffer.getvalue()).decode("ascii")}


def main(job):
    if job["op"] == "archive":
        return archive(job.get("sources"))
    if job["op"] == "check":
        ex = Exercise(job["unit"], job["code"])
        load_torch()
        return verify(ex, rewrite=job.get("rewrite") is True)
    if job["op"] == "project":
        units = {name: Exercise(name, job["sources"][name]) for name in UNITS}
        load_torch()
        for key, ex in units.items():
            try:
                verify(ex)
            except Guide as error:
                error.detail["unit"] = key
                raise
        return project_report(units)
    raise Guide("这个练习动作不可用。")


def respond(line, checks_only=False):
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            job = json.loads(line)
            if checks_only and job.get("op") != "check":
                raise Guide("连续练习只接受单个函数。")
            response = main(job)
    except Guide as error:
        response = error.detail
    except (ImportError, OSError) as error:
        response = {"ok": False, "environment": True, "message": "请检查 CPU 环境中的 torch、onnx、onnxscript 和 onnxruntime 是否可用。",
                    "raw": type(error).__name__}
    except Exception as error:
        response = {"ok": False, "environment": True, "message": "本机测试未完成，检查依赖版本和工程文件后重试。",
                    "raw": type(error).__name__}
    return json.dumps(response, ensure_ascii=True, allow_nan=False)


if __name__ == "__main__":
    if sys.argv[1:] == ["--checks"]:
        for request in sys.stdin:
            print("EDGELAB_CHECK " + respond(request, checks_only=True), flush=True)
    else:
        print(respond(sys.stdin.read()))
