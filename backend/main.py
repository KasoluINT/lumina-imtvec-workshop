"""Lumina Creative Workshop backend for Lumina-IMTVec v3.0.0
(Single-model Stage-1 V4 26-ch CNN Subpixel Shared-Boundary Planar SVG engine).

Uses ONLY 1 self-contained ONNX model (`boundary_contour_v4.onnx`) declared in
``manifest.json`` and supplied by the host via ``task.models``. Outputs:
  * ``svg``  - single-layer zero-overlap subpixel planar L/A/Q/C SVG (``image/svg+xml``)
  * ``png``  - rendered RGB/RGBA preview matching the SVG canvas (``image/png``)
  * ``meta`` - JSON summary (dimensions, path/color/gradient counts, tier, options)
"""
from __future__ import annotations

import io
import json
import os
import sys
from pathlib import Path

import numpy as np
from lumina_workshop_backend import Backend, TaskCancelled, TaskContext, TaskFailure

_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

_MODEL_ID = "boundary_contour_v4"
_MODEL_FILENAME = "boundary_contour_v4.onnx"

backend = Backend()


def _resolve_v4_model_path(task: TaskContext) -> Path:
    """Resolve the host-supplied `boundary_contour_v4.onnx` model file."""
    models = getattr(task, "models", None) or {}
    if models:
        p = models.get(_MODEL_ID)
        if p is None or not Path(p).is_file():
            raise TaskFailure("missing-models", f"Required model '{_MODEL_ID}' is missing.")
        return Path(p)

    env_dir = os.environ.get("LUMINA_WORKSHOP_MODELS_DIR") or os.environ.get("LUMINA_WEIGHTS_DIR")
    if env_dir:
        cand = Path(env_dir) / _MODEL_FILENAME
        if cand.is_file():
            return cand
    raise TaskFailure("missing-models", "Required ONNX model file was not provided by the host.")


@backend.operation("vectorize")
def vectorize_op(task: TaskContext) -> None:
    if "image" not in task.inputs:
        raise TaskFailure("missing-input", "No input image was provided.")
    raw = task.inputs["image"].read_bytes()
    if not raw:
        raise TaskFailure("empty-input", "The selected image is empty.")

    params = task.params if isinstance(task.params, dict) else {}

    raw_tier = str(params.get("colorTier", "high")).strip().lower()
    color_tier = raw_tier if raw_tier in ("low", "medium", "high", "ultra") else "high"

    raw_gmode = str(params.get("gradientMode", "solid")).strip().lower()
    gradient_mode = raw_gmode if raw_gmode in ("solid", "svg_gradient") else "solid"

    gap_filler = bool(params.get("gapFiller", False))
    gap_filler_width = 1.0 if gap_filler else 0.0

    tol_override: float | None = None
    if "tol" in params and params["tol"] is not None:
        try:
            v = float(params["tol"])
            if np.isfinite(v):
                tol_override = round(max(0.15, min(0.60, v)), 2)
        except (TypeError, ValueError):
            tol_override = None

    task.check_cancelled()
    task.progress(0, 100, "preparing")

    v4_onnx_path = _resolve_v4_model_path(task)
    os.environ["LUMINA_DISABLE_CPP"] = "1"
    variant = getattr(task, "variant", None) or os.environ.get("LUMINA_WORKSHOP_BACKEND_VARIANT", "cpu")
    if variant == "cpu":
        os.environ["LUMINA_FORCE_CPU"] = "1"
    else:
        os.environ.pop("LUMINA_FORCE_CPU", None)

    from PIL import Image, UnidentifiedImageError
    from core.line_net import clear_ort_cache
    from core.vectorizer import vectorize_pil_subpixel

    # Restrict accepted formats and enforce 40 MP safety cap BEFORE full pixel decode/load
    try:
        with Image.open(io.BytesIO(raw), formats=("PNG", "JPEG", "WEBP")) as opened:
            if opened.width * opened.height > 40_000_000:
                raise TaskFailure("image-too-large", "Image exceeds the 40 MP safety limit.")
            opened.load()
            img = opened.copy()
    except (TaskFailure, TaskCancelled):
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise TaskFailure("invalid-image", "Could not decode the selected image.") from exc

    def _on_progress(frac: float, phase: str = "") -> None:
        task.check_cancelled()
        pct = max(1, min(95, int(round(float(frac) * 95.0))))
        task.progress(pct, 100, phase or "working")

    try:
        res = vectorize_pil_subpixel(
            img,
            v4_onnx_path=v4_onnx_path,
            color_tier=color_tier,
            tol=tol_override,
            gap_filler_width=gap_filler_width,
            gradient_mode=gradient_mode,
            progress_cb=_on_progress,
        )
    except (TaskFailure, TaskCancelled):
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

    svg_bytes = res.svg_text.encode("utf-8")
    if not svg_bytes:
        raise TaskFailure("empty-output", "Vectorization produced an empty SVG.")

    mode = "RGBA" if res.has_transparency else "RGB"
    preview_out = Image.fromarray(res.preview_image, mode=mode)
    png_buf = io.BytesIO()
    preview_out.save(png_buf, format="PNG")
    png_bytes = png_buf.getvalue()

    meta_bytes = json.dumps(
        {
            "width": res.width,
            "height": res.height,
            "paths": res.n_regions,
            "chains": res.n_chains,
            "colors": res.n_colors,
            "colorTier": res.color_tier,
            "maxGradSteps": res.max_grad_steps,
            "gradientMode": res.gradient_mode,
            "gapFiller": gap_filler,
            "gapFillerWidth": res.gap_filler_width,
            "linearGradients": res.n_linear_grads,
            "radialGradients": res.n_radial_grads,
            "hasTransparency": res.has_transparency,
            "tol": tol_override,
            "variant": variant,
            "engine": "lumina-imtvec-subpixel-v3.0.1",
        },
        ensure_ascii=False,
    ).encode("utf-8")

    task.write_output("svg", "result.svg", "image/svg+xml", svg_bytes)
    task.write_output("png", "preview.png", "image/png", png_bytes)
    task.write_output("meta", "meta.json", "application/json", meta_bytes)
    task.progress(100, 100, "done")


if __name__ == "__main__":
    backend.serve()
