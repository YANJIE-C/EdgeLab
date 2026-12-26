"""CPU 同步调用计时。单次调用各记一个样本，以毫秒为单位。"""
from time import perf_counter_ns

import numpy as np


def percentiles(samples):
    return np.percentile(samples, [50, 95])


def benchmark(fn, warmup=20, repeats=200):
    for _ in range(warmup):
        fn()
    samples = []
    for _ in range(repeats):
        start = perf_counter_ns()
        fn()
        samples.append((perf_counter_ns() - start) / 1_000_000)
    p50, p95 = percentiles(samples)
    return {"warmup": warmup, "repeats": repeats, "p50_ms": float(p50),
            "p95_ms": float(p95), "mean_ms": float(np.mean(samples)), "samples_ms": samples}
