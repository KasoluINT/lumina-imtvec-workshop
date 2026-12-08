# Lumina-IMTVec v3.0.1 · Lumina Studio Creative Workshop Module

**Module ID:** `community.lumina-imtvec`  
**Version:** `3.0.1`  
**Publisher:** `KasoluINT`  
**Upstream Engine:** [KasoluINT/Lumina-IMTVec](https://github.com/KasoluINT/Lumina-IMTVec)

## What's New in v3.0.0 (`Subpixel-Vec`)
- **Single-Model Stage-1 V4 Architecture (`3.86 MB`, 4× Lighter)**: Replaces the legacy 5-model dual-layer ink-extraction pipeline (`15.56 MB`) with **1 self-contained Stage-1 V4 26-ch ONNX model** (`boundary_contour_v4.onnx`, zero external tensor data, zero PyTorch dependency).
- **Subpixel Shared-Boundary Planar Engine (`L / A / Q / C`)**: Eliminates ink-ribbon splitting artifacts by fitting every shared region boundary once using exact analytical reversal (`0.0 px²` overlap) with CIE linear-toe OKLab quantization, smooth T-junction continuation, and RGBA transparency preservation.
- **4 Per-Region Gradient Stratification Tiers**: `低 (≤3 阶)` / `中 (≤5 阶)` / `高 (≤8 阶，默认)` / `极致 (≤14 阶)` plus dual output modes (`纯色平滑分层` default for Lumina 3D stacked-color printing, and `真 SVG 渐变` with `<linearGradient>` + elliptical `<radialGradient>`).
- **Optional Anti-Seam Underlay Toggle**: Defaults to pure `0.0 px` zero-overlap fills for Lumina Converter; optionally enables a `1.0 px` underlay stroke to suppress WebView/browser anti-aliasing hairline seams.
- **Security & Compliance Hardening**:
  1. Zero `subprocess`, zero `nvidia-smi`, zero native `.dll` binaries in archive, and zero file writes outside `task.work_dir`; `manifest.json` `capabilities` stays `[]`.
  2. Explicitly calls `onnxruntime.disable_telemetry_events()` before session creation.
  3. Restricts `Image.open(..., formats=("PNG", "JPEG", "WEBP"))` and enforces the 40 MP safety cap before `load()`/`copy()` on patched `Pillow 13.0.0` (`GHSA-wqgw-9xfh-qf2g`).
  4. Discloses license scope **before install** (`manifest.json` `permissions[0].reason` + `backend.models[0].license`) and **before conversion** (Workshop UI license notice + bundled `LICENSE`).

## Licenses
- Source code (`backend/`, `src/`, `scripts/`): **Apache License 2.0** (`LICENSE-APACHE-2.0`).
- Self-trained ONNX model weight (`boundary_contour_v4.onnx`): **CC-BY-NC-SA-4.0** (Non-Commercial; see `COMMERCIAL-LICENSE.md`). Users retain full copyright to their own source artwork.
