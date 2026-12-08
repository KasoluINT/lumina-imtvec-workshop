# Licensing Scope & Non-Commercial Notice (许可适用范围与非商用说明)

**Copyright (c) 2026 KasoluINT — Lumina-IMTVec v3.0.0**

## 1. Component-by-Component License Basis
| Component | License (SPDX) | Scope |
| :--- | :--- | :--- |
| Plugin Source Code (`backend/`, `src/`, `scripts/`) | `Apache-2.0` | Open-source code (derivative of `Lumina-Vec`, Apache-2.0; see `NOTICE` & `LICENSE-APACHE-2.0`). |
| Bundled Host SDK (`@lumina/workshop-sdk`) | Upstream SDK License | Required Lumina Workshop host bridge; upstream license text preserved in archive `LICENSE`. |
| Single Self-Trained ONNX Weight (`boundary_contour_v4.onnx`) | `CC-BY-NC-SA-4.0` | Non-commercial personal, academic, and community use only. |

## 2. User Output & Commercial Use Boundary (明确适用边界)
- **User Input Ownership**: Users retain full copyright to their own source artwork. The non-commercial restriction below governs the use of the `CC-BY-NC-SA-4.0` ONNX model weight (`boundary_contour_v4.onnx`) and automated production workflows powered by it.
- **Permitted (允许)**: Personal 3D printing, hobbyist illustration vectorization, non-commercial community use inside Lumina Studio, and academic research.
- **Not Permitted Without Written Commercial License (未经书面商业授权禁止)**:
  1. Integrating `boundary_contour_v4.onnx` into paid software, commercial cloud/SaaS services, or monetized APIs;
  2. Operating a commercial print-on-demand service or commercial batch production pipeline powered by the model weight;
  3. Using the model weight or training corpora as commercial distillation teachers or commercial model-training datasets.
- **Pre-Install & Pre-Use Disclosure**: This non-commercial restriction is disclosed **before installation** in `manifest.json` (`permissions[0].reason` & `backend.models[0].license`, while top-level `manifest.description` stays byte-identical to `v1.1.1` per Registry stability rules) and **before conversion** in the Workshop UI license banner.

## 3. Contact
For commercial licensing inquiries, please contact **KasoluINT** via GitHub.
