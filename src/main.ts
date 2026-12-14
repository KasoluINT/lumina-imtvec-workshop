import { applyWorkshopUiState, connectWorkshop, type WorkshopUiState } from "@lumina/workshop-sdk";
import {
  buildHandoffRequest,
  newConversion,
  type ColorTier,
  type ConversionResult,
  type GradientMode,
  type PreprocessMode,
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

interface PrepMeta {
  zh: string;
  en: string;
  hintZh: string;
  hintEn: string;
}

const PREPS: Record<PreprocessMode, PrepMeta> = {
  auto: {
    zh: "自动",
    en: "Auto",
    hintZh: "V5 先行锁住细线骨架，再按原图压缩程度自适应去噪提纯（零断线推荐）",
    hintEn: "V5-First locks thin lines, then adapts structure restoration to JPEG/WebP patina (recommended)",
  },
  light: {
    zh: "轻度",
    en: "Light",
    hintZh: "轻度去噪与 4:2:0 色度对齐，保留清晰原图原始质感",
    hintEn: "Light denoising & 4:2:0 chroma alignment for clean illustrations",
  },
  heavy: {
    zh: "强力",
    en: "Heavy",
    hintZh: "针对低码率 JPEG/网图强力去除色块振铃与串色，同时保持细线不破损",
    hintEn: "Stronger deblocking & ringing removal for heavily compressed images without breaking thin lines",
  },
  off: {
    zh: "关闭",
    en: "Off",
    hintZh: "跳过 2x 结构修复，直接进行无振铃升采样与矢量化（适合无损原图）",
    hintEn: "Skip 2x structure restoration and use anti-ringing upsampling only (lossless sources)",
  },
};

const titleEl = document.getElementById("title") as HTMLElement;
const badgeEl = document.getElementById("verBadge") as HTMLElement;
const subEl = document.getElementById("sub") as HTMLElement;
const lblTier = document.getElementById("lblTier") as HTMLElement;
const tierHintEl = document.getElementById("tierHint") as HTMLElement;
const lblPrep = document.getElementById("lblPrep") as HTMLElement;
const prepHintEl = document.getElementById("prepHint") as HTMLElement;

const autoMattingEl = document.getElementById("autoMatting") as HTMLInputElement;
const lblAutoMatting = document.getElementById("lblAutoMatting") as HTMLElement;
const hintAutoMatting = document.getElementById("hintAutoMatting") as HTMLElement;
const mattingSubEl = document.getElementById("mattingSub") as HTMLElement;
const mattingHolesEl = document.getElementById("mattingHoles") as HTMLInputElement;
const lblMattingHoles = document.getElementById("lblMattingHoles") as HTMLElement;
const lblMattingTol = document.getElementById("lblMattingTol") as HTMLElement;
const mattingTolEl = document.getElementById("mattingTol") as HTMLInputElement;
const mattingTolValEl = document.getElementById("mattingTolVal") as HTMLElement;

const outerBorderEl = document.getElementById("outerBorder") as HTMLInputElement;
const lblOuterBorder = document.getElementById("lblOuterBorder") as HTMLElement;
const hintOuterBorder = document.getElementById("hintOuterBorder") as HTMLElement;
const borderSubEl = document.getElementById("borderSub") as HTMLElement;
const lblBorderWidth = document.getElementById("lblBorderWidth") as HTMLElement;
const borderWidthEl = document.getElementById("borderWidth") as HTMLInputElement;
const borderWidthValEl = document.getElementById("borderWidthVal") as HTMLElement;
const lblBorderColor = document.getElementById("lblBorderColor") as HTMLElement;
const borderColorEl = document.getElementById("borderColor") as HTMLInputElement;
const borderColorHexEl = document.getElementById("borderColorHex") as HTMLElement;

const lblMinArea = document.getElementById("lblMinArea") as HTMLElement;
const minAreaEl = document.getElementById("minArea") as HTMLInputElement;
const minAreaValEl = document.getElementById("minAreaVal") as HTMLElement;

const lblTol = document.getElementById("lblTol") as HTMLElement;
const tolEl = document.getElementById("tol") as HTMLInputElement;
const tolValEl = document.getElementById("tolVal") as HTMLElement;

const gapFillerEl = document.getElementById("gapFiller") as HTMLInputElement;
const lblGapFiller = document.getElementById("lblGapFiller") as HTMLElement;
const hintGapFiller = document.getElementById("hintGapFiller") as HTMLElement;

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
const prepButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".prep-btn"));

