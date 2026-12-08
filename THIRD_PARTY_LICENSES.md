# Third-Party Licenses & Model Attributions (Lumina-IMTVec v3.0.0)

## 1. Self-Trained ONNX Model (1 Self-Contained Model, Zero External Data)

| Model File | Bytes | SHA-256 | License |
| :--- | ---: | :--- | :--- |
| `boundary_contour_v4.onnx` (Stage-1 V4 26-ch CNN) | 3,863,156 | `f792f6a6843ba5b0945aafe8654a0ffd22b208901f1b8cb375573c04fff8dff4` | `CC-BY-NC-SA-4.0` (Non-Commercial) |

`boundary_contour_v4.onnx` is a 100% self-contained single-file ONNX graph verified with zero external tensor references (`external_data` count = 0) and zero PyTorch runtime dependency. Legacy Stage-2 and auxiliary models from v2.x have been completely removed.

## 2. Upstream & SDK Attributions
- **Lumina-Vec** (`Copyright 2026 MESFET5198`, `Apache-2.0`): Original Web UI / color utility inspiration preserved in `NOTICE` and `LICENSE-APACHE-2.0`.
- **`@lumina/workshop-sdk`** (`v1.1.0`): Official Lumina Studio Workshop host SDK bundled in `ui/index.html`; upstream license text preserved in the archive `LICENSE`.

## 3. Core Python Runtime Dependencies
| Package | Version | License (SPDX) | Purpose |
| :--- | :--- | :--- | :--- |
| `onnxruntime` / `onnxruntime-directml` | `>=1.22.0` | `MIT` | Pure ONNX CPU / DirectML GPU inference (`disable_telemetry_events()` enabled) |
| `numpy` | `>=2.2.0` | `BSD-3-Clause` | Vectorized array & linear algebra |
| `scipy` | `>=1.15.0` | `BSD-3-Clause` | Distance transforms & KD-trees |
| `opencv-python-headless` | `>=4.11.0` | `Apache-2.0` | Resizing, morphology, edge-preserving filters |
| `scikit-image` | `>=0.25.0` | `BSD-3-Clause` | Connected-component region labeling |
| `Pillow` | `>=13.0.0` | `MIT-CMU` | Safe format-restricted image decoding (`PNG`/`JPEG`/`WEBP`, 40 MP pre-load cap) |
