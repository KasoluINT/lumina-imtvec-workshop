"""Lumina Creative Workshop backend for Lumina-IMTVec v2.0.0
(25-ch BoundaryContourNetV4 + Stage-2 Refiner pure-ONNX dual-layer planar SVG engine).

All 5 self-contained ONNX models are declared in ``manifest.json`` and supplied by the host via
``task.models``. Outputs:
  * ``svg``  - dual-layer zero-overlap planar Cubic Bezier SVG (``image/svg+xml``)
  * ``png``  - rendered RGBA/RGB preview matching the SVG canvas (``image/png``)
  * ``meta`` - JSON summary (dimensions, path count, color count, options)
"""
from __future__ import annotations

import io
import json
import os
import re
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np
from lumina_workshop_backend import Backend, TaskContext, TaskFailure

_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

_MODEL_FILENAMES: dict[str, str] = {
    "boundary_contour_v4": "boundary_contour_v4.onnx",
    "heatmap_refiner_stage2": "heatmap_refiner_stage2.onnx",
    "feature_part": "feature_part.onnx",
    "surface_style": "surface_style.onnx",
    "element_grad": "element_grad.onnx",
}

backend = Backend()


def _hex_to_rgb(hx: str) -> tuple[int, int, int]:
    s = (hx or "#ffffff").strip().lstrip("#")
    if len(s) == 6:
        try:
            return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))
        except ValueError:
            pass
    return (255, 255, 255)


def _render_shapes_preview_rgb(w: int, h: int, bg_hex: str, shapes: list) -> np.ndarray:
    """Fast pure-OpenCV 2x supersampled raster preview of dual-layer Bezier shapes (zero external renderer)."""
    s = 2 if max(w, h) <= 1600 else 1
    hs, ws = h * s, w * s
    bg = _hex_to_rgb(bg_hex)
    canvas = np.empty((hs, ws, 3), dtype=np.uint8)
    canvas[:, :, 0] = bg[0]
    canvas[:, :, 1] = bg[1]
    canvas[:, :, 2] = bg[2]
    for sh in shapes:
        pts_o = sh.outer_path.sample(step=1.0)
        if len(pts_o) < 3:
            continue
        col = _hex_to_rgb(sh.fill_hex)
        polys = [np.rint(pts_o * s).astype(np.int32)]
        for hp in sh.hole_paths:
            pts_h = hp.sample(step=1.0)
            if len(pts_h) >= 3:
                polys.append(np.rint(pts_h * s).astype(np.int32))
        cv2.fillPoly(canvas, polys, color=col, lineType=cv2.LINE_AA)
    if s > 1:
        canvas = cv2.resize(canvas, (w, h), interpolation=cv2.INTER_AREA)
    return canvas


def _prepare_weights_dir(task: TaskContext) -> Path:
    """Resolve host-supplied model paths into one directory with canonical ONNX filenames."""
    models = getattr(task, "models", None) or {}
    if not models:
        env_dir = os.environ.get("LUMINA_WORKSHOP_MODELS_DIR") or os.environ.get("LUMINA_WEIGHTS_DIR")
        if env_dir and Path(env_dir).is_dir():
            return Path(env_dir)
        raise TaskFailure("missing-models", "Required ONNX model files were not provided by the host.")

    parents: set[Path] = set()
    all_canonical = True
    for mid, fname in _MODEL_FILENAMES.items():
        p = models.get(mid)
        if p is None or not Path(p).is_file():
            raise TaskFailure("missing-models", f"Required model '{mid}' is missing.")
        p = Path(p)
        parents.add(p.parent)
        if p.name != fname:
            all_canonical = False
    if all_canonical and len(parents) == 1:
        return next(iter(parents))

    wdir = Path(task.work_dir) / "weights"
    wdir.mkdir(parents=True, exist_ok=True)
    for mid, fname in _MODEL_FILENAMES.items():
        src = Path(models[mid])
        dst = wdir / fname
        if dst.exists():
            continue
        try:
            os.link(src, dst)
        except OSError:
            shutil.copy2(src, dst)
    return wdir


