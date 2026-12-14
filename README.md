# Lumina-IMTVec v3.3.0 · Lumina Studio Creative Workshop Module

**Module ID:** `community.lumina-imtvec`  
**Version:** `3.3.0`  
**Publisher:** `KasoluINT`  
**Upstream Engine:** [KasoluINT/Lumina-IMTVec](https://github.com/KasoluINT/Lumina-IMTVec)

## What's New in v3.3.0 (`V5-First Zero-Line-Break & Auto-Matting`)
- **V5-First 7-ch Line-Boundary CNN + Analytical Stage-2 Refiner (`line_boundary_v5.onnx`, 8.52 MB)**: Runs on the untouched original 1× image BEFORE any denoising or smoothing so sub-pixel thin hairlines never break, paired with an analytical geometric Stage-2 weak-line rescuer and fog eraser.
- **0-MB V5-Guided Structure Restoration (`自动 / 轻度 / 强力 / 关闭`)**: Anti-ringing 2× upsampling + OKLab 4:2:0 chroma alignment + V5-barrier Geodesic Domain Transform + V5-gated 2D shock eliminates JPEG/WebP ringing and color bleed while locking thin strokes intact.
- **First-Class Skeleton + S-CIELAB & Mesopic CIEDE2000 JND + Core/Spine Inverse-PSF**: Unifies multi-colored beaded lines, eliminates dark-line red-shift, and fits straight edges cleanly without spurious arcs; automatically adapts thresholds via lightweight `meta_param_predictor.onnx` (`1.37 KB`).
- **0-MB Auto-Matting & Colored Die-Cut Outer Border**: Automatically removes solid, smooth-gradient, or fake checkerboard backgrounds with foreground despill and optional hole punching, plus an optional constant-distance colored outer border (`1..60 px`) for stickers and 3D badges.
- **Lumina-Native Top-Level `<path>` Output**: Outputs strictly top-level `<path>` elements with zero `<g>` wrappers and zero `<defs>` so Lumina Layer Studio hits its native fast parser cleanly with RGBA transparency preservation.
- **Security & Compliance Hardening**:
  1. Zero `subprocess`, zero `ctypes`, zero native `.dll` binaries in archive, and zero file writes outside `task.work_dir`; `manifest.json` `capabilities` stays `[]`.
  2. Explicitly calls `onnxruntime.disable_telemetry_events()` before session creation on every ONNX model.
  3. Restricts `Image.open(..., formats=("PNG", "JPEG", "WEBP"))` and enforces the 40 MP safety cap before `load()`/`copy()` on patched `Pillow 13.0.0`.
  4. Discloses license scope **before install** (`manifest.json` `permissions[0].reason` + `backend.models[*].license`) and **before conversion** (Workshop UI license notice + bundled `LICENSE`).

## Licenses
- Source code (`backend/`, `src/`, `scripts/`): **Apache License 2.0** (`LICENSE-APACHE-2.0`).
- Self-trained ONNX model weights (`line_boundary_v5.onnx`, `meta_param_predictor.onnx`): **CC-BY-NC-SA-4.0** (Non-Commercial; see `COMMERCIAL-LICENSE.md`). Users retain full copyright to their own source artwork.
