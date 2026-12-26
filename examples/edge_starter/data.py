"""两路传感器，每行是同一个时刻的两个观测值。这里的数字完全由程序合成。"""
import torch
from torch.utils.data import DataLoader, TensorDataset


def pack(x, mask):
    visible = x * mask
    return torch.cat([visible, mask], dim=1)


def batches(x, mask, y, size):
    dataset = TensorDataset(x, mask, y)
    return DataLoader(dataset, batch_size=size, shuffle=True)


def signals(count, seed):
    """先根据完整信号定义类别，再遮住一路。真实的零与未观测到分开表示。"""
    g = torch.Generator().manual_seed(seed)
    x = torch.randn(count, 2, generator=g)
    y = (x[:, 0] + 0.6 * x[:, 1] > 0).long()
    patterns = torch.tensor([[1., 1.], [1., 0.], [0., 1.]])
    mask = patterns[torch.randint(0, len(patterns), (count,), generator=g)]
    return x, mask, y
