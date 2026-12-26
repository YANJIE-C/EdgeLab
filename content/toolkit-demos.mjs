// All examples are original, fixed fixtures. A client's draft never becomes
// a Python, shell or C++ program. The download and local run share this text.
function demo(engine,file,source){
  return {engine,file,source:source.trim()+'\n'}
}
const uvPrelude=`import os
from pathlib import Path
import subprocess
import sys
import tempfile

uv = Path(sys.executable).with_name("uv.exe" if os.name == "nt" else "uv")
if not uv.is_file():
    raise SystemExit("Install uv in this Python environment first.")

with tempfile.TemporaryDirectory(prefix="edge-demo-") as folder:
    root = Path(folder)

    def run(*args, check=True):
        return subprocess.run(
            [str(uv), "--offline", "--no-config", "--no-python-downloads", *args],
            check=check, capture_output=True, text=True, cwd=root,
            env={**os.environ, "UV_CACHE_DIR": str(root / "cache"),
                 "UV_PROJECT_ENVIRONMENT": str(root / ".venv"),
                 "UV_PYTHON": sys.executable, "UV_NO_PROGRESS": "1"},
        )

    run("init", "--name", "edge-demo", "--bare", "--no-workspace", "--vcs", "none")
    (root / "main.py").write_text("print('frame=0, online=1')", encoding="utf-8")
`
const onnxPrelude=`import numpy as np
import onnx
from onnx import TensorProto, helper

def variable(name):
    return helper.make_tensor_value_info(name, TensorProto.FLOAT, ["batch", 2])

node = helper.make_node("Mul", ["sensor", "online"], ["visible"])
graph = helper.make_graph(
    [node], "mask", [variable("sensor"), variable("online")], [variable("visible")]
)
model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 17)])
model.ir_version = 8
onnx.checker.check_model(model)
`
const sklearnPrelude=`import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

# 最后一列表示第二路是否在线。失联时将读数置零，缺失标记仍然保留。
x_train = np.array([[0., 0., 0.], [1., 1., 1.], [3., 0., 0.], [4., 1., 1.]])
y_train = np.array([0, 0, 1, 1])
x_test = np.array([[0., 0., 1.], [4., 0., 0.]])
`
const apiPrelude=`from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel

app = FastAPI()

class Frame(BaseModel):
    reading: float
    online: bool

@app.post("/frame")
def predict(frame: Frame):
    return {"value": frame.reading if frame.online else 0.0, "online": frame.online}

client = TestClient(app)  # 只走进程内的测试客户端
`

