# Third-Party Licenses & Model Attributions (Lumina-IMTVec v2.1.1)

## 1. Self-Trained ONNX Models (5 Self-Contained Models, Zero External Data)

| Model File | Bytes | SHA-256 | License |
| :--- | ---: | :--- | :--- |
| `boundary_contour_v4.onnx` (26-ch) | 3,863,156 | `f792f6a6843ba5b0945aafe8654a0ffd22b208901f1b8cb375573c04fff8dff4` | `CC-BY-NC-SA-4.0` (Non-Commercial) |
| `heatmap_refiner_stage2.onnx` | 4,511,295 | `cc1778893f9023f5d95b568ffeb2d0bdcdd84cca80ed37ad6c5c21b19e515815` | `CC-BY-NC-SA-4.0` (Non-Commercial) |
| `feature_part.onnx` | 2,979,926 | `ea76c11e8f806bb94a8f4c63331e211fb804940a74753e7357c0fc1ce94363aa` | `CC-BY-NC-SA-4.0` (Non-Commercial) |
| `surface_style.onnx` | 882,912 | `7ac2ecc2a03391841554a3c27add76d49db4ef8401cd96404135a7e6247031b2` | `CC-BY-NC-SA-4.0` (Non-Commercial) |
| `element_grad.onnx` | 3,325,901 | `9547b978f734afb8116a7230765d877ccc8d28a66a3936a3a0d04cd871737969` | `CC-BY-NC-SA-4.0` (Non-Commercial) |

All 5 models are 100% self-contained single-file ONNX graphs verified by `onnx.checker.check_model` with zero external tensor references and zero PyTorch runtime dependency.

## 2. Upstream & SDK Attributions
- **Lumina-Vec** (`Copyright 2026 MESFET5198`, `Apache-2.0`): Original Web UI / color utility inspiration preserved in `NOTICE` and `LICENSE-APACHE-2.0`.
- **`@lumina/workshop-sdk`** (`v1.1.0`): Official Lumina Studio Workshop host SDK bundled in `ui/index.html`; upstream license text preserved in the archive `LICENSE`.

## 3. Core Python Runtime Dependencies
| Package | Version | License (SPDX) | Purpose |
| :--- | :--- | :--- | :--- |
| `onnxruntime` / `onnxruntime-directml` | `>=1.22.0` | `MIT` | Pure ONNX CPU / DirectML GPU inference (telemetry disabled) |
| `numpy` | `>=2.2.0` | `BSD-3-Clause` | Vectorized array & linear algebra |
| `scipy` | `>=1.15.0` | `BSD-3-Clause` | Distance transforms, KD-trees, graph ops |
| `opencv-python-headless` | `>=4.11.0` | `Apache-2.0` | Connected components, morphology, bilateral filtering |
| `scikit-image` | `>=0.25.0` | `BSD-3-Clause` | Marching squares contours, skeletonization, watershed |
| `Pillow` | `>=13.0.0` | `MIT-CMU` | Safe image decoding |
| `shapely` | `>=2.1.0` | `BSD-3-Clause` | Planar polygon & geometry verification |
