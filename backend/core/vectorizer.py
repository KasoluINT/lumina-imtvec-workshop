"""Lumina-IMTVec v3.3.0 Creative Workshop Pure-Python Subpixel Shared-Boundary Planar Vectorizer.

Pipeline (pure-ONNX + pure-Python, zero native binaries, zero external downloads):
  1. Fast patina & compression assessment on untouched 1x RGB
  2. V5-First 7-ch LineBoundaryNetV5 ONNX + Analytical Geometric Stage-2 weak-line rescue
     on untouched 1x RGB (locks 100% of thin/faint hairlines before any smoothing)
  3. 0-MB V5-Guided 2x Structure Restoration (anti-ringing 2x + 4:2:0 OKLab chroma align +
     V5-barrier Geodesic Domain Transform + V5-gated 2D shock)
  4. Optional 0-MB V5-boundary-guided auto-matting + foreground despill
  5. Scale- & quality-adaptive meta-parameters via lightweight ONNX predictor (`meta_param_predictor.onnx`)
  6. Unified single-layer first-class skeleton + S-CIELAB & Mesopic CIEDE2000 JND + core/spine inverse-PSF
  7. Optional constant-distance colored die-cut outer border on transparent silhouettes
  8. Exact subpixel shared-boundary planar graph + L/A/Q/C shared-chain fitting + Lumina-native SVG
"""
from __future__ import annotations

from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
import math
from pathlib import Path
import time

import cv2
import numpy as np
from PIL import Image

from .adaptive_params import MetaParams, resolve_adaptive_config
from .auto_matting import (
    add_colored_outer_border_2x,
    compute_zero_weight_bg_mask_1x,
    despill_foreground_2x,
    hex_to_rgb_u8,
    normalize_hex_color,
    snap_bg_mask_to_planar_regions_2x,
)
from .cavity_color import srgb_to_toe_oklab
from .deblur_quant import segment_unified_planar_2x
from .line_boundary_v5 import infer_v5_field_onnx
from .planar_graph import extract_subpixel_planar_graph
from .preprocess import assess_patina_level, restore_structure_guided_2x
from .primitive_fit import _fmt, fit_shared_chain, primitives_to_svg_d, reverse_primitives
from .svg_gradient import (
    SvgFillSpec,
    build_svg_defs_and_fill_attr,
    fit_region_svg_fills,
    merge_gradient_regions_2x,
)

# 4 curated per-region gradient stratification & Plan A S-CIELAB tiers
COLOR_TIERS: dict[str, dict[str, object]] = {
    "low": {
        "label": "低",
        "max_grad_steps": 3,
        "max_stops": 3,
        "desc": "单区渐变最多 3 阶 · 赛璐璐硬分层 / 3D 打印精简友好",
        "target_colors": 56,
        "min_pal_dist": 0.026,
        "rd_scale": 1.45,
        "jnd_base": 4.6,
        "pal_merge_jnd": 4.0,
        "a_ricco": 20.0,
        "csf_small_gain": 9.0,
        "max_grad_rmse": 8.0,
        "tol": 0.36,
    },
    "medium": {
        "label": "中",
        "max_grad_steps": 5,
        "max_stops": 5,
        "desc": "单区渐变最多 5 阶 · 柔和均衡动漫分层与轻巧体积",
        "target_colors": 88,
        "min_pal_dist": 0.020,
        "rd_scale": 1.18,
        "jnd_base": 3.7,
        "pal_merge_jnd": 3.4,
        "a_ricco": 18.0,
        "csf_small_gain": 8.5,
        "max_grad_rmse": 6.8,
        "tol": 0.33,
    },
    "high": {
        "label": "高",
        "max_grad_steps": 8,
        "max_stops": 7,
        "desc": "单区渐变最多 8 阶 · 细腻腮红/肌肤光影（当前默认基准）",
        "target_colors": 128,
        "min_pal_dist": 0.015,
        "rd_scale": 1.00,
        "jnd_base": 3.0,
        "pal_merge_jnd": 2.8,
        "a_ricco": 16.0,
        "csf_small_gain": 8.0,
        "max_grad_rmse": 5.8,
        "tol": 0.30,
    },
    "ultra": {
        "label": "极致",
        "max_grad_steps": 14,
        "max_stops": 12,
        "desc": "单区渐变最多 14 阶 · 局部 PCA 微阶细分，近乎无断层",
        "target_colors": 224,
        "min_pal_dist": 0.008,
        "rd_scale": 0.62,
        "jnd_base": 2.0,
        "pal_merge_jnd": 1.7,
        "a_ricco": 10.0,
        "csf_small_gain": 6.0,
        "max_grad_rmse": 3.8,
        "tol": 0.24,
    },
}