let isEn = false;
let curTier: ColorTier = "high";
let curPrep: PreprocessMode = "auto";
let curTol = 0.30;
let curMinArea = 0;
let curMattingTol = 24;
let curBorderWidth = 8;
let curBorderColor = "#ffffff";
let lastResult: ConversionResult | null = null;
let previewUrl: string | null = null;
let activeTaskId: string | null = null;

function setTol(v: number): void {
  curTol = Math.round(Math.max(0.15, Math.min(0.60, v)) * 100) / 100;
  tolEl.value = curTol.toFixed(2);
  tolValEl.textContent = `${curTol.toFixed(2)} px`;
}

function setMinArea(v: number): void {
  curMinArea = Math.round(Math.max(0, Math.min(64, v)));
  minAreaEl.value = String(curMinArea);
  minAreaValEl.textContent = curMinArea === 0 ? (isEn ? "Auto" : "智能自动") : `${curMinArea} px²`;
}

function setMattingTol(v: number): void {
  curMattingTol = Math.round(Math.max(6, Math.min(64, v)));
  mattingTolEl.value = String(curMattingTol);
  mattingTolValEl.textContent = String(curMattingTol);
}

function setBorderWidth(v: number): void {
  curBorderWidth = Math.round(Math.max(1, Math.min(60, v)));
  borderWidthEl.value = String(curBorderWidth);
  borderWidthValEl.textContent = `${curBorderWidth} px`;
}

