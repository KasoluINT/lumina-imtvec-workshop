import { applyWorkshopUiState, connectWorkshop, type WorkshopUiState } from "@lumina/workshop-sdk";
import {
  buildHandoffRequest,
  newConversion,
  type ColorTier,
  type ConversionResult,
  type GradientMode,
} from "./handoff.ts";
import { describeProgress } from "./progressText.ts";
import { safeTaskFileName, safeTaskMimeType } from "./taskInput.ts";
import { MODULE_ID, MODULE_VERSION } from "./version.ts";

const PROJECT_SCHEMA = "community.lumina-imtvec/v2";
const RENDER_SCHEMA = "community.lumina-imtvec-render/v2";

interface TierMeta {
  zh: string;
  en: string;
  steps: number;
  tol: number;
  hintZh: string;
  hintEn: string;
}

const TIERS: Record<ColorTier, TierMeta> = {
  low: {
    zh: "低",
    en: "Low",
    steps: 3,
    tol: 0.36,
    hintZh: "单区渐变最多 3 阶 · 赛璐璐硬分层，色块精简适合 3D 叠色打印",
    hintEn: "Up to 3 steps/region · crisp cel-shading & compact 3D print layers",
  },
  medium: {
    zh: "中",
    en: "Medium",
    steps: 5,
    tol: 0.33,
    hintZh: "单区渐变最多 5 阶 · 柔和动漫过渡与轻巧路径体积的均衡方案",
    hintEn: "Up to 5 steps/region · balanced smooth shading & lightweight paths",
  },
  high: {
    zh: "高",
    en: "High",
    steps: 8,
    tol: 0.30,
    hintZh: "单区渐变最多 8 阶 · 细腻还原肌肤腮红与柔和光影（默认推荐）",
    hintEn: "Up to 8 steps/region · fine skin/blush shading (recommended default)",
  },
  ultra: {
    zh: "极致",
    en: "Ultra",
    steps: 14,
    tol: 0.24,
    hintZh: "单区渐变最多 14 阶 · 局部 PCA 微阶细分，过渡近乎无断层",
    hintEn: "Up to 14 steps/region · local PCA micro-stratification for ultra-smooth shading",
  },
};

const titleEl = document.getElementById("title") as HTMLElement;
const badgeEl = document.getElementById("verBadge") as HTMLElement;
const subEl = document.getElementById("sub") as HTMLElement;
const lblTier = document.getElementById("lblTier") as HTMLElement;
const tierHintEl = document.getElementById("tierHint") as HTMLElement;
const lblGradMode = document.getElementById("lblGradMode") as HTMLElement;
const btnSolid = document.getElementById("modeSolid") as HTMLButtonElement;
const btnSvgGrad = document.getElementById("modeSvgGrad") as HTMLButtonElement;
const solidTitleEl = document.getElementById("solidTitle") as HTMLElement;
const solidDescEl = document.getElementById("solidDesc") as HTMLElement;
const svgGradTitleEl = document.getElementById("svgGradTitle") as HTMLElement;
const svgGradDescEl = document.getElementById("svgGradDesc") as HTMLElement;
const gapFillerEl = document.getElementById("gapFiller") as HTMLInputElement;
const lblGapFiller = document.getElementById("lblGapFiller") as HTMLElement;
const hintGapFiller = document.getElementById("hintGapFiller") as HTMLElement;
const lblTol = document.getElementById("lblTol") as HTMLElement;
const tolEl = document.getElementById("tol") as HTMLInputElement;
const tolValEl = document.getElementById("tolVal") as HTMLElement;
const convertBtn = document.getElementById("convert") as HTMLButtonElement;
const cancelBtn = document.getElementById("cancel") as HTMLButtonElement;
const handoffBtn = document.getElementById("handoff") as HTMLButtonElement;
const licNoteEl = document.getElementById("licNote") as HTMLElement;
const statusEl = document.getElementById("status") as HTMLElement;
const barFillEl = document.getElementById("barFill") as HTMLElement;
const progressEl = document.getElementById("progress") as HTMLElement;
const previewWrap = document.getElementById("previewWrap") as HTMLElement;
const previewImg = document.getElementById("previewImg") as HTMLImageElement;
const metaLine = document.getElementById("metaLine") as HTMLElement;
const tierButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".tier-btn"));

