"""一次命令完成模拟训练、重载、静态 ONNX 导出、跨后端对照及 CPU 计时。"""
import argparse
from datetime import datetime
import json
from pathlib import Path
import platform

import numpy as np
import onnxruntime as ort
import torch

from bench import benchmark
from data import pack, signals
from deploy import export_onnx, infer, open_session, predict
from model import TinyNet
from train import fit, restore


def run(out, epochs=8, seed=23):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=False)
    torch.set_num_threads(1)
    torch.manual_seed(seed)
    model = TinyNet()
    curve = fit(model, epochs, seed)
    path = out / "weights.pt"
    torch.save(model.state_dict(), path)
    restored = restore(path)
    x, mask, labels = signals(72, seed + 1)
    features = pack(x, mask)
    scores = predict(model, features)
    replay = predict(restored, features)
    torch.testing.assert_close(scores, replay)
    # 多个样本用于评估。端侧的部署接口每次只接收一行。
    onnx_path = out / "edge.onnx"
    sample = features[:1]
    export_onnx(restored, sample, onnx_path)
    session = open_session(onnx_path)
    cpu = np.concatenate([predict(restored, row[None]).numpy() for row in features])
    actual = np.concatenate([infer(session, row[None]) for row in features])
    np.testing.assert_allclose(cpu, actual, atol=1e-5, rtol=1e-5)
    # 固定同一套输入和 PyTorch 基准分数，换一台机器也无需重新训练。
    np.savez(out / "cases.npz", x=x.numpy(), mask=mask.numpy(), features=features.numpy(), scores=cpu)
    groups = {}
    for name, pattern in (("both", [1, 1]), ("only_a", [1, 0]), ("only_b", [0, 1])):
        selected = (mask == torch.tensor(pattern)).all(dim=1)
        hits = (scores[selected].argmax(dim=1) == labels[selected]).sum()
        groups[name] = {"count": int(selected.sum()), "correct": int(hits)}
    # 相同预处理后的输入，各后端只计同步 CPU 调用与其 Python 接口开销。
    array = sample.numpy()
    with torch.inference_mode():
        timings = {
            "pytorch": benchmark(lambda: restored(sample)),
            "ort": benchmark(lambda: session.run(["scores"], {"features": array})),
        }
    result = {
        "source": "synthetic_two_sensor", "device": "CPU", "precision": "FP32",
        "batch": 1, "intra_op_threads": 1, "seed": seed, "epochs": epochs,
        "python": platform.python_version(), "torch": str(torch.__version__),
        "ort": ort.__version__, "numpy": np.__version__,
        "parameters": sum(p.numel() for p in restored.parameters()),
        "train_loss": curve, "validation": groups,
        "checked_rows": len(cpu), "max_abs_error": float(np.abs(cpu - actual).max()),
        "class_flips": int((cpu.argmax(1) != actual.argmax(1)).sum()),
        "timing_scope": "prepared inputs, synchronous CPU call including Python API only",
        "timings": timings,
    }
    (out / "report.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path("runs") / datetime.now().strftime("%Y%m%d-%H%M%S-%f"))
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--seed", type=int, default=23)
    args = parser.parse_args()
    if args.epochs < 1 or args.epochs > 500:
        parser.error("epochs must be between 1 and 500")
    if args.out.exists():
        parser.error("choose a new output folder")
    summary = run(args.out, args.epochs, args.seed)
    print(f"CPU | synthetic | FP32 | batch 1 | {summary['parameters']} parameters")
    print(f"Train loss: {summary['train_loss'][0]:.4f} -> {summary['train_loss'][-1]:.4f}")
    print(f"Rows: {summary['checked_rows']} | max abs error: {summary['max_abs_error']:.3g} | flips: {summary['class_flips']}")
    for backend, values in summary["timings"].items():
        print(f"{backend} | P50 {values['p50_ms']:.6f} ms | P95 {values['p95_ms']:.6f} ms")
    print(args.out / "report.json")
