# Lumina-IMTVec · Lumina Studio Creative Workshop Module

**Module ID:** `community.lumina-imtvec`  
**Publisher:** `KasoluINT`  
**Upstream Engine:** [KasoluINT/Lumina-IMTVec](https://github.com/KasoluINT/Lumina-IMTVec)

Pure-ONNX multi-CNN dual-layer planar vectorization module for **Lumina Studio** stacked-color 3D printing (`Lumina-Layers`).

## Features
- **Lossless Dual-Layer Planar SVG**: Disjoint flat-color polygons (`#region-colours` + `#line-art-layer` + `#region-boundaries` gap-filler) with Cubic Bezier shared boundary fitting.
- **RGBA Transparency Preservation**: Preserves native alpha channels and transparent cutouts without injecting solid backdrops.
- **8-Class Neural Part Segmentation (`anime_part_seg.onnx`)**: Color-invariant segmentation separating hair, headwear/ornaments, eyes/mouth, face skin, neck/handwear, clothes, objects, and background.
- **Optional Smart Color Merge & Edge Cleanup (`智能色彩合并与去毛边`)**:
  - Area-ratio fill budgets & length-ratio line unification without transitive color snowballing;
  - Proportional strip-width monochrome fusion for curling fine hair wisps;
  - Pure-AA 1px boundary fringe cleanup along high-contrast straight edges;
  - Toggle OFF anytime to keep 100% raw planar partition colors.
- **Pure ONNX Runtime (Zero PyTorch)**: Runs locally on CPU (`backend/pylock.toml`) or with optional Windows **DirectML GPU acceleration** (`backend/pylock.dml.toml`, compatible with NVIDIA / AMD / Intel GPUs).

## Build & Package

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm run package
```

Outputs `dist-package/community.lumina-imtvec-<version>.lumina-workshop` and `.sha256`.

## Licenses & Attributions
- Core original modules: **MIT License** ([LICENSE](LICENSE)).
- Upstream Lumina-Vec derived utilities: **Apache License 2.0** ([LICENSE-APACHE-2.0](LICENSE-APACHE-2.0), [NOTICE](NOTICE)).
- Third-party model weights (`realesr_anime.onnx` BSD-3-Clause, `anime_part_seg.onnx` distilled from Apache-2.0 `shitagaki-lab/see-through`) and dependencies: see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
- Frontend SDK (`@lumina/workshop-sdk`): **GPL-3.0-or-later** (bundled into package `LICENSE`).