let isEn = false;
let curTier: ColorTier = "high";
let curGradMode: GradientMode = "solid";
let curTol = 0.30;
let lastResult: ConversionResult | null = null;
let previewUrl: string | null = null;
let activeTaskId: string | null = null;

function setTol(v: number): void {
  curTol = Math.round(Math.max(0.15, Math.min(0.60, v)) * 100) / 100;
  tolEl.value = curTol.toFixed(2);
  tolValEl.textContent = `${curTol.toFixed(2)} px`;
}

function updateTierUi(): void {
  for (const btn of tierButtons) {
    const t = btn.dataset.tier as ColorTier;
    const info = TIERS[t];
    btn.classList.toggle("active", t === curTier);
    btn.setAttribute("aria-pressed", String(t === curTier));
    const titleSpan = btn.querySelector("b");
    const subSpan = btn.querySelector("small");
    if (titleSpan) titleSpan.textContent = isEn ? info.en : info.zh;
    if (subSpan) subSpan.textContent = isEn ? `≤${info.steps} steps` : `≤${info.steps} 阶`;
  }
  const active = TIERS[curTier];
  tierHintEl.textContent = isEn ? active.hintEn : active.hintZh;
}

function updateGradModeUi(): void {
  btnSolid.classList.toggle("active", curGradMode === "solid");
  btnSvgGrad.classList.toggle("active", curGradMode === "svg_gradient");
  btnSolid.setAttribute("aria-pressed", String(curGradMode === "solid"));
  btnSvgGrad.setAttribute("aria-pressed", String(curGradMode === "svg_gradient"));
}

for (const btn of tierButtons) {
  btn.addEventListener("click", () => {
    const t = btn.dataset.tier as ColorTier;
    if (!TIERS[t]) return;
    curTier = t;
    setTol(TIERS[t].tol);
    updateTierUi();
  });
}

btnSolid.addEventListener("click", () => {
  curGradMode = "solid";
  updateGradModeUi();
});

btnSvgGrad.addEventListener("click", () => {
  curGradMode = "svg_gradient";
  updateGradModeUi();
});

tolEl.addEventListener("input", () => setTol(Number.parseFloat(tolEl.value)));

tolValEl.addEventListener("click", (ev) => {
  ev.stopPropagation();
  if (tolValEl.querySelector("input")) return;
  const prev = curTol;
  const inp = document.createElement("input");
  inp.type = "number";
  inp.className = "val-input";
  inp.min = "0.15";
  inp.max = "0.60";
  inp.step = "0.01";
  inp.value = prev.toFixed(2);
  tolValEl.textContent = "";
  tolValEl.appendChild(inp);
  inp.focus();
  inp.select();
  let done = false;
  const commit = (apply: boolean) => {
    if (done) return;
    done = true;
    const raw = Number.parseFloat(inp.value);
    setTol(apply && Number.isFinite(raw) ? raw : prev);
  };
  inp.addEventListener("keydown", (ke) => {
    if (ke.key === "Enter") {
      ke.preventDefault();
      commit(true);
    } else if (ke.key === "Escape") {
      ke.preventDefault();
      commit(false);
    }
  });
  inp.addEventListener("blur", () => commit(true));
});