function setBorderColor(v: string): void {
  const s = /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : "#ffffff";
  curBorderColor = s;
  borderColorEl.value = s;
  borderColorHexEl.textContent = s.toUpperCase();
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

function updatePrepUi(): void {
  for (const btn of prepButtons) {
    const m = btn.dataset.prep as PreprocessMode;
    const info = PREPS[m];
    btn.classList.toggle("active", m === curPrep);
    btn.setAttribute("aria-pressed", String(m === curPrep));
    const titleSpan = btn.querySelector("b");
    if (titleSpan) titleSpan.textContent = isEn ? info.en : info.zh;
  }
  const active = PREPS[curPrep];
  prepHintEl.textContent = isEn ? active.hintEn : active.hintZh;
}

function updateSubPanels(): void {
  mattingSubEl.hidden = !autoMattingEl.checked;
  borderSubEl.hidden = !outerBorderEl.checked;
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

for (const btn of prepButtons) {
  btn.addEventListener("click", () => {
    const m = btn.dataset.prep as PreprocessMode;
    if (!PREPS[m]) return;
    curPrep = m;
    updatePrepUi();
  });
}

autoMattingEl.addEventListener("change", updateSubPanels);
outerBorderEl.addEventListener("change", updateSubPanels);
mattingTolEl.addEventListener("input", () => setMattingTol(Number.parseFloat(mattingTolEl.value)));
borderWidthEl.addEventListener("input", () => setBorderWidth(Number.parseFloat(borderWidthEl.value)));
borderColorEl.addEventListener("input", () => setBorderColor(borderColorEl.value));
minAreaEl.addEventListener("input", () => setMinArea(Number.parseFloat(minAreaEl.value)));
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
  badgeEl.textContent = `v${MODULE_VERSION} · V5-First`;
  subEl.textContent = isEn
    ? "V5-First zero-line-break restoration + adaptive subpixel shared-boundary engine (Lumina-native flat <path> SVG)."
    : "V5 先行零断线结构修复 + 自适应亚像素共享边界引擎（Lumina 原生顶层纯平色块 SVG）。";
  lblTier.textContent = isEn ? "Per-Region Gradient Steps" : "单区渐变分阶档位";
  lblPrep.textContent = isEn ? "0-MB V5 Structure Restoration (Zero Line-Break)" : "原图结构修复（0 MB V5 零断线）";

  lblAutoMatting.textContent = isEn ? "Auto Background Removal (0 MB, V5-Guided)" : "自动抠图去底（0 MB，V5 边界防漏）";
  hintAutoMatting.textContent = isEn
    ? "Removes solid, gradient, or fake checkerboard backgrounds and despills foreground halos cleanly."
    : "自动去除纯色/平滑渐变/假棋盘格背景并消除边缘溢色（原图自带透明通道时自动保留原透明底）。";
  lblMattingHoles.textContent = isEn ? "Also punch enclosed background holes" : "同步抠除封闭镂空内孔";
  lblMattingTol.textContent = isEn ? "Background Color Tolerance" : "背景容差";

  lblOuterBorder.textContent = isEn ? "Colored Die-Cut Outer Border (Optional)" : "外轮廓有色厚边（贴纸包边，可选）";
  hintOuterBorder.textContent = isEn
    ? "Adds a uniform-distance colored outline around transparent or auto-matted artwork."
    : "透明底原图或开启自动抠图时生效，沿最外轮廓外扩一圈固定厚度的自定义有色边。";
  lblBorderWidth.textContent = isEn ? "Border Thickness" : "外边厚度";
  lblBorderColor.textContent = isEn ? "Border Color" : "外边颜色";

  lblMinArea.textContent = isEn ? "Min Region Merge Area (Crumb Cleanup)" : "最小区块合并面积（碎块清理）";
  lblTol.textContent = isEn ? "Curve Fitting Tolerance (click value to edit)" : "共享边界曲线拟合容差（点击数字修改）";
  lblGapFiller.textContent = isEn ? "Anti-Seam Underlay Stroke (1.0 px)" : "防微缝底衬描边（1.0 px，可选）";
  hintGapFiller.textContent = isEn
    ? "Off (0 px pure fill) by default for Lumina 3D converter; enable if previewing SVG in WebView."
    : "默认关闭（0 px 纯填充，最适配 Lumina 3D 转换器）；开启后消除浏览器抗锯齿微缝。";

  convertBtn.textContent = isEn ? "Choose Image & Vectorize" : "选择图片并转换";
  cancelBtn.textContent = isEn ? "Cancel" : "取消";
  handoffBtn.textContent = isEn ? "Send to Lumina Converter" : "交给 Lumina 转换器";
  licNoteEl.textContent = isEn
    ? "License Notice: Source code is Apache-2.0; self-trained ONNX models (line_boundary_v5.onnx, meta_param_predictor.onnx) are CC-BY-NC-SA-4.0 (personal/academic/non-commercial use only; no paid software, commercial APIs, or commercial print-on-demand). You retain full copyright to your own input images."
    : "许可提示：插件源码遵循 Apache-2.0；内置自训 ONNX 权重（line_boundary_v5.onnx、meta_param_predictor.onnx）遵循 CC-BY-NC-SA-4.0，仅限个人/学术/非商用（禁止用于付费软件、商业 API 或商业按需打印流水线）。用户对自有原图保留完整版权。";
  updateTierUi();
  updatePrepUi();
  setMinArea(curMinArea);
  updateSubPanels();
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
    preprocessUsed: string;
    mattingUsed: string;
    outerBorderWidth: number;
    outerBorderColor: string;
    gapFiller: boolean;
  },
): void {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(new Blob([pngBytes], { type: "image/png" }));
  previewImg.src = previewUrl;
  const tMeta = TIERS[meta.colorTier] ?? TIERS.high;
  const extras: string[] = [];
  if (meta.preprocessUsed && meta.preprocessUsed !== "off") {
    extras.push(isEn ? `Restore:${meta.preprocessUsed}` : `修复:${meta.preprocessUsed}`);
  }
  if (meta.mattingUsed && meta.mattingUsed !== "off") {
    extras.push(isEn ? "Auto-Matted" : "已自动抠图");
  }
  if (meta.outerBorderWidth > 0) {
    extras.push(isEn ? `Border ${meta.outerBorderWidth}px` : `包边 ${meta.outerBorderWidth}px`);
  }
  const seamTxt = meta.gapFiller ? (isEn ? "1px underlay" : "1px 消缝") : isEn ? "0px pure fill" : "0px 纯填充";
  extras.push(seamTxt);
  metaLine.textContent = isEn
    ? `${meta.width}×${meta.height} · ${meta.paths.toLocaleString()} regions · ${meta.colors} colors · Tier: ${tMeta.en} (≤${meta.maxGradSteps}) · ${extras.join(" · ")}`
    : `${meta.width}×${meta.height} · ${meta.paths.toLocaleString()} 个色块 · ${meta.colors} 色 · ${tMeta.zh}档 (≤${meta.maxGradSteps}阶) · ${extras.join(" · ")}`;
  previewWrap.hidden = false;
}

