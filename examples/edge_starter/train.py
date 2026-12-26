"""权重和优化器各自有生命周期。这里保存的是供推理使用的权重。"""
import torch
from torch.nn import functional as F

from data import batches, pack, signals
from model import TinyNet


def train_step(net, opt, features, labels):
    opt.zero_grad()
    scores = net(features)
    loss = F.cross_entropy(scores, labels)
    loss.backward()
    opt.step()
    return loss.item()


def fit(net, epochs, seed):
    data = batches(*signals(256, seed), size=16)
    opt = torch.optim.SGD(net.parameters(), lr=0.15)
    net.train()
    curve = []
    for _ in range(epochs):
        total = count = 0
        for x, mask, y in data:
            total += train_step(net, opt, pack(x, mask), y) * len(y)
            count += len(y)
        curve.append(total / count)
    return curve


def restore(path):
    net = TinyNet()
    weights = torch.load(path, map_location="cpu", weights_only=True)
    net.load_state_dict(weights)
    return net