function applyLocale(state: WorkshopUiState): void {
  applyWorkshopUiState(state);
  const loc = String((state as { locale?: string }).locale ?? "zh-CN").toLowerCase();
  isEn = loc.startsWith("en");
  titleEl.textContent = isEn ? "Lumina-IMTVec Vectorizer" : "Lumina-IMTVec 矢量引擎";
  badgeEl.textContent = `v${MODULE_VERSION} · Subpixel-Vec`;
  subEl.textContent = isEn
    ? "Single-ONNX Stage-1 V4 subpixel shared-boundary engine (L/A/Q/C planar fills, RGBA transparency)."
    : "单模型 Stage-1 V4 亚像素共享边界矢量引擎（零重叠 L/A/Q/C 平面拟合，支持透明底）。";
  lblTier.textContent = isEn ? "Per-Region Gradient Steps" : "单区渐变分阶档位";
  lblGradMode.textContent = isEn ? "Fill & Gradient Output Mode" : "填充与渐变输出模式";
  solidTitleEl.textContent = isEn ? "Solid Planar Steps (3D Print Default)" : "纯色平滑分层（3D 打印推荐）";
  solidDescEl.textContent = isEn
    ? "Flat solid polygons only, zero <defs> gradients — ideal for Lumina 3D stacked-color conversion."
    : "纯平涂无重叠色块，无 <defs> 渐变标签，最适配 Lumina 叠色 3D 转换器。";
  svgGradTitleEl.textContent = isEn ? "True SVG Gradients" : "真 SVG 渐变（线性 / 椭圆径向）";
  svgGradDescEl.textContent = isEn
    ? "Merges soft shading into <linearGradient> & elliptical <radialGradient> for design & web."
    : "将柔和光影拟合为原生线性与椭圆径向渐变，适合矢量设计软件与网页渲染。";
  lblGapFiller.textContent = isEn ? "Anti-Seam Underlay Stroke (1.0 px)" : "防微缝底衬描边（1.0 px，可选）";
  hintGapFiller.textContent = isEn
    ? "Off (0 px pure fill) by default for 3D converter; enable if viewing SVG in Chromium/WebView."
    : "默认关闭（0 px 纯填充，适合 3D 转换器）；开启后消除浏览器抗锯齿共享边界微缝。";
  lblTol.textContent = isEn ? "Curve Fitting Tolerance (click value to edit)" : "共享边界曲线拟合容差（点击数字修改）";
  convertBtn.textContent = isEn ? "Choose Image & Vectorize" : "选择图片并转换";
  cancelBtn.textContent = isEn ? "Cancel" : "取消";
  handoffBtn.textContent = isEn ? "Send to Lumina Converter" : "交给 Lumina 转换器";
  licNoteEl.textContent = isEn
    ? "License Notice: Source code is Apache-2.0; the single self-trained ONNX model (boundary_contour_v4.onnx) is CC-BY-NC-SA-4.0 (personal/academic/non-commercial use only; no paid software, commercial APIs, or commercial print-on-demand). You retain full copyright to your own input images."
    : "许可提示：插件源码遵循 Apache-2.0；内置单个自训 ONNX 权重（boundary_contour_v4.onnx）遵循 CC-BY-NC-SA-4.0，仅限个人/学术/非商用（禁止用于付费软件、商业 API 或商业按需打印流水线）。用户对自有原图保留完整版权。";
  updateTierUi();
  updateGradModeUi();
}

function setStatus(text: string): void {
  statusEl.textContent = text;
}

function setPreview(
  pngBytes: ArrayBuffer,
  meta: {
    width: number;
    height: number;
    paths: number;
    colors: number;
    colorTier: ColorTier;
    maxGradSteps: number;
    gradientMode: GradientMode;
    linearGradients: number;
    radialGradients: number;
    gapFiller: boolean;
  },
): void {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(new Blob([pngBytes], { type: "image/png" }));
  previewImg.src = previewUrl;
  const tMeta = TIERS[meta.colorTier] ?? TIERS.high;
  const gCount = meta.linearGradients + meta.radialGradients;
  const modeTxt =
    meta.gradientMode === "svg_gradient"
      ? isEn
        ? `SVG Grad (${meta.linearGradients}L/${meta.radialGradients}R)`
        : `真渐变 (${meta.linearGradients}线性/${meta.radialGradients}径向)`
      : isEn
        ? "Solid Planar"
        : "纯色分层";
  const seamTxt = meta.gapFiller ? (isEn ? "1px underlay" : "1px 消缝") : isEn ? "0px pure fill" : "0px 纯填充";
  metaLine.textContent = isEn
    ? `${meta.width}×${meta.height} · ${meta.paths.toLocaleString()} regions · ${meta.colors} colors · Tier: ${tMeta.en} (≤${meta.maxGradSteps}) · ${modeTxt}${gCount > 0 ? "" : ""} · ${seamTxt}`
    : `${meta.width}×${meta.height} · ${meta.paths.toLocaleString()} 个色块 · ${meta.colors} 色 · ${tMeta.zh}档 (≤${meta.maxGradSteps}阶) · ${modeTxt} · ${seamTxt}`;
  previewWrap.hidden = false;
}