async function main(): Promise<void> {
  setTol(curTol);
  setMinArea(curMinArea);
  setMattingTol(curMattingTol);
  setBorderWidth(curBorderWidth);
  setBorderColor(curBorderColor);
  updateTierUi();
  updatePrepUi();
  updateSubPanels();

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
      const preprocessMode = curPrep;
      const gradientMode: GradientMode = "solid";
      const gapFiller = gapFillerEl.checked;
      const tol = curTol;
      const minRegionArea = curMinArea;
      const autoMatting = autoMattingEl.checked;
      const mattingRemoveHoles = mattingHolesEl.checked;
      const mattingTol = curMattingTol;
      const outerBorderEnabled = outerBorderEl.checked;
      const outerBorderWidth = outerBorderEnabled ? curBorderWidth : 0;
      const outerBorderColor = curBorderColor;

      setStatus(isEn ? "Submitting V5-First vectorization task..." : "已提交 V5 零断线矢量化任务…");
      barFillEl.style.width = "3%";
      const task = await client.backend.submit({
        operation: "vectorize",
        params: {
          colorTier,
          preprocessMode,
          gradientMode,
          gapFiller,
          tol,
          minRegionArea,
          autoMatting,
          mattingRemoveHoles,
          mattingTol,
          outerBorderEnabled,
          outerBorderWidth,
          outerBorderColor,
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
        preprocessMode?: PreprocessMode;
        preprocessUsed?: string;
        gapFiller: boolean;
        minRegionArea?: number;
        autoMatting?: boolean;
        mattingUsed?: string;
        outerBorderWidth?: number;
        outerBorderColor?: string;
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
        preprocessMode: meta.preprocessMode ?? preprocessMode,
        preprocessUsed: meta.preprocessUsed ?? "off",
        gapFiller: Boolean(meta.gapFiller),
        minRegionArea: meta.minRegionArea ?? minRegionArea,
        autoMatting: Boolean(meta.autoMatting ?? autoMatting),
        mattingUsed: meta.mattingUsed ?? "off",
        outerBorderWidth: meta.outerBorderWidth ?? 0,
        outerBorderColor: meta.outerBorderColor ?? "",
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
        preprocessUsed: lastResult.preprocessUsed,
        mattingUsed: lastResult.mattingUsed,
        outerBorderWidth: lastResult.outerBorderWidth,
        outerBorderColor: lastResult.outerBorderColor,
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