@backend.operation("vectorize")
def vectorize_op(task: TaskContext) -> None:
    if "image" not in task.inputs:
        raise TaskFailure("missing-input", "No input image was provided.")
    raw = task.inputs["image"].read_bytes()
    if not raw:
        raise TaskFailure("empty-input", "The selected image is empty.")

    params = task.params if isinstance(task.params, dict) else {}
    color_merge = bool(params.get("colorMerge", True))
    smooth_lines = bool(params.get("smoothLines", True))
    req_scale = params.get("srScale", 2)
    try:
        sr_scale = float(req_scale)
    except (TypeError, ValueError):
        sr_scale = 2.0
    if sr_scale not in (2.0, 5.0):
        sr_scale = 2.0

    def _fparam(key: str, default: float, lo: float, hi: float) -> float:
        try:
            v = float(params.get(key, default))
            if not np.isfinite(v):
                return default
            return max(lo, min(hi, v))
        except (TypeError, ValueError):
            return default

    default_colors = 96 if color_merge else 128
    target_colors = int(round(_fparam("targetColors", float(default_colors), 48.0, 256.0)))
    ink_min = round(_fparam("inkMin", 1.4, 0.4, 6.0), 2)
    ink_max = round(max(ink_min, _fparam("inkMax", 3.3, 0.6, 10.0)), 2)
    osc_span = round(_fparam("oscSpan", 10.0 if smooth_lines else 0.0, 0.0, 30.0), 2)

    task.check_cancelled()
    task.progress(0, 100, "preparing")

    weights_dir = _prepare_weights_dir(task)
    os.environ["LUMINA_WEIGHTS_DIR"] = str(weights_dir)
    os.environ["LBVEC_USE_CPP"] = "0"
    variant = getattr(task, "variant", None) or os.environ.get("LUMINA_WORKSHOP_BACKEND_VARIANT", "cpu")
    if variant == "cpu":
        os.environ["LUMINA_FORCE_CPU"] = "1"
    else:
        os.environ.pop("LUMINA_FORCE_CPU", None)

    from PIL import Image, UnidentifiedImageError
    from core.layered_vec import vectorize_image_layered
    from core.line_net import clear_ort_cache

    # Restrict accepted formats and enforce 40 MP safety cap BEFORE full pixel decode/load
    try:
        with Image.open(io.BytesIO(raw), formats=("PNG", "JPEG", "WEBP")) as opened:
            if opened.width * opened.height > 40_000_000:
                raise TaskFailure("image-too-large", "Image exceeds the 40 MP safety limit.")
            opened.load()
            img = opened.copy()
    except TaskFailure:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise TaskFailure("invalid-image", "Could not decode the selected image.") from exc

    def _on_progress(frac: float, _label: str = "") -> None:
        task.check_cancelled()
        pct = max(1, min(95, int(round(float(frac) * 95.0))))
        if pct < 25:
            phase = "analyzing"
        elif pct < 60:
            phase = "partitioning"
        elif pct < 75:
            phase = "merging"
        else:
            phase = "fitting"
        task.progress(pct, 100, phase)

    bezier_tol = 0.34 if smooth_lines else 0.24

    try:
        res = vectorize_image_layered(
            img,
            bezier_tol=bezier_tol,
            target_colors=target_colors,
            preprocess="off",
            grad_envelope_scope="large",
            grad_max_line_len=36,
            ink_width_range=(ink_min, ink_max),
            osc_span_px=osc_span,
            progress_cb=_on_progress,
        )
    except TaskFailure:
        raise
    except Exception as exc:
        raise TaskFailure("vectorize-failed", f"Vectorization failed: {type(exc).__name__}") from exc
    finally:
        try:
            clear_ort_cache()
        except Exception:
            pass

    task.check_cancelled()
    task.progress(96, 100, "writing")

    svg_text = res.svg_text
    svg_bytes = svg_text.encode("utf-8")
    if not svg_bytes:
        raise TaskFailure("empty-output", "Vectorization produced an empty SVG.")

    preview_rgb = _render_shapes_preview_rgb(res.width, res.height, res.background_hex, res.shapes)
    preview_out = Image.fromarray(preview_rgb, mode="RGB")
    png_buf = io.BytesIO()
    preview_out.save(png_buf, format="PNG")
    png_bytes = png_buf.getvalue()

    path_count = svg_text.count("<path")
    color_count = len(set(m.lower() for m in re.findall(r'(?:fill|stroke)="(#[0-9a-fA-F]{6})"', svg_text)))
    meta_bytes = json.dumps(
        {
            "width": res.width,
            "height": res.height,
            "paths": path_count,
            "colors": color_count,
            "colorMerge": color_merge,
            "smoothLines": smooth_lines,
            "srScale": sr_scale,
            "targetColors": target_colors,
            "inkMin": ink_min,
            "inkMax": ink_max,
            "oscSpan": osc_span,
            "variant": variant,
            "engine": "lumina-imtvec-v2.1.0",
        },
        ensure_ascii=False,
    ).encode("utf-8")

    task.write_output("svg", "result.svg", "image/svg+xml", svg_bytes)
    task.write_output("png", "preview.png", "image/png", png_bytes)
    task.write_output("meta", "meta.json", "application/json", meta_bytes)
    task.progress(100, 100, "done")


if __name__ == "__main__":
    backend.serve()