@dataclass
class SubpixelVectorResult:
    svg_text: str
    preview_image: np.ndarray  # (H, W, 3) uint8 RGB or (H, W, 4) uint8 RGBA
    has_transparency: bool
    width: int
    height: int
    n_regions: int
    n_chains: int
    n_colors: int
    cmd_counts: dict[str, int]
    seconds: float
    color_tier: str = "high"
    max_grad_steps: int = 8
    gradient_mode: str = "solid"
    gap_filler_width: float = 0.0
    n_linear_grads: int = 0
    n_radial_grads: int = 0
    preprocess_used: str = "off"
    patina_score: float = 0.0
    adaptive_source: str = "heuristic"
    output_profile: str = "lumina"
    matting_used: str = "off"
    outer_border_width: float = 0.0
    outer_border_color: str = ""


def _sample_primitives_xy(start: tuple[float, float], prims: list[tuple]) -> list[tuple[float, float]]:
    """Sample compact representative polygon points along fitted L/A/Q/C primitives for area validation."""
    pts: list[tuple[float, float]] = [(float(start[0]), float(start[1]))]
    cx, cy = float(start[0]), float(start[1])
    for pr in prims:
        cmd = pr[0]
        if cmd == "L":
            ex, ey = float(pr[1]), float(pr[2])
            pts.append((ex, ey))
            cx, cy = ex, ey
        elif cmd == "Q":
            qx, qy, ex, ey = float(pr[1]), float(pr[2]), float(pr[3]), float(pr[4])
            pts.append((0.25 * cx + 0.5 * qx + 0.25 * ex, 0.25 * cy + 0.5 * qy + 0.25 * ey))
            pts.append((ex, ey))
            cx, cy = ex, ey
        elif cmd == "C":
            x1, y1, x2, y2, ex, ey = (
                float(pr[1]), float(pr[2]), float(pr[3]), float(pr[4]), float(pr[5]), float(pr[6])
            )
            pts.append(
                (0.125 * cx + 0.375 * x1 + 0.375 * x2 + 0.125 * ex, 0.125 * cy + 0.375 * y1 + 0.375 * y2 + 0.125 * ey)
            )
            pts.append((ex, ey))
            cx, cy = ex, ey
        elif cmd == "A":
            r = abs(float(pr[1]))
            large_arc = int(pr[2])
            sweep = int(pr[3])
            ex, ey = float(pr[4]), float(pr[5])
            dx, dy = ex - cx, ey - cy
            chord = float(np.hypot(dx, dy))
            if chord > 1e-6:
                half = 0.5 * chord
                r_eff = max(r, half)
                d_c = float(np.sqrt(max(0.0, r_eff * r_eff - half * half)))
                sag = (r_eff + d_c) if large_arc else (r_eff - d_c)
                sgn = 1.0 if sweep == 1 else -1.0
                mx = 0.5 * (cx + ex) + sgn * sag * (dy / chord)
                my = 0.5 * (cy + ey) + sgn * sag * (-dx / chord)
                pts.append((mx, my))
            pts.append((ex, ey))
            cx, cy = ex, ey
    return pts


def resolve_tier_params(
    color_tier: str = "high",
    *,
    target_colors: int | None = None,
    tol: float | None = None,
    max_grad_rmse: float | None = None,
) -> dict[str, object]:
    key = str(color_tier or "high").strip().lower()
    if key not in COLOR_TIERS:
        key = "high"
    cfg = dict(COLOR_TIERS[key])
    cfg["tier_key"] = key
    if target_colors is not None:
        cfg["target_colors"] = max(8, min(256, int(target_colors)))
    if tol is not None:
        cfg["tol"] = max(0.10, min(1.50, float(tol)))
    if max_grad_rmse is not None:
        cfg["max_grad_rmse"] = max(1.5, min(18.0, float(max_grad_rmse)))
    return cfg


def _hex_to_rgb_arr(hx: str) -> np.ndarray:
    s = (hx or "#ffffff").strip().lstrip("#")
    if len(s) == 6:
        try:
            return np.array([int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16)], dtype=np.float64)
        except ValueError:
            pass
    return np.array([255.0, 255.0, 255.0], dtype=np.float64)