async function main(): Promise<void> {
  setTol(curTol);
  updateTierUi();
  updateGradModeUi();

  const client = await connectWorkshop({
    moduleId: MODULE_ID,
    moduleVersion: MODULE_VERSION,
    features: ["backend.tasks"],
  });

  const unsubscribeUiState = client.ui.subscribeState(applyLocale);
  applyLocale(await client.ui.getState());
  await client.lifecycle.ready();
  setStatus(isEn ? "Connected to Lumina Studio. Ready to select an image." : "已连接宿主，请选择插画开始转换。");
  convertBtn.disabled = false;

  cancelBtn.addEventListener("click", async () => {
    if (!activeTaskId) return;
    cancelBtn.disabled = true;
    try {
      await client.backend.cancel(activeTaskId);
      setStatus(isEn ? "Cancelling task..." : "正在取消任务…");
    } catch {
      /* ignore if already finished */
    }
  });

  convertBtn.addEventListener("click", async () => {
    try {
      convertBtn.disabled = true;
      handoffBtn.disabled = true;
      setStatus(isEn ? "Selecting image..." : "正在选择图片…");
      const picked = await client.image.pick();
      if (!picked) {
        setStatus(isEn ? "Selection cancelled." : "已取消选择。");
        return;
      }

      const mimeType = safeTaskMimeType(picked.mimeType, picked.name);
      const fileName = safeTaskFileName(picked.name, mimeType);
      const colorTier = curTier;
      const gradientMode = curGradMode;
      const gapFiller = gapFillerEl.checked;
      const tol = curTol;

      setStatus(isEn ? "Submitting Stage-1 V4 vectorization task..." : "已提交单模型 Stage-1 V4 矢量化任务…");
      barFillEl.style.width = "3%";
      const task = await client.backend.submit({
        operation: "vectorize",
        params: {
          colorTier,
          gradientMode,
          gapFiller,
          tol,
        },
        inputs: [{ name: "image", fileName, mimeType, bytes: picked.bytes }],
        idempotencyKey: crypto.randomUUID(),
      });
      activeTaskId = task.taskId;
      cancelBtn.hidden = false;
      cancelBtn.disabled = false;

      let latest: { phase?: string; completed?: number; total?: number } | null = null;
      const startedAt = Date.now();
      const renderProgress = () => {
        const pct = latest?.total ? Math.min(100, Math.round(((latest.completed ?? 0) / latest.total) * 100)) : 5;
        barFillEl.style.width = `${Math.max(3, pct)}%`;
        progressEl.textContent = describeProgress(
          latest?.phase,
          latest?.completed,
          latest?.total,
          (Date.now() - startedAt) / 1000,
          isEn,
        );
      };
      renderProgress();
      const ticker = window.setInterval(renderProgress, 1000);
      let finished: Awaited<ReturnType<typeof client.backend.waitFor>>;
      try {
        finished = await client.backend.waitFor(task.taskId, {
          onProgress: (t) => {
            latest = t.progress ?? null;
            renderProgress();
          },
        });
      } finally {
        window.clearInterval(ticker);
        activeTaskId = null;
        cancelBtn.hidden = true;
      }

      if (finished.status === "cancelled") {
        barFillEl.style.width = "0%";
        progressEl.textContent = "";
        setStatus(isEn ? "Task cancelled." : "任务已取消。");
        return;
      }
      if (finished.status === "failed") {
        throw new Error(finished.error?.code ?? "task-failed");
      }

      latest = { phase: "done", completed: 100, total: 100 };
      renderProgress();

      const svgOutput = await client.backend.readOutput(finished.taskId, "svg");
      const pngOutput = await client.backend.readOutput(finished.taskId, "png");
      const metaOutput = await client.backend.readOutput(finished.taskId, "meta");
      const meta = JSON.parse(new TextDecoder().decode(metaOutput.bytes)) as {
        width: number;
        height: number;
        paths: number;
        colors: number;
        colorTier: ColorTier;
        maxGradSteps: number;
        gradientMode: GradientMode;
        gapFiller: boolean;
        linearGradients: number;
        radialGradients: number;
        tol: number | null;
      };

      lastResult = newConversion({
        pngBytes: pngOutput.bytes.slice(0),
        svgBytes: svgOutput.bytes.slice(0),
        pixelWidth: meta.width,
        pixelHeight: meta.height,
        paths: meta.paths,
        colors: meta.colors,
        colorTier: meta.colorTier ?? colorTier,
        maxGradSteps: meta.maxGradSteps ?? TIERS[colorTier].steps,
        gradientMode: meta.gradientMode ?? gradientMode,
        gapFiller: Boolean(meta.gapFiller),
        linearGradients: meta.linearGradients ?? 0,
        radialGradients: meta.radialGradients ?? 0,
        tol: meta.tol ?? tol,
        inputName: picked.name,
      });
      setPreview(lastResult.pngBytes, {
        width: lastResult.pixelWidth,
        height: lastResult.pixelHeight,
        paths: lastResult.paths,
        colors: lastResult.colors,
        colorTier: lastResult.colorTier,
        maxGradSteps: lastResult.maxGradSteps,
        gradientMode: lastResult.gradientMode,
        linearGradients: lastResult.linearGradients,
        radialGradients: lastResult.radialGradients,
        gapFiller: lastResult.gapFiller,
      });
      handoffBtn.disabled = false;
      setStatus(
        isEn
          ? "Vectorization complete. Click below to hand off SVG to Lumina Converter."
          : "矢量化完成，可点击下方按钮直接交给 Lumina 转换器。",
      );
    } catch (err) {
      barFillEl.style.width = "0%";
      const code = err instanceof Error ? err.message : "unknown-error";
      setStatus(isEn ? `Conversion failed: ${code}` : `转换失败：${code}`);
    } finally {
      convertBtn.disabled = false;
      handoffBtn.disabled = !lastResult;
    }
  });

  handoffBtn.addEventListener("click", async () => {
    if (!lastResult) return;
    try {
      handoffBtn.disabled = true;
      const library = await client.colorLibrary.read();
      const request = buildHandoffRequest(lastResult, {
        projectSchema: PROJECT_SCHEMA,
        renderSchema: RENDER_SCHEMA,
        colorLibraryId: library?.id ?? null,
      });
      const result = await client.handoff.image(request);
      if (result.status === "needs-confirmation") {
        setStatus(
          isEn
            ? "Converter already has active work. Click 'Send to Lumina Converter' again to confirm replacement."
            : "转换器当前已有工程，请再次点击“交给 Lumina 转换器”以确认替换。",
        );
      } else {
        setStatus(isEn ? "Sent subpixel planar SVG to Lumina Converter." : "已将亚像素平面矢量 SVG 交接至 Lumina 转换器。");
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : "unknown-error";
      setStatus(isEn ? `Handoff failed: ${code}` : `交接失败：${code}`);
    } finally {
      handoffBtn.disabled = false;
    }
  });

  window.addEventListener("beforeunload", () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    unsubscribeUiState();
  });
}

void main();
