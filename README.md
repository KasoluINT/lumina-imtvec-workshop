# Lumina-IMTVec v2.0.0 · Lumina Studio Creative Workshop Module

**Module ID:** `community.lumina-imtvec`  
**Version:** `2.0.0`  
**Publisher:** `KasoluINT`  
**Upstream Engine:** [KasoluINT/Lumina-IMTVec](https://github.com/KasoluINT/Lumina-IMTVec)

## What's New in v2.0.0 (Addressing Workshop PR #20 Review Feedback)
- **Next-Gen 25-ch Neural Field Engine (`BoundaryContourNetV4` + Stage-2 Refiner)**: Upgrades from 8 legacy models (`37.7 MB`) to **5 self-contained ONNX models (`14.8 MB`)** with zero external tensor data and zero PyTorch dependency.
- **Zero-Overlap Shared Half-Edge Planar SVG**: Layer-1 color compartments share exact Cubic Bézier boundaries (`0.0 px²` overlap) with continuous Layer-2 ink ribbons.
- **Security & Compliance Hardening**:
  1. Zero `subprocess`, zero `nvidia-smi`, and zero external debug file writes outside `task.work_dir`; `manifest.json` `capabilities` stays `[]`.
  2. Full license texts (`LICENSE`, `COMMERCIAL-LICENSE.md`, `NOTICE`, `THIRD_PARTY_LICENSES.md`, `LICENSE-APACHE-2.0`, `@lumina/workshop-sdk/LICENSE`) bundled into package `LICENSE`; all 5 model licenses unified to `CC-BY-NC-SA-4.0`.
  3. Explicitly calls `onnxruntime.disable_telemetry_events()` before session creation.
  4. Upgrades `Pillow` to `13.0.0` (`GHSA-wqgw-9xfh-qf2g` fixed) in both `pylock.toml` and `pylock.dml.toml`, restricts `Image.open(..., formats=("PNG", "JPEG", "WEBP"))`, and enforces the 40 MP cap before `load()`/`copy()`.

## Licenses
- Source code: **Apache License 2.0** (`LICENSE-APACHE-2.0`).
- Self-trained ONNX model weights & showcase outputs: **Non-Commercial Reference Only** (`CC-BY-NC-SA-4.0`, see `COMMERCIAL-LICENSE.md`).