export const demos={
  pack:demo('torch','pack.py',`
import torch

x = torch.tensor([[0., 7.], [5., 9.]])
mask = torch.tensor([[1., 0.], [1., 1.]])
packed = torch.cat([x * mask, mask], dim=1)
assert packed.shape == (2, 4)
assert packed.tolist() == [[0., 0., 1., 0.], [5., 9., 1., 1.]]
print("特征", packed.tolist())
print("样本数 × 列数", tuple(packed.shape))
print("如果沿第 0 维拼接", tuple(torch.cat([x * mask, mask], dim=0).shape))
`),
  predict:demo('torch','predict.py',`
import torch
from torch import nn

# p=1 让训练态下的反例完全确定，真实训练不要用这个丢弃率。
layer = nn.Dropout(p=1.0)
x = torch.tensor([1., 2.], requires_grad=True)
with torch.inference_mode():
    before = layer(x)
    layer.eval()
    after = layer(x) * 2
assert before.tolist() == [0., 0.] and after.tolist() == [2., 4.]
assert not after.requires_grad
print("只关闭梯度记录", before.tolist())
print("切换评估后再乘 2", after.tolist(), "记录梯度", after.requires_grad)
assert (layer(x) * 2).requires_grad
print("退出 inference_mode 后仍在评估态，乘法重新记录梯度")
`),
  init:demo('extra','init_env.py',uvPrelude+`
    result = run("run", "python", "main.py")
    assert result.stdout.strip() == "frame=0, online=1"
    assert (root / "pyproject.toml").is_file()
    assert (root / "uv.lock").is_file()
    print("uv run python main.py →", result.stdout.strip())
    print("已生成 pyproject.toml 和 uv.lock，临时目录随示例清理。")
`),
  lock:demo('extra','check_lock.py',uvPrelude+`
    run("lock")
    run("sync", "--locked")
    print("依赖与锁文件一致 → 同步成功")
    lock = (root / "uv.lock").read_bytes()
    config = root / "pyproject.toml"
    text = config.read_text(encoding="utf-8")
    assert "dependencies = []" in text
    config.write_text(text.replace("dependencies = []", 'dependencies = ["httpx"]'),
                      encoding="utf-8")
    changed = run("sync", "--locked", check=False)
    assert changed.returncode != 0
    assert (root / "uv.lock").read_bytes() == lock
    print("更改声明后离线同步失败，锁文件保持原样。")
`),
  baseline:demo('extra','baseline.py',sklearnPrelude+`
scaler = StandardScaler().fit(x_train)
test = scaler.transform(x_test)
assert scaler.mean_[0] == 2
np.testing.assert_allclose(test[:, 0], [-2 / np.sqrt(2.5), 2 / np.sqrt(2.5)])
print("训练均值", scaler.mean_.tolist())
print("测试集变换后的第一列", test[:, 0].round(3).tolist())
clf = LogisticRegression().fit(scaler.transform(x_train), y_train)
print("预测类别", clf.predict(test).tolist())
`),
  pipeline:demo('extra','pipeline.py',sklearnPrelude+`
from sklearn.model_selection import StratifiedKFold, cross_validate

pipe = make_pipeline(StandardScaler(), LogisticRegression())
result = cross_validate(pipe, x_train, y_train,
                        cv=StratifiedKFold(2), return_estimator=True)
means = [float(m[0].mean_[0]) for m in result["estimator"]]
assert means == [2.5, 1.5]
print("两次划分中，仅用当次训练折计算的均值", means)
pipe.fit(x_train, y_train)
assert pipe[0].mean_[0] == 2
print("全部训练集重训后的均值", pipe[0].mean_[0])
print("留出集预测", pipe.predict(x_test).tolist())
`),
  graph:demo('torch','graph.py',onnxPrelude+`
from onnx.reference import ReferenceEvaluator

feed = {"sensor": np.array([[0., 7.]], dtype=np.float32),
        "online": np.array([[1., 0.]], dtype=np.float32)}
out = ReferenceEvaluator(model).run(None, feed)[0]
np.testing.assert_array_equal(out, [[0., 0.]])
print("图结构检查通过，名称", [i.name for i in graph.input])
print("ONNX 参考输出", out.tolist(), "在线状态", feed["online"].tolist())
`),
  runtime:demo('torch','runtime_cpu.py',onnxPrelude+`
import onnxruntime as ort

opts = ort.SessionOptions()
opts.intra_op_num_threads = 1
session = ort.InferenceSession(model.SerializeToString(), sess_options=opts,
                               providers=["CPUExecutionProvider"])
sensor, online = [entry.name for entry in session.get_inputs()]
for n in (1, 3):
    x = np.array([[0., 7.], [4., 1.], [2., 2.]], dtype=np.float32)[:n]
    mask = np.array([[1., 0.], [0., 1.], [1., 1.]], dtype=np.float32)[:n]
    actual = session.run(None, {sensor: x, online: mask})[0]
    expected = x * mask
    np.testing.assert_allclose(actual, expected, rtol=1e-5, atol=1e-6)
    print("batch", n, "最大绝对误差", float(np.max(np.abs(actual - expected))))
# 反例：交换两路标记仍能运行，第一条结果却有偏差。
wrong = session.run(None, {sensor: x, online: mask[:, ::-1].copy()})[0]
assert not np.allclose(wrong, expected)
print("标记列颠倒后的最大绝对误差", float(np.max(np.abs(wrong - expected))))
`),
  body:demo('extra','frame_api.py',apiPrelude+`
for payload, expected in [
    ({"reading": 0, "online": True}, 200),
    ({"reading": 7, "online": False}, 200),
    ({"reading": 0}, 422),
]:
    result = client.post("/frame", json=payload)
    assert result.status_code == expected
    if expected == 200:
        assert result.json() == {"value": 0.0, "online": payload["online"]}
    print(payload, "→", expected, result.json() if expected == 200 else "缺少 online")
`),
  deadline:demo('extra','deadline.py',apiPrelude+`
def route(queue_ms, net_ms, cloud_ms, budget_ms, connected):
    cost_ms = queue_ms + net_ms + cloud_ms
    if connected and cost_ms <= budget_ms:
        return "cloud"
    return "local"

routes = []
for wait, connected in [(5, True), (6, True), (0, False)]:
    target = route(wait, 7, 8, 20, connected)
    routes.append(target)
    if target == "cloud":
        res = client.post("/frame", json={"reading": 7, "online": False})
        assert res.json()["value"] == 0
    print("排队", wait, "ms，联网", connected, "→", target)
assert routes == ["cloud", "local", "local"]
print("本地回退", routes.count("local"), "/ 3。输入为假设值，没有测量网络。")
`),
  buffer:demo('cpp','buffer.cpp',String.raw`
#include <array>
#include <cassert>
#include <cstdio>
#include <vector>

int main() {
    std::vector<float> output;
    output.reserve(4);
    assert(output.empty());
    std::printf("reserve 后可用下标数 %zu\n", output.size());
    output.resize(4);
    auto first = output.data();
    for (int frame = 0; frame < 2; ++frame) {
        const std::array<float, 2> x{0.f, 7.f};
        const std::array<float, 2> mask{1.f, static_cast<float>(frame)};
        for (int i = 0; i < 2; ++i) {
            output.at(i) = x.at(i) * mask.at(i);
            output.at(i + 2) = mask.at(i);
        }
        assert(first == output.data());
        assert(output.at(1) == 7.f * frame);
        std::printf("第 %d 帧 %.0f %.0f %.0f %.0f\n", frame + 1,
                     output[0], output[1], output[2], output[3]);
    }
}
`),
  latency:demo('cpp','latency.cpp',String.raw`
#include <array>
#include <cassert>
#include <cstdio>

struct Trace { int prepare, upload, compute, download, post; };

int serial_us(Trace t) {
    return t.prepare + t.upload + t.compute + t.download + t.post;
}

int main() {
    const std::array<Trace, 2> traces{{
        {100, 200, 400, 200, 100}, {100, 200, 200, 200, 100}
    }};
    assert(serial_us(traces[0]) == 1000);
    assert(serial_us(traces[1]) == 800);
    for (auto t : traces)
        std::printf("计算 %d us，串行端到端 %d us\n", t.compute, serial_us(t));
    std::printf("计算加速 %.2fx，全程加速 %.2fx\n",
                1.0 * traces[0].compute / traces[1].compute,
                1.0 * serial_us(traces[0]) / serial_us(traces[1]));
}
`),
  tail:demo('cpp','tail.cpp',String.raw`
#include <cassert>
#include <cstdio>
#include <vector>

int main() {
    constexpr int block = 128;
    for (int n : {1, 127, 128, 129, 257}) {
        const int blocks = (n + block - 1) / block;
        std::vector<int> visits(n, 0);
        for (int b = 0; b < blocks; ++b) {
            for (int t = 0; t < block; ++t) {
                int i = b * block + t;
                if (i < n) ++visits.at(i);
            }
        }
        for (int count : visits) assert(count == 1);
        std::printf("n=%d  blocks=%d  跳过=%d\n", n, blocks, blocks * block - n);
    }
}
`),
  softmax:demo('cpp','softmax.cpp',String.raw`
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdio>
#include <limits>

int main() {
    // 3 个有效分数补齐到 4 个槽。所有合法分数均小于零。
    std::array<double, 4> row{-1001., -1000., -1002., 0.};
    row[3] = -std::numeric_limits<double>::infinity();
    const double top = *std::max_element(row.begin(), row.end());
    assert(top == -1000.);
    double sum = 0;
    for (double x : row) sum += std::exp(x - top);
    double valid = 0;
    for (int i = 0; i < 4; ++i) {
        const double p = std::exp(row[i] - top) / sum;
        if (i < 3) valid += p;
        else assert(p == 0.);
        std::printf("lane %d → %.6f\n", i, p);
    }
    assert(std::abs(valid - 1.) < 1e-9);
}
`),
  project:demo('extra','edge_demo.py',`
"""双传感器推理服务。合成数据只用于检查接口和数据流。"""
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, FiniteFloat, StrictBool
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


class Frame(BaseModel):
    values: tuple[FiniteFloat, FiniteFloat]
    online: tuple[StrictBool, StrictBool]


def pack(frame: Frame) -> list[float]:
    kept = [v if ok else 0.0 for v, ok in zip(frame.values, frame.online)]
    return kept + [float(ok) for ok in frame.online]


def train():
    rows = []
    labels = []
    for a in (0.0, 1.0, 3.0, 4.0):
        for b in (0.0, 1.0):
            for ok in (False, True):
                rows.append(pack(Frame(values=(a, b), online=(True, ok))))
                labels.append(int(a >= 3))
    estimator = make_pipeline(StandardScaler(), LogisticRegression())
    return estimator.fit(rows, labels)


model = train()  # 教学小数据。实际部署应加载已经训练并核验的模型。
app = FastAPI()


@app.post("/infer")
def infer(frame: Frame):
    if not frame.online[0]:
        return {"status": "no_primary", "label": None}
    return {"status": "ok", "label": int(model.predict([pack(frame)])[0])}


def check():
    with TestClient(app) as client:
        for values, online, label in [
            ([0, 0], [True, True], 0),
            ([4, 99], [True, False], 1),
            ([4, 1], [False, True], None),
        ]:
            payload = {"values": values, "online": online}
            response = client.post("/infer", json=payload)
            assert response.status_code == 200 and response.json()["label"] == label
            print(values, online, "→", response.json())
        missing = client.post("/infer", json={"values": [0, 0]})
        assert missing.status_code == 422
        print("缺少在线标记 → 422。四项检查已通过，没有访问外部网络。")


if __name__ == "__main__":
    check()
`),
}