def render_preview_from_regions(
    reg_2x: np.ndarray,
    reg_pal: np.ndarray,
    pal_rgbs: np.ndarray,
    fill_specs: list[SvgFillSpec] | None,
    w: int,
    h: int,
    *,
    trans_rids: set[int] | None = None,
) -> tuple[np.ndarray, bool]:
    """Render an exact 2x-supersampled preview matching solid/linear/radial SVG fills, downsampled to 1x."""
    n_reg = len(reg_pal)
    if fill_specs is not None and len(fill_specs) == n_reg:
        reg_cols = np.clip(
            np.rint(np.stack([_hex_to_rgb_arr(sp.solid_hex) for sp in fill_specs], axis=0)), 0, 255
        ).astype(np.uint8)
    else:
        reg_cols = pal_rgbs[reg_pal]  # (n_reg, 3) uint8
    canvas_2x = reg_cols[reg_2x].copy()  # (2H, 2W, 3) uint8

    if fill_specs is not None:
        grad_rids = [
            rid
            for rid, sp in enumerate(fill_specs)
            if sp.kind in ("linear", "radial", "radial_ellip")
            and sp.stops
            and len(sp.stops) >= 2
            and (not trans_rids or rid not in trans_rids)
        ]
        if grad_rids:
            is_grad = np.zeros(n_reg, dtype=bool)
            for rid in grad_rids:
                if rid < n_reg:
                    is_grad[rid] = True
            ys, xs = np.nonzero(is_grad[reg_2x])
            if len(ys) > 0:
                r_ids = reg_2x[ys, xs]
                order = np.argsort(r_ids, kind="mergesort")
                r_s = r_ids[order]
                ys_s = ys[order]
                xs_s = xs[order]
                u_r, starts, counts = np.unique(r_s, return_index=True, return_counts=True)
                for rid, s0, cnt in zip(u_r.tolist(), starts.tolist(), counts.tolist()):
                    sp = fill_specs[rid]
                    if not sp.stops or len(sp.stops) < 2:
                        continue
                    yi = ys_s[s0 : s0 + cnt]
                    xi = xs_s[s0 : s0 + cnt]
                    x1 = (xi.astype(np.float64) + 0.5) * 0.5
                    y1 = (yi.astype(np.float64) + 0.5) * 0.5
                    if sp.kind == "linear":
                        gx1, gy1, gx2, gy2 = sp.geom
                        dx, dy = gx2 - gx1, gy2 - gy1
                        den = dx * dx + dy * dy
                        if den <= 1e-12:
                            u = np.zeros_like(x1)
                        else:
                            u = np.clip(((x1 - gx1) * dx + (y1 - gy1) * dy) / den, 0.0, 1.0)
                    elif sp.kind == "radial":
                        cx, cy, rad = sp.geom
                        u = np.clip(np.hypot(x1 - cx, y1 - cy) / max(rad, 1e-6), 0.0, 1.0)
                    else:  # radial_ellip
                        cx, cy, deg, rx, ry = sp.geom
                        ang = math.radians(deg)
                        ca, sa = math.cos(ang), math.sin(ang)
                        dx = x1 - cx
                        dy = y1 - cy
                        lx = dx * ca + dy * sa
                        ly = -dx * sa + dy * ca
                        u = np.clip(np.hypot(lx / max(rx, 1e-6), ly / max(ry, 1e-6)), 0.0, 1.0)

                    stop_u = np.array([st[0] for st in sp.stops], dtype=np.float64)
                    stop_rgb = np.stack([_hex_to_rgb_arr(st[1]) for st in sp.stops], axis=0)
                    out_rgb = np.empty((cnt, 3), dtype=np.uint8)
                    for c in range(3):
                        out_rgb[:, c] = np.clip(np.rint(np.interp(u, stop_u, stop_rgb[:, c])), 0, 255).astype(np.uint8)
                    canvas_2x[yi, xi] = out_rgb

    if trans_rids:
        t_lut = np.zeros(n_reg, dtype=bool)
        for rid in trans_rids:
            if 0 <= rid < n_reg:
                t_lut[rid] = True
        opaque_2x = (~t_lut[reg_2x]).astype(np.float32)
        premul = np.empty((canvas_2x.shape[0], canvas_2x.shape[1], 4), dtype=np.float32)
        premul[:, :, :3] = canvas_2x.astype(np.float32) * opaque_2x[:, :, None]
        premul[:, :, 3] = opaque_2x * 255.0
        down = cv2.resize(premul, (w, h), interpolation=cv2.INTER_AREA)
        a_out = np.clip(np.rint(down[:, :, 3]), 0, 255).astype(np.uint8)
        rgb_out = np.zeros((h, w, 3), dtype=np.uint8)
        nz = down[:, :, 3] > 1e-3
        if np.any(nz):
            scale = 255.0 / down[:, :, 3][nz]
            rgb_out[nz] = np.clip(np.rint(down[:, :, :3][nz] * scale[:, None]), 0, 255).astype(np.uint8)
        rgba_out = np.dstack([rgb_out, a_out])
        return rgba_out, True

    rgb_1x = cv2.resize(canvas_2x, (w, h), interpolation=cv2.INTER_AREA)
    return rgb_1x, False


