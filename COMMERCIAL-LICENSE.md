# Licensing Scope & Non-Commercial Notice (许可适用范围与非商用说明)

**Copyright (c) 2026 KasoluINT — Lumina-IMTVec v2.1.1**

## 1. Component-by-Component License Basis
| Component | License (SPDX) | Scope |
| :--- | :--- | :--- |
| Plugin Source Code (`backend/`, `src/`, `scripts/`) | `Apache-2.0` | Open-source code (derivative of `Lumina-Vec`, Apache-2.0; see `NOTICE` & `LICENSE-APACHE-2.0`). |
| Bundled Host SDK (`@lumina/workshop-sdk`) | Upstream SDK License | Required Lumina Workshop host bridge; upstream license text preserved in archive `LICENSE`. |
| 5 Self-Trained ONNX Model Weights | `CC-BY-NC-SA-4.0` | Non-commercial personal, academic, and community use only. |

## 2. User Output & Commercial Use Boundary (明确适用边界)
- **Permitted (允许)**: Personal 3D printing, hobbyist illustration vectorization, open-source community use inside Lumina Studio, and academic research.
- **Not Permitted Without Commercial License (未经书面商业授权禁止)**:
  1. Integrating Lumina-IMTVec or its 5 ONNX weights into paid software, commercial cloud/SaaS services, or monetized APIs;
  2. Operating a commercial print-on-demand service or reselling the weights / plugin-generated commercial production pipelines;
  3. Using the weights or training corpora as commercial distillation teachers or commercial model-training datasets.
- **Pre-Install & Pre-Use Disclosure**: This non-commercial restriction is disclosed **before installation** in `manifest.json` (`description`) and **before conversion** in the Workshop UI notice banner.

## 3. Contact
For commercial licensing inquiries, please contact **KasoluINT** via GitHub.
