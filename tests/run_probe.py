"""Offline acceptance for the shipped kit. Never load a learner's files."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

KIT = Path(__file__).resolve().parents[1] / "examples" / "edge_starter"
sys.path.insert(0, str(KIT))

import numpy as np
import torch
import data
import edge_probe
import run

source = Path("run")
target = Path("delivery")
target.mkdir()
run.run(source, epochs=1)
for row in json.loads(sys.argv[1]):
    x, m = (torch.tensor([row[k]], dtype=torch.float32) for k in ("x", "mask"))
    expected = np.asarray([row["expected"]], dtype=np.float32)
    np.testing.assert_array_equal(data.pack(x, m).numpy(), expected)
    np.testing.assert_array_equal(edge_probe.fresh(x.numpy(), m.numpy()), expected)

for name in ("edge.onnx", "cases.npz"):
    shutil.copyfile(source / name, target / name)
shutil.copyfile(KIT / "edge_probe.py", target / "edge_probe.py")
# The receiving process sees only the three delivery files and its installed packages.
cmd = [sys.executable, "-I", "-B", "-X", "utf8", "edge_probe.py", ".", "--out", "pc.json"]
first = subprocess.run(cmd, cwd=target, capture_output=True, timeout=60)
assert first.returncode == 0, first.stderr[-400:]
report = json.loads((target / "pc.json").read_text("utf8"))
assert report["class_flips"] == 0 and report["checked_rows"] == 72
assert report["providers"] == ["CPUExecutionProvider"]
for key in ("prepared", "fresh", "reuse"):
    values = report["timings"][key]
    assert values["repeats"] == len(values["samples_ms"]) == 432
    np.testing.assert_allclose(np.percentile(values["samples_ms"], [50, 95]),
                               [values["p50_ms"], values["p95_ms"]])
assert subprocess.run(cmd, cwd=target, capture_output=True, timeout=60).returncode != 0
assert json.loads((target / "pc.json").read_text("utf8")) == report

# A deliberately swapped feature order must fail before any timings are accepted.
original = edge_probe.fresh
edge_probe.fresh = lambda x, m: original(x, m)[:, [2, 3, 0, 1]]
try:
    edge_probe.run(source)
except AssertionError as error:
    assert "暂不测速" in str(error)
else:
    raise AssertionError("wrong order was timed")
print("Portable CPU probe | 7 rows, 3 paths, file guard, parity and swapped-column rejection OK")