def vectorize_pil_subpixel(
    img: Image.Image,
    *,
    v5_onnx_path: Path,
    meta_onnx_path: Path | None = None,
    color_tier: str = "high",
    target_colors: int | None = None,
    tol: float | None = None,
    preprocess_mode: str = "auto",
    unmix_iters: int = 2,
    n_taubin: int = 8,
    gap_filler_width: float = 0.0,
    min_region_area: float = 0.0,
    gradient_mode: str = "solid",
    output_profile: str = "auto",
    max_grad_rmse: float | None = None,
    auto_params: str = "model",
    meta_override: MetaParams | None = None,
    auto_matting: bool = False,
    matting_remove_holes: bool = True,
    matting_tol: float = 24.0,
    outer_border_width: float = 0.0,
    outer_border_color: str = "#ffffff",
    progress_cb: Callable[[float, str], None] | None = None,
) -> SubpixelVectorResult:
    """Vectorize a decoded PIL image with Lumina-IMTVec v3.3.0 V5-First zero-line-break engine."""
    t0 = time.perf_counter()
    tier = resolve_tier_params(
        color_tier,
        target_colors=target_colors,
        tol=tol,
        max_grad_rmse=max_grad_rmse,
    )
    eff_colors = int(tier["target_colors"])
    exact_target_colors: int | None = (
        max(8, min(256, int(target_colors))) if target_colors is not None else None
    )
    eff_tol = float(tier["tol"])
    eff_min_pal_dist = float(tier["min_pal_dist"])
    eff_rd_scale = float(tier["rd_scale"])
    eff_jnd_base = float(tier.get("jnd_base", 3.0))
    eff_pal_jnd = float(tier.get("pal_merge_jnd", 2.8))
    tier_default_colors = int(COLOR_TIERS[str(tier["tier_key"])]["target_colors"])
    if exact_target_colors is not None and exact_target_colors > max(95, tier_default_colors):
        eff_pal_jnd = min(eff_pal_jnd, 2.8 * ((95.0 / float(exact_target_colors)) ** 0.65))
    eff_a_ricco = float(tier.get("a_ricco", 16.0))
    eff_csf_gain = float(tier.get("csf_small_gain", 8.0))
    eff_grad_rmse = float(tier["max_grad_rmse"])
    eff_max_steps = int(tier["max_grad_steps"])
    eff_max_stops = int(tier["max_stops"])

    gmode_raw = str(gradient_mode or "solid").strip().lower()
    if gmode_raw == "svg_gradient":
        gmode = "svg_gradient"
    else:
        gmode = "solid"

    prof_raw = str(output_profile or "auto").strip().lower()
    if prof_raw == "lumina":
        gmode = "solid"
        eff_profile = "lumina"
    elif prof_raw == "standard":
        eff_profile = "standard"
    else:
        eff_profile = "lumina" if gmode == "solid" else "standard"

    def _prog(p: float, phase: str) -> None:
        if progress_cb is not None:
            progress_cb(p, phase)

    _prog(0.05, "preparing")
    alpha_1x: np.ndarray | None = None
    bands = img.getbands()
    has_alpha_src = ("A" in bands) or ("a" in bands) or (img.info.get("transparency") is not None)
    if has_alpha_src:
        rgba = img.convert("RGBA")
        rgba_arr = np.asarray(rgba, dtype=np.uint8)
        a_ch = rgba_arr[:, :, 3]
        if bool(np.any(a_ch < 128)):
            alpha_1x = a_ch
            bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
            rgb = np.asarray(Image.alpha_composite(bg, rgba).convert("RGB"), dtype=np.uint8)
        else:
            rgb = rgba_arr[:, :, :3].copy()
    else:
        rgb = np.asarray(img.convert("RGB"), dtype=np.uint8)

    h, w = rgb.shape[:2]
    trans_2x: np.ndarray | None = None
    if alpha_1x is not None:
        alpha_2x = cv2.resize(alpha_1x, (w * 2, h * 2), interpolation=cv2.INTER_LINEAR)
        trans_2x = alpha_2x < 128
        if bool(np.all(trans_2x)):
            empty_svg = (
                '<?xml version="1.0" encoding="UTF-8"?>\n'
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n'
                "</svg>"
            )
            return SubpixelVectorResult(
                svg_text=empty_svg,
                preview_image=np.zeros((h, w, 4), dtype=np.uint8),
                has_transparency=True,
                width=w,
                height=h,
                n_regions=0,
                n_chains=0,
                n_colors=0,
                cmd_counts={},
                seconds=time.perf_counter() - t0,
                color_tier=str(tier["tier_key"]),
                max_grad_steps=eff_max_steps,
                gradient_mode=gmode,
                gap_filler_width=max(0.0, float(gap_filler_width)),
                preprocess_used="off",
                output_profile=eff_profile,
            )

    # 1. Fast patina / compression analysis on untouched 1x RGB
    patina = assess_patina_level(rgb)
    clean_1x = rgb

    # 2. V5-First 7-ch LineBoundaryNetV5 + Analytical Geometric Stage-2 Refiner on UNTOUCHED 1x image
    _prog(0.18, "analyzing")
    v5 = infer_v5_field_onnx(clean_1x, v5_onnx_path, refine_stage2=True)
    if alpha_1x is not None:
        trans_1x = (alpha_1x < 128).astype(np.uint8)
        k3 = np.ones((3, 3), dtype=np.uint8)
        sil_edge = (cv2.dilate(trans_1x, k3) != cv2.erode(trans_1x, k3)).astype(np.float32)
        v5.boundary = np.maximum(v5.boundary, sil_edge * 0.96)

    # 3. 0-MB V5-Guided 2x Structure Restoration (zero thin-line break)
    _prog(0.28, "restoring")
    prep = restore_structure_guided_2x(clean_1x, v5, mode=preprocess_mode, patina=patina)
    sr_2x = prep.sr_2x if prep.sr_2x is not None else cv2.resize(clean_1x, (w * 2, h * 2), interpolation=cv2.INTER_CUBIC)
    h2, w2 = sr_2x.shape[:2]

    # 4. Optional 0-MB V5-Boundary-Guided Automatic Background Matting
    auto_bg_1x: np.ndarray | None = None
    matting_used = "off"
    if bool(auto_matting) and trans_2x is None:
        _prog(0.34, "matting")
        bg_1x_cand, matting_used = compute_zero_weight_bg_mask_1x(
            clean_1x,
            v5.boundary,
            remove_holes=bool(matting_remove_holes),
            tol_rgb=float(matting_tol),
        )
        if bool(np.any(bg_1x_cand)):
            auto_bg_1x = bg_1x_cand
            bg_2x_init = cv2.resize(auto_bg_1x.astype(np.uint8), (w2, h2), interpolation=cv2.INTER_NEAREST) > 0
            sr_2x = despill_foreground_2x(sr_2x, bg_2x_init, max_dist_2x=5.0)
            k3 = np.ones((3, 3), dtype=np.uint8)
            sil_m = (cv2.dilate(auto_bg_1x.astype(np.uint8), k3) != cv2.erode(auto_bg_1x.astype(np.uint8), k3)).astype(
                np.float32
            )
            v5.boundary = np.maximum(v5.boundary, sil_m * 0.92)

    # 5. Scale- & Quality-Adaptive Meta-Parameter Resolution (Tier 1 heuristic + Tier 2 ONNX residual)
    adaptive_cfg = resolve_adaptive_config(
        clean_1x,
        v5,
        patina_score=float(prep.patina_score),
        mode=str(auto_params),
        meta_override=meta_override,
        onnx_path=meta_onnx_path,
    )
    eff_tol_used = eff_tol * float(adaptive_cfg.tol_scale)
    use_adaptive = str(auto_params).strip().lower() != "off" or meta_override is not None
    eff_taubin = max(4, min(16, int(round(float(n_taubin) * float(adaptive_cfg.n_taubin_scale)))))

    # 6. Unified Single-Layer First-Class Skeleton + S-CIELAB & Mesopic JND + Core/Spine Inverse-PSF
    _prog(0.46, "partitioning")
    reg_2x, reg_pal, pal_hexes, sr_clean_2x = segment_unified_planar_2x(
        sr_2x,
        v5,
        target_colors=eff_colors,
        exact_target_colors=exact_target_colors,
        unmix_iters=unmix_iters,
        rd_scale=eff_rd_scale,
        min_pal_dist=eff_min_pal_dist,
        max_grad_steps=eff_max_steps,
        subdivide_gradients=(eff_max_steps >= 10 and gmode == "solid"),
        jnd_base=eff_jnd_base,
        pal_merge_jnd=eff_pal_jnd,
        a_ricco=eff_a_ricco,
        csf_small_gain=eff_csf_gain,
        min_region_area_px=max(0.0, float(min_region_area)),
        adaptive_cfg=adaptive_cfg if use_adaptive else None,
    )

    # 7. Snap auto-matting mask cleanly & optionally add constant-distance colored outer border
    if auto_bg_1x is not None and bool(np.any(auto_bg_1x)):
        trans_2x = snap_bg_mask_to_planar_regions_2x(reg_2x, auto_bg_1x)

    eff_border_w = max(0.0, min(60.0, float(outer_border_width or 0.0)))
    eff_border_col = normalize_hex_color(outer_border_color, default="#ffffff") if eff_border_w > 0.0 else ""
    sentinel_hex = "#ffffff"
    applied_border_w = 0.0
    if trans_2x is not None and bool(np.any(trans_2x)) and eff_border_w > 0.0:
        _prog(0.56, "border")
        reg_2x, reg_pal, pal_hexes, trans_2x, sr_2x, v5.boundary = add_colored_outer_border_2x(
            reg_2x,
            reg_pal,
            pal_hexes,
            trans_2x,
            sr_2x,
            v5.boundary,
            border_width_px=eff_border_w,
            border_color=eff_border_col,
        )
        applied_border_w = eff_border_w
        br_u, bg_u, bb_u = hex_to_rgb_u8(eff_border_col)
        sentinel_hex = "#1c1c1c" if (0.299 * br_u + 0.587 * bg_u + 0.114 * bb_u) >= 128.0 else "#e4e4e4"

    # Isolate transparent exterior/holes cleanly before gradient merging & planar graph extraction
    trans_rids: set[int] = set()
    if trans_2x is not None and bool(np.any(trans_2x)):
        bg_pal_idx = len(pal_hexes)
        pal_hexes = list(pal_hexes) + [sentinel_hex]
        bg_rid_raw = int(reg_2x.max()) + 1
        reg_2x = np.where(trans_2x, bg_rid_raw, reg_2x).astype(np.int32)
        uniq_r, inv_r = np.unique(reg_2x, return_inverse=True)
        reg_2x = inv_r.reshape(h2, w2).astype(np.int32)
        new_reg_pal = np.empty(len(uniq_r), dtype=np.int32)
        for new_id, old_id in enumerate(uniq_r.tolist()):
            if old_id == bg_rid_raw:
                new_reg_pal[new_id] = bg_pal_idx
                trans_rids.add(new_id)
            else:
                new_reg_pal[new_id] = int(reg_pal[old_id])
        reg_pal = new_reg_pal

    pal_rgbs = np.array(
        [[int(hx[1:3], 16), int(hx[3:5], 16), int(hx[5:7], 16)] for hx in pal_hexes],
        dtype=np.uint8,
    )
    pal_gray = (0.299 * pal_rgbs[:, 0] + 0.587 * pal_rgbs[:, 1] + 0.114 * pal_rgbs[:, 2]).astype(np.float32) / 255.0
    pal_plab = srgb_to_toe_oklab(pal_rgbs)

    # 8. Optional True SVG Gradient Mode
    radial_hints: set[int] = set()
    if gmode == "svg_gradient":
        _prog(0.60, "merging")
        bnd_2x = cv2.resize(v5.boundary.astype(np.float32), (w2, h2), interpolation=cv2.INTER_LINEAR)
        if trans_2x is not None:
            bnd_2x = np.where(trans_2x, 1.0, bnd_2x)
        reg_2x, reg_pal, radial_hints = merge_gradient_regions_2x(
            reg_2x,
            reg_pal,
            pal_plab,
            sr_clean_2x,
            bnd_2x,
            max_grad_rmse=eff_grad_rmse,
        )
        if trans_2x is not None:
            n_cur = int(reg_2x.max()) + 1
            tot_cnt = np.bincount(reg_2x.ravel(), minlength=n_cur)
            t_cnt = np.bincount(reg_2x[trans_2x].ravel(), minlength=n_cur)
            trans_rids = {int(r) for r in range(n_cur) if tot_cnt[r] > 0 and t_cnt[r] > 0.5 * tot_cnt[r]}

    reg_gray = pal_gray[reg_pal]
    reg_plab = pal_plab[reg_pal]
    if gmode == "svg_gradient":
        n_cur = int(reg_2x.max()) + 1
        g_sr = (
            0.299 * sr_clean_2x[:, :, 0].astype(np.float64)
            + 0.587 * sr_clean_2x[:, :, 1].astype(np.float64)
            + 0.114 * sr_clean_2x[:, :, 2].astype(np.float64)
        ) / 255.0
        fl_g = reg_2x.ravel()
        cnt_g = np.maximum(np.bincount(fl_g, minlength=n_cur).astype(np.float64), 1.0)
        mu_g = np.bincount(fl_g, weights=g_sr.ravel(), minlength=n_cur) / cnt_g
        var_g = np.maximum(0.0, np.bincount(fl_g, weights=(g_sr.ravel() ** 2), minlength=n_cur) / cnt_g - mu_g * mu_g)
        reg_gray = np.where(np.sqrt(var_g) >= 0.035, -1.0, mu_g).astype(np.float32)

    # 9. Exact Topological Planar Shared-Boundary Graph + Subpixel & T-Junction Relaxation
    _prog(0.70, "topology")
    graph = extract_subpixel_planar_graph(
        reg_2x,
        sr_2x,
        v5,
        reg_gray=reg_gray,
        reg_plab=reg_plab,
        n_taubin=eff_taubin,
        disp_scale=float(adaptive_cfg.disp_scale),
        preserve_fine_rims=use_adaptive and adaptive_cfg.refine_halos,
    )

    fill_specs: list[SvgFillSpec] | None = None
    if gmode == "svg_gradient":
        fill_specs = fit_region_svg_fills(
            reg_2x,
            reg_pal,
            pal_hexes,
            sr_clean_2x,
            radial_hints=radial_hints,
            min_grad_area_2x=160,
            max_stops=eff_max_stops,
        )

    # 10. Fit EVERY Shared Chain ONCE (Pure Python L / A / Q / C + exact analytical reversal + shoelace area)
    _prog(0.84, "fitting")
    fitted_fwd_d: dict[int, tuple[tuple[float, float], str, float]] = {}
    fitted_rev_d: dict[int, tuple[tuple[float, float], str, float]] = {}
    cmd_counter: Counter[str] = Counter()
    for ch in graph.chains:
        ch_tol = max(eff_tol_used * 1.65, 0.50) if ch.is_soft_grad else eff_tol_used
        if ch.is_fine_rim:
            ch_tol = min(ch_tol, 0.10)
        start_f, prims_f = fit_shared_chain(ch, tol=ch_tol)
        start_r, prims_r = reverse_primitives(start_f, prims_f)
        pts_f = _sample_primitives_xy(start_f, prims_f)
        shoe_f = 0.0
        for idx_p in range(len(pts_f) - 1):
            x0_p, y0_p = pts_f[idx_p]
            x1_p, y1_p = pts_f[idx_p + 1]
            shoe_f += x0_p * y1_p - x1_p * y0_p
        fitted_fwd_d[ch.chain_id] = (start_f, primitives_to_svg_d(prims_f), shoe_f)
        fitted_rev_d[ch.chain_id] = (start_r, primitives_to_svg_d(prims_r), -shoe_f)
        for pr in prims_f:
            cmd_counter[pr[0]] += 1

    # 11. Assemble Region Paths (skipping degenerate zero-area loops cleanly)
    _prog(0.93, "writing")
    reg_areas = np.bincount(reg_2x.ravel(), minlength=graph.n_regions)
    reg_order = np.argsort(-reg_areas).tolist()

    defs_lines: list[str] = []
    region_paths: list[tuple[str, str]] = []
    used_colors: set[str] = set()
    n_lin_g = 0
    n_rad_g = 0

    for rid in reg_order:
        if rid in trans_rids:
            continue
        loops = graph.region_loops[rid]
        if not loops:
            continue
        subpaths: list[str] = []
        for loop_cids in loops:
            if not loop_cids:
                continue
            first_scid = loop_cids[0]
            first_entry = fitted_fwd_d[first_scid] if first_scid > 0 else fitted_rev_d[-first_scid]
            s_pt = first_entry[0]
            seg_strs = [f"M{_fmt(s_pt[0])} {_fmt(s_pt[1])}"]
            shoe_sum = 0.0
            for scid in loop_cids:
                entry = fitted_fwd_d[scid] if scid > 0 else fitted_rev_d[-scid]
                d_seg = entry[1]
                if d_seg:
                    seg_strs.append(d_seg)
                shoe_sum += entry[2]
            if 0.5 * abs(shoe_sum) < 1e-3:
                continue
            seg_strs.append("Z")
            subpaths.append("".join(seg_strs))
        if subpaths:
            if fill_specs is not None:
                sp = fill_specs[rid]
                fill_attr = build_svg_defs_and_fill_attr(rid, sp, defs_lines)
                if sp.kind == "linear" and fill_attr.startswith("url("):
                    n_lin_g += 1
                    used_colors.add(sp.solid_hex.lower())
                elif sp.kind in ("radial", "radial_ellip") and fill_attr.startswith("url("):
                    n_rad_g += 1
                    used_colors.add(sp.solid_hex.lower())
                else:
                    used_colors.add(fill_attr.lower())
            else:
                fill_attr = pal_hexes[int(reg_pal[rid])]
                used_colors.add(fill_attr.lower())
            region_paths.append((fill_attr, " ".join(subpaths)))

    # 12. Serialize Lumina-Native Top-Level `<path>` SVG (zero `<g>` wrappers & zero `<defs>` in `lumina` profile)
    svg_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">',
    ]
    gfw = max(0.0, float(gap_filler_width))
    has_trans_flag = bool(trans_rids)

    if eff_profile == "lumina" and not defs_lines:
        if gfw > 0.0:
            sw_s = _fmt(min(gfw, 1.0)) if has_trans_flag else "2"
            for fill_attr, d_str in reversed(region_paths):
                svg_lines.append(
                    f'<path class="qq3d-gap-filler" d="{d_str}" fill="none" stroke="{fill_attr}" '
                    f'stroke-width="{sw_s}" stroke-linejoin="round" stroke-linecap="round" '
                    f'vector-effect="non-scaling-stroke"/>'
                )
        for fill_attr, d_str in region_paths:
            svg_lines.append(f'<path fill="{fill_attr}" fill-rule="evenodd" stroke="none" d="{d_str}"/>')
    else:
        if defs_lines:
            svg_lines.append("  <defs>")
            svg_lines.extend(defs_lines)
            svg_lines.append("  </defs>")
        if gfw > 0.0:
            sw_s = _fmt(gfw)
            svg_lines.append('  <g id="gap-filler" class="qq3d-gap-filler">')
            for fill_attr, d_str in reversed(region_paths):
                svg_lines.append(
                    f'    <path class="qq3d-gap-filler" d="{d_str}" fill="none" stroke="{fill_attr}" '
                    f'stroke-width="{sw_s}" stroke-linejoin="round" stroke-linecap="round" '
                    f'vector-effect="non-scaling-stroke"/>'
                )
            svg_lines.append("  </g>")
        svg_lines.append('  <g id="planar-fills" stroke="none">')
        for fill_attr, d_str in region_paths:
            svg_lines.append(f'    <path fill="{fill_attr}" fill-rule="evenodd" stroke="none" d="{d_str}"/>')
        svg_lines.append("  </g>")
    svg_lines.append("</svg>")
    svg_text = "\n".join(svg_lines)

    preview_img, has_trans = render_preview_from_regions(
        reg_2x,
        reg_pal,
        pal_rgbs,
        fill_specs,
        w,
        h,
        trans_rids=trans_rids or None,
    )

    dt = time.perf_counter() - t0
    return SubpixelVectorResult(
        svg_text=svg_text,
        preview_image=preview_img,
        has_transparency=has_trans,
        width=w,
        height=h,
        n_regions=len(region_paths),
        n_chains=len(graph.chains),
        n_colors=len(used_colors),
        cmd_counts=dict(cmd_counter),
        seconds=dt,
        color_tier=str(tier["tier_key"]),
        max_grad_steps=eff_max_steps,
        gradient_mode=gmode,
        gap_filler_width=gfw,
        n_linear_grads=n_lin_g,
        n_radial_grads=n_rad_g,
        preprocess_used=prep.effective_mode,
        patina_score=float(prep.patina_score),
        adaptive_source=str(adaptive_cfg.meta.source),
        output_profile=eff_profile,
        matting_used=matting_used,
        outer_border_width=applied_border_w,
        outer_border_color=eff_border_col if applied_border_w > 0.0 else "",
    )
