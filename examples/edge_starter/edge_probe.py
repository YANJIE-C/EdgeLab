"""只带 ONNX、合成输入与这个文件，就能在另一台 CPU 上复核。"""
import argparse
import hashlib
import json
from pathlib import Path
import platform
from time import perf_counter_ns

import numpy as np
import onnxruntime as ort


def fill(x, mask, out):
    """前两列放有效读数，后两列放在线标记。"""
    np.multiply(x, mask, out=out[:, :2])
    out[:, 2:] = mask
    return out


def fresh(x, mask):
    return fill(x, mask, np.empty((1, 4), dtype=np.float32))


def summary(values, warmup):
    p50, p95 = np.percentile(values, [50, 95])
    return {"p50_ms": float(p50), "p95_ms": float(p95), "samples_ms": values,
            "warmup": warmup, "repeats": len(values)}


def run(folder):
    folder = Path(folder)
    graph = folder / "edge.onnx"
    cases = folder / "cases.npz"
    with np.load(cases, allow_pickle=False) as f:
        x, mask, features, scores = (f[key] for key in ("x", "mask", "features", "scores"))
    for key, matrix, width in (("x", x, 2), ("mask", mask, 2), ("features", features, 4), ("scores", scores, 2)):
        if matrix.shape != (72, width) or matrix.dtype != np.float32 or not np.isfinite(matrix).all():
            raise ValueError(f"{key} 应为 72 × {width} 的有限 FP32 数值")
    if not np.isin(mask, [0, 1]).all():
        raise ValueError("mask 只能包含 0 或 1")
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = opts.inter_op_num_threads = 1
    session = ort.InferenceSession(str(graph), opts, providers=["CPUExecutionProvider"])

    def infer(row):
        return session.run(["scores"], {"features": row})[0]

    # 本例串行执行。并发请求不能同时写入这块数组。
    shared = np.empty((1, 4), dtype=np.float32)

    def reuse(raw, flags):
        return fill(raw, flags, shared)

    inputs = [(x[i:i+1], mask[i:i+1], features[i:i+1]) for i in range(len(x))]
    max_error, flips = 0.0, 0
    for i, (raw, flags, ready) in enumerate(inputs):
        for pack in (fresh, reuse):
            actual = pack(raw, flags)
            np.testing.assert_array_equal(actual, ready, err_msg=f"{pack.__name__} 第 {i+1} 条特征不一致，暂不测速")
        result = infer(ready)
        ref = scores[i:i+1]
        np.testing.assert_allclose(result, ref, rtol=1e-5, atol=1e-5, err_msg=f"第 {i+1} 条分类分数不一致，暂不测速")
        max_error = max(max_error, float(np.max(np.abs(result - ref))))
        flips += int(result.argmax() != ref.argmax())
    if flips:
        raise ValueError(f"有 {flips} 条分类翻转。先检查临界分数，暂不测速。")

    # 三条路径使用相同输入、精度、模型与 CPU 会话。每次处理一条。
    paths = {
        "prepared": lambda raw, flags, ready: infer(ready),
        "fresh": lambda raw, flags, ready: infer(fresh(raw, flags)),
        "reuse": lambda raw, flags, ready: infer(reuse(raw, flags)),
    }
    times = {key: [] for key in paths}
    warmup = 20
    for args in inputs[:warmup]:
        for fn in paths.values():
            fn(*args)
    # 每条输入在每个位置各出现两次。避免先跑完一个后端再跑另一个。
    order = list(paths.items())
    for lap in range(6):
        for i, args in enumerate(inputs):
            shift = (lap + i) % len(order)
            sequence = order[shift:] + order[:shift]
            if lap >= 3:
                sequence.reverse()
            for key, fn in sequence:
                start = perf_counter_ns()
                fn(*args)
                times[key].append((perf_counter_ns() - start) / 1_000_000)
    return {
        "source": "synthetic_two_sensor", "device": "CPU", "precision": "FP32",
        "batch": 1, "intra_op_threads": 1, "inter_op_threads": 1,
        "system": platform.system(), "machine": platform.machine(), "python": platform.python_version(),
        "numpy": np.__version__, "ort": ort.__version__, "providers": session.get_providers(),
        "model_sha256": hashlib.sha256(graph.read_bytes()).hexdigest(),
        "cases_sha256": hashlib.sha256(cases.read_bytes()).hexdigest(),
        "checked_rows": len(inputs), "max_abs_error": max_error, "class_flips": flips,
        "scope": "synchronous CPU inference including Python calls, fresh and reuse include packing, no disk or network",
        "timings": {k: summary(v, warmup) for k, v in times.items()},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="同时含 edge.onnx 和 cases.npz 的目录")
    parser.add_argument("--out", required=True, type=Path, help="新的 JSON 文件名")
    args = parser.parse_args()
    if args.out.exists():
        parser.error("输出文件已存在，请换一个新名称。")
    report = run(args.folder)
    with args.out.open("x", encoding="utf8") as f:
        json.dump(report, f, indent=2, allow_nan=False)
    print("CPU FP32 | 72 samples | max absolute error", report["max_abs_error"], "| flips", report["class_flips"])
    for name, stats in report["timings"].items():
        print(f"{name:10s} P50 {stats['p50_ms']:.6f} ms   P95 {stats['p95_ms']:.6f} ms")
    print(args.out)
