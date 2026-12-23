"""Trained weights inside bot.py: arrays to text and back."""

import base64
import io
import pathlib
import re

import numpy as np

from .constants import MAX_BYTES

_LINE = re.compile(r'^WEIGHTS\s*=\s*(""|"[^"\n]*")[ \t]*(#.*)?$', re.MULTILINE)


def pack_weights(arrays, dtype="float16"):
    """Turns {name: array} into text for a WEIGHTS line. dtype: float32, float16 or int8."""
    out = {}
    for name, a in arrays.items():
        a = np.asarray(a)
        if a.dtype.kind != "f":
            out[name] = a
        elif dtype == "int8":
            scale = float(np.abs(a).max()) / 127 or 1.0
            out[name] = np.round(a / scale).astype(np.int8)
            out[name + "::scale"] = np.float32(scale)
        elif dtype in ("float16", "float32"):
            small = a.astype(dtype)
            if not np.isfinite(small).all():
                raise ValueError(f"{name} has values that do not fit in {dtype}")
            out[name] = small
        else:
            raise ValueError("dtype must be float32, float16 or int8")
    buf = io.BytesIO()
    np.savez_compressed(buf, **out)
    return base64.b85encode(buf.getvalue()).decode()


def unpack_weights(text):
    """Turns a WEIGHTS line back into {name: float32 array}. Call it in reset."""
    if not text:
        raise ValueError('WEIGHTS is empty: run "aceofalgo pack" first')
    with np.load(io.BytesIO(base64.b85decode(text)), allow_pickle=False) as z:
        raw = {k: z[k] for k in z.files}
    out = {}
    for name, a in raw.items():
        if name.endswith("::scale"):
            continue
        if name + "::scale" in raw:
            a = a.astype(np.float32) * raw[name + "::scale"]
        out[name] = a.astype(np.float32) if a.dtype.kind == "f" else a
    return out


def read_weights(path):
    path = pathlib.Path(path)
    if path.suffix == ".npz":
        with np.load(path, allow_pickle=False) as z:
            return {k: z[k] for k in z.files}
    if path.suffix in (".pt", ".pth"):
        import torch
        state = torch.load(path, map_location="cpu", weights_only=True)
        return {k: v.detach().cpu().numpy() for k, v in state.items()}
    raise ValueError("weights must be a .npz, .pt or .pth file")


def embed(weights_path, bot_path, dtype="float16"):
    """Rewrites the WEIGHTS = "" line of a bot file. Returns the file's new size in bytes."""
    bot_path = pathlib.Path(bot_path)
    source = bot_path.read_text(encoding="utf-8")
    if len(_LINE.findall(source)) != 1:
        raise ValueError(f'{bot_path} needs exactly one line that says WEIGHTS = ""')
    text = pack_weights(read_weights(weights_path), dtype)
    new = _LINE.sub(lambda _: f'WEIGHTS = "{text}"', source)
    size = len(new.encode())
    if size > MAX_BYTES:
        raise ValueError(f"the file would be {size / 1024 / 1024:.2f} MB; the limit is 1 MB. Try --dtype int8 or a smaller network")
    bot_path.write_text(new, encoding="utf-8")
    return size
