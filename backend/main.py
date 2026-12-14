"""Lumina Creative Workshop backend for Lumina-IMTVec v3.3.0
(V5-First Zero-Line-Break Structure Restoration + Adaptive Subpixel Planar SVG Engine).

Uses ONLY the 2 self-contained ONNX models declared in ``manifest.json`` and supplied by
the host via ``task.models``:
  * ``line_boundary_v5.onnx``     - 7-ch razor-sharp line-skeleton & boundary neural field
  * ``meta_param_predictor.onnx`` - lightweight adaptive meta-parameter residual predictor

Outputs:
  * ``svg``  - Lumina-native top-level `<path>` zero-overlap subpixel planar SVG (``image/svg+xml``)
  * ``png``  - rendered RGB/RGBA preview matching the SVG canvas (``image/png``)
  * ``meta`` - JSON summary (dimensions, path/color counts, tier, restoration/matting/border info)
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

_V5_MODEL_ID = "line_boundary_v5"
_V5_MODEL_FILENAME = "line_boundary_v5.onnx"
_META_MODEL_ID = "meta_param_predictor"
_META_MODEL_FILENAME = "meta_param_predictor.onnx"

backend = Backend()


def _resolve_model_paths(task: TaskContext) -> tuple[Path, Path | None]:
    """Resolve host-supplied V5 boundary ONNX (required) & adaptive meta ONNX (optional)."""
    models = getattr(task, "models", None) or {}
    if models:
        p_v5 = models.get(_V5_MODEL_ID)
        if p_v5 is None or not Path(p_v5).is_file():
            raise TaskFailure("missing-models", f"Required model '{_V5_MODEL_ID}' is missing.")
        p_meta = models.get(_META_MODEL_ID)
        meta_path = Path(p_meta) if (p_meta is not None and Path(p_meta).is_file()) else None
        return Path(p_v5), meta_path

    env_dir = os.environ.get("LUMINA_WORKSHOP_MODELS_DIR") or os.environ.get("LUMINA_WEIGHTS_DIR")
    if env_dir:
        d = Path(env_dir)
        cand_v5 = d / _V5_MODEL_FILENAME
        if cand_v5.is_file():
            cand_meta = d / _META_MODEL_FILENAME
            return cand_v5, cand_meta if cand_meta.is_file() else None
    raise TaskFailure("missing-models", "Required ONNX model file was not provided by the host.")


def _parse_float(params: dict, key: str, default: float, lo: float, hi: float) -> float:
    raw = params.get(key, default)
    if raw is None:
        return default
    try:
        v = float(raw)
        if not np.isfinite(v):
            return default
        return max(lo, min(hi, v))
    except (TypeError, ValueError):
        return default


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

    raw_prep = str(params.get("preprocessMode", "auto")).strip().lower()
    preprocess_mode = raw_prep if raw_prep in ("auto", "light", "heavy", "off") else "auto"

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

    min_region_area = _parse_float(params, "minRegionArea", 0.0, 0.0, 200.0)
    auto_matting = bool(params.get("autoMatting", False))
    matting_remove_holes = bool(params.get("mattingRemoveHoles", True))
    matting_tol = _parse_float(params, "mattingTol", 24.0, 6.0, 64.0)

    outer_border_enabled = bool(params.get("outerBorderEnabled", False))
    outer_border_width = _parse_float(params, "outerBorderWidth", 0.0, 0.0, 60.0)
    if not outer_border_enabled and "outerBorderEnabled" in params:
        outer_border_width = 0.0
    outer_border_color = str(params.get("outerBorderColor", "#ffffff") or "#ffffff").strip()

    task.check_cancelled()
    task.progress(0, 100, "preparing")

    v5_onnx_path, meta_onnx_path = _resolve_model_paths(task)
    os.environ["LUMINA_DISABLE_CPP"] = "1"
    variant = getattr(task, "variant", None) or os.environ.get("LUMINA_WORKSHOP_BACKEND_VARIANT", "cpu")
    if variant == "cpu":
        os.environ["LUMINA_FORCE_CPU"] = "1"
    else:
        os.environ.pop("LUMINA_FORCE_CPU", None)

    from PIL import Image, UnidentifiedImageError
    from core.adaptive_params import clear_meta_ort_cache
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
            v5_onnx_path=v5_onnx_path,
            meta_onnx_path=meta_onnx_path,
            color_tier=color_tier,
            tol=tol_override,
            preprocess_mode=preprocess_mode,
            gap_filler_width=gap_filler_width,
            min_region_area=min_region_area,
            gradient_mode=gradient_mode,
            output_profile="lumina" if gradient_mode == "solid" else "standard",
            auto_params="model",
            auto_matting=auto_matting,
            matting_remove_holes=matting_remove_holes,
            matting_tol=matting_tol,
            outer_border_width=outer_border_width,
            outer_border_color=outer_border_color,
            progress_cb=_on_progress,
        )
    except (TaskFailure, TaskCancelled):
        raise
    except Exception as exc:
        raise TaskFailure("vectorize-failed", f"Vectorization failed: {type(exc).__name__}") from exc
    finally:
        try:
            clear_ort_cache()
            clear_meta_ort_cache()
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
            "outputProfile": res.output_profile,
            "preprocessMode": preprocess_mode,
            "preprocessUsed": res.preprocess_used,
            "patinaScore": round(res.patina_score, 4),
            "adaptiveSource": res.adaptive_source,
            "gapFiller": gap_filler,
            "gapFillerWidth": res.gap_filler_width,
            "minRegionArea": min_region_area,
            "autoMatting": auto_matting,
            "mattingUsed": res.matting_used,
            "outerBorderWidth": res.outer_border_width,
            "outerBorderColor": res.outer_border_color,
            "linearGradients": res.n_linear_grads,
            "radialGradients": res.n_radial_grads,
            "hasTransparency": res.has_transparency,
            "tol": tol_override,
            "variant": variant,
            "engine": "lumina-imtvec-subpixel-v3.3.0",
        },
        ensure_ascii=False,
    ).encode("utf-8")

    task.write_output("svg", "result.svg", "image/svg+xml", svg_bytes)
    task.write_output("png", "preview.png", "image/png", png_bytes)
    task.write_output("meta", "meta.json", "application/json", meta_bytes)
    task.progress(100, 100, "done")


if __name__ == "__main__":
    backend.serve()
