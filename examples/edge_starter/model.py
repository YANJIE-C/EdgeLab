"""只有一个隐藏层的二分类器。输出两个分数，训练时交给交叉熵。"""
from torch import nn


def build_layers():
    return nn.Sequential(
        nn.Linear(4, 8),
        nn.ReLU(),
        nn.Linear(8, 2),
    )


class TinyNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.layers = build_layers()

    def forward(self, features):
        return self.layers(features)
