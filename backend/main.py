"""Lumina Creative Workshop backend for Lumina-IMTVec (pure ONNX dual-layer SVG engine).

Exposes the ``vectorize`` operation over the Lumina Workshop backend control protocol (v1).
All 8 ONNX models are declared in ``manifest.json`` and supplied by the host via
``task.models``. Outputs:
  * ``svg``  - dual-layer gapless planar SVG (``image/svg+xml``)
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

from lumina_workshop_backend import Backend, TaskContext, TaskFailure

_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

_MODEL_FILENAMES: dict[str, str] = {
    "anime_part_seg": "anime_part_seg.onnx",
    "defect_repair_net": "defect_repair_net.onnx",
    "element_grad": "element_grad.onnx",
    "feature_part": "feature_part.onnx",
    "line_net": "line_net.onnx",
    "line_vector_net": "line_vector_net.onnx",
    "realesr_anime": "realesr_anime.onnx",
    "surface_style": "surface_style.onnx",
}

backend = Backend()


def _prepare_weights_dir(task: TaskContext) -> Path:
    """Resolve host-supplied model paths into one directory with canonical ONNX filenames."""
    models = getattr(task, "models", None) or {}
    if not models:
        env_dir = os.environ.get("LUMINA_WORKSHOP_MODELS_DIR") or os.environ.get("LUMINA_WEIGHTS_DIR")
        if env_dir and Path(env_dir).is_dir():
            return Path(env_dir)
        raise TaskFailure("missing-models", "Required ONNX model files were not provided by the host.")

    # Fast path: host already placed all models in a single directory with canonical names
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

    # Content-addressed fallback: hardlink (or copy) into task.work_dir/weights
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

    task.check_cancelled()
    task.progress(0, 100, "preparing")

    weights_dir = _prepare_weights_dir(task)
    os.environ["LUMINA_WEIGHTS_DIR"] = str(weights_dir)
    variant = getattr(task, "variant", None) or os.environ.get("LUMINA_WORKSHOP_BACKEND_VARIANT", "cpu")
    if variant == "cpu":
        os.environ["LUMINA_FORCE_CPU"] = "1"
    else:
        os.environ.pop("LUMINA_FORCE_CPU", None)

    from PIL import Image, UnidentifiedImageError
    from lumina_vec.feature_routing import clear_session_cache
    from lumina_vec.pipeline import vectorize

    try:
        with Image.open(io.BytesIO(raw)) as opened:
            opened.load()
            img = opened.copy()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise TaskFailure("invalid-image", "Could not decode the selected image.") from exc

    if img.width * img.height > 40_000_000:
        raise TaskFailure("image-too-large", "Image exceeds the 40 MP safety limit.")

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

    try:
        svg_text, preview_img = vectorize(
            img,
            progress=_on_progress,
            gradient_mode="clean",
            smooth_lines=smooth_lines,
            feature_routing=True,
            color_merge=color_merge,
            sr_scale=sr_scale,
        )
    except TaskFailure:
        raise
    except Exception as exc:
        raise TaskFailure("vectorize-failed", f"Vectorization failed: {type(exc).__name__}") from exc
    finally:
        try:
            clear_session_cache()
        except Exception:
            pass

    task.check_cancelled()
    task.progress(96, 100, "writing")

    svg_bytes = svg_text.encode("utf-8")
    if not svg_bytes:
        raise TaskFailure("empty-output", "Vectorization produced an empty SVG.")

    png_buf = io.BytesIO()
    preview_out = preview_img if preview_img.mode == "RGBA" else preview_img.convert("RGB")
    preview_out.save(png_buf, format="PNG")
    png_bytes = png_buf.getvalue()
    w, h = preview_out.size

    path_count = svg_text.count("<path")
    color_count = len(set(m.lower() for m in re.findall(r'(?:fill|stroke)="(#[0-9a-fA-F]{6})"', svg_text)))
    meta_bytes = json.dumps(
        {
            "width": w,
            "height": h,
            "paths": path_count,
            "colors": color_count,
            "colorMerge": color_merge,
            "smoothLines": smooth_lines,
            "srScale": sr_scale,
            "variant": variant,
        },
        ensure_ascii=False,
    ).encode("utf-8")

    task.write_output("svg", "result.svg", "image/svg+xml", svg_bytes)
    task.write_output("png", "preview.png", "image/png", png_bytes)
    task.write_output("meta", "meta.json", "application/json", meta_bytes)
    task.progress(100, 100, "done")


if __name__ == "__main__":
    backend.serve()
