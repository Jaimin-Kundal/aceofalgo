"""The layers a small trained network needs, in NumPy. Shapes match PyTorch's."""

import numpy as np


def linear(x, w, b=0.0):
    """w is (out, in), as in torch.nn.Linear."""
    return w @ x + b


def relu(x):
    return np.maximum(x, 0)


def tanh(x):
    return np.tanh(x)


def sigmoid(x):
    return 1 / (1 + np.exp(-np.clip(x, -60, 60)))


def softmax(x):
    e = np.exp(x - np.max(x))
    return e / e.sum()


def layer_norm(x, w, b, eps=1e-5):
    return (x - x.mean()) / np.sqrt(x.var() + eps) * w + b
