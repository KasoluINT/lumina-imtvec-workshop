"""Pure-Python fallback implementation of `field_tracer_cpp` for Lumina Studio Workshop
(zero native binaries, zero subprocess calls, zero PyTorch).
"""
from __future__ import annotations

import math
import numpy as np


def consolidate_lab_palette_cpp(
    labs: np.ndarray,
    chroma_weight: float = 2.0,
    tol: float = 0.08,
) -> tuple[np.ndarray, np.ndarray]:
    """Greedy chroma-weighted OKLab palette consolidation (pure NumPy)."""
    arr = np.asarray(labs, dtype=np.float32)
    n = len(arr)
    if n == 0:
        return np.zeros((0,), dtype=np.int32), np.zeros((0, 3), dtype=np.float32)
    cw = float(chroma_weight)
    t2 = float(tol) * float(tol)
    centers: list[np.ndarray] = []
    idx_out = np.zeros(n, dtype=np.int32)
    for i in range(n):
        v = arr[i]
        best_c = -1
        best_d2 = t2
        for ci, c in enumerate(centers):
            dl = float(v[0] - c[0])
            da = float(v[1] - c[1]) * cw
            db = float(v[2] - c[2]) * cw
            d2 = dl * dl + da * da + db * db
            if d2 <= best_d2:
                best_d2 = d2
                best_c = ci
        if best_c >= 0:
            idx_out[i] = best_c
        else:
            idx_out[i] = len(centers)
            centers.append(v.copy())
    return idx_out, np.asarray(centers, dtype=np.float32)


def sample_mixed_path_cpp(kinds: np.ndarray, ctrl: np.ndarray, step: float = 0.5) -> np.ndarray:
    """Sample mixed L/Q/C BezierPath arrays at ~`step` px intervals (pure NumPy)."""
    n_seg = len(kinds)
    if n_seg == 0:
        return np.zeros((0, 2), dtype=np.float64)
    st = max(float(step), 0.1)
    parts: list[np.ndarray] = []
    for i in range(n_seg):
        k = int(kinds[i])
        c = ctrl[i]
        if k == 0:  # Line: c[0] -> c[1]
            p0, p1 = c[0], c[1]
            d = float(math.hypot(p1[0] - p0[0], p1[1] - p0[1]))
            n = max(1, int(math.ceil(d / st)))
            ts = np.linspace(0.0 if i == 0 else 1.0 / n, 1.0, n + (1 if i == 0 else 0))[:, None]
            parts.append(p0 * (1.0 - ts) + p1 * ts)
        elif k == 1:  # Quad: c[0], c[1], c[2]
            p0, p1, p2 = c[0], c[1], c[2]
            d = float(math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + math.hypot(p2[0] - p1[0], p2[1] - p1[1]))
            n = max(2, int(math.ceil(d / st)))
            t = np.linspace(0.0 if i == 0 else 1.0 / n, 1.0, n + (1 if i == 0 else 0))[:, None]
            mt = 1.0 - t
            parts.append((mt * mt) * p0 + (2.0 * mt * t) * p1 + (t * t) * p2)
        else:  # Cubic (k==2) or Arc cubic-ctrl (k==3): c[0..3]
            p0, p1, p2, p3 = c[0], c[1], c[2], c[3]
            d = float(
                math.hypot(p1[0] - p0[0], p1[1] - p0[1])
                + math.hypot(p2[0] - p1[0], p2[1] - p1[1])
                + math.hypot(p3[0] - p2[0], p3[1] - p2[1])
            )
            n = max(2, int(math.ceil(d / st)))
            t = np.linspace(0.0 if i == 0 else 1.0 / n, 1.0, n + (1 if i == 0 else 0))[:, None]
            mt = 1.0 - t
            parts.append((mt ** 3) * p0 + 3.0 * (mt ** 2) * t * p1 + 3.0 * mt * (t ** 2) * p2 + (t ** 3) * p3)
    return np.vstack(parts) if parts else np.zeros((0, 2), dtype=np.float64)


def simplify_bezier_batch_cpp(
    kinds: np.ndarray,
    ctrl: np.ndarray,
    *,
    allow_span_merge: bool = True,
    merge_tol: float = 0.05,
    quad_tol: float = 0.02,
) -> tuple[np.ndarray, np.ndarray]:
    """Pure-Python G1 cubic merge pass matching C++ batch simplifier."""
    from .bezier import _try_merge_g1_cubics

    n = len(kinds)
    if n == 0 or (not allow_span_merge):
        return np.asarray(kinds, dtype=np.uint8), np.asarray(ctrl, dtype=np.float64)

    out_k = [int(k) for k in kinds.tolist()]
    out_c = [np.asarray(c, dtype=np.float64) for c in ctrl]
    changed = True
    iters = 0
    while changed and len(out_k) >= 2 and iters < 4:
        changed = False
        iters += 1
        nk: list[int] = []
        nc: list[np.ndarray] = []
        i = 0
        while i < len(out_k):
            if i + 1 < len(out_k) and out_k[i] == 2 and out_k[i + 1] == 2:
                merged = _try_merge_g1_cubics(out_c[i], out_c[i + 1], merge_tol)
                if merged is not None:
                    nk.append(2)
                    nc.append(merged)
                    i += 2
                    changed = True
                    continue
            nk.append(out_k[i])
            nc.append(out_c[i])
            i += 1
        out_k, out_c = nk, nc
    return np.asarray(out_k, dtype=np.uint8), np.asarray(out_c, dtype=np.float64)


def extend_bevel_seams_component_cpp(*args, **kwargs) -> tuple[bool, tuple[int, int, int, int]]:
    """Safe no-op in pure-Python Workshop mode (prevents cross-boundary spills)."""
    return False, (0, 0, 0, 0)


def compile_component_rings_cpp(*args, **kwargs):
    raise RuntimeError("Pure-Python Workshop mode uses LBVEC_USE_CPP=0")


def compile_planar_color_shapes_cpp(*args, **kwargs):
    raise RuntimeError("Pure-Python Workshop mode uses LBVEC_USE_CPP=0")


def trace_v4_canvas_cpp(*args, **kwargs):
    raise RuntimeError("Pure-Python Workshop mode uses LBVEC_USE_CPP=0")
