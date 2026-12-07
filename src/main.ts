import { applyWorkshopUiState, connectWorkshop, type WorkshopUiState } from "@lumina/workshop-sdk";
import { buildHandoffRequest, newConversion, type ConversionResult } from "./handoff.ts";
import { describeProgress } from "./progressText.ts";
import { safeTaskFileName, safeTaskMimeType } from "./taskInput.ts";
import { MODULE_ID, MODULE_VERSION } from "./version.ts";

const PROJECT_SCHEMA = "community.lumina-imtvec/v1";
const RENDER_SCHEMA = "community.lumina-imtvec-render/v1";

const titleEl = document.getElementById("title") as HTMLElement;
const subEl = document.getElementById("sub") as HTMLElement;
const statusEl = document.getElementById("status") as HTMLElement;
const progressEl = document.getElementById("progress") as HTMLElement;
const barFillEl = document.getElementById("barFill") as HTMLElement;
const convertBtn = document.getElementById("convert") as HTMLButtonElement;
const cancelBtn = document.getElementById("cancel") as HTMLButtonElement;
const handoffBtn = document.getElementById("handoff") as HTMLButtonElement;
const colorMergeEl = document.getElementById("colorMerge") as HTMLInputElement;
const smoothLinesEl = document.getElementById("smoothLines") as HTMLInputElement;
const srScaleEl = document.getElementById("srScale") as HTMLSelectElement;
const previewWrap = document.getElementById("previewWrap") as HTMLElement;
const previewImg = document.getElementById("previewImg") as HTMLImageElement;
const metaLine = document.getElementById("metaLine") as HTMLElement;
const lblColorMerge = document.getElementById("lblColorMerge") as HTMLElement;
const hintColorMerge = document.getElementById("hintColorMerge") as HTMLElement;
const lblSmooth = document.getElementById("lblSmooth") as HTMLElement;
const hintSmooth = document.getElementById("hintSmooth") as HTMLElement;
const lblScale = document.getElementById("lblScale") as HTMLElement;
const lblTargetColors = document.getElementById("lblTargetColors") as HTMLElement;
const lblInkMin = document.getElementById("lblInkMin") as HTMLElement;
const lblInkMax = document.getElementById("lblInkMax") as HTMLElement;
const lblOscSpan = document.getElementById("lblOscSpan") as HTMLElement;
const targetColorsEl = document.getElementById("targetColors") as HTMLInputElement;
const targetColorsValEl = document.getElementById("targetColorsVal") as HTMLElement;
const inkMinEl = document.getElementById("inkMin") as HTMLInputElement;
const inkMinValEl = document.getElementById("inkMinVal") as HTMLElement;
const inkMaxEl = document.getElementById("inkMax") as HTMLInputElement;
const inkMaxValEl = document.getElementById("inkMaxVal") as HTMLElement;
const oscSpanEl = document.getElementById("oscSpan") as HTMLInputElement;
const oscSpanValEl = document.getElementById("oscSpanVal") as HTMLElement;
const licNoteEl = document.getElementById("licNote") as HTMLElement;

let isEn = false;
let curTargetColors = 128;
let curInkMin = 1.4;
let curInkMax = 3.3;
let curOscSpan = 10.0;
let lastResult: ConversionResult | null = null;
let previewUrl: string | null = null;
let activeTaskId: string | null = null;

function setTargetColors(v: number): void {
  curTargetColors = Math.max(48, Math.min(256, Math.round(v)));
  targetColorsEl.value = String(curTargetColors);
  targetColorsValEl.textContent = String(curTargetColors);
}
function setInkMin(v: number): void {
  curInkMin = Math.round(Math.max(0.4, Math.min(6.0, v)) * 10) / 10;
  if (curInkMax < curInkMin) {
    curInkMax = curInkMin;
    inkMaxEl.value = curInkMax.toFixed(1);
    inkMaxValEl.textContent = `${curInkMax.toFixed(1)} px`;
  }
  inkMinEl.value = curInkMin.toFixed(1);
  inkMinValEl.textContent = `${curInkMin.toFixed(1)} px`;
}
function setInkMax(v: number): void {
  curInkMax = Math.round(Math.max(0.6, Math.min(10.0, v)) * 10) / 10;
  if (curInkMax < curInkMin) {
    curInkMin = Math.min(6.0, curInkMax);
    inkMinEl.value = curInkMin.toFixed(1);
    inkMinValEl.textContent = `${curInkMin.toFixed(1)} px`;
  }
  inkMaxEl.value = curInkMax.toFixed(1);
  inkMaxValEl.textContent = `${curInkMax.toFixed(1)} px`;
}
function setOscSpan(v: number): void {
  curOscSpan = Math.round(Math.max(0.0, Math.min(30.0, v)) * 10) / 10;
  oscSpanEl.value = curOscSpan.toFixed(1);
  oscSpanValEl.textContent = curOscSpan <= 0.05 ? (isEn ? "0.0 px (Off)" : "0.0 px (关)") : `${curOscSpan.toFixed(1)} px`;
}

function bindInlineNumberEdit(
  el: HTMLElement,
  cfg: { get: () => number; set: (v: number) => void; min: number; max: number; step: number; decimals: number },
): void {
  el.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (el.querySelector("input")) return;
    const prev = cfg.get();
    const inp = document.createElement("input");
    inp.type = "number";
    inp.className = "val-input";
    inp.min = String(cfg.min);
    inp.max = String(cfg.max);
    inp.step = String(cfg.step);
    inp.value = cfg.decimals > 0 ? prev.toFixed(cfg.decimals) : String(Math.round(prev));
    el.textContent = "";
    el.appendChild(inp);
    inp.focus();
    inp.select();
    let done = false;
    const commit = (apply: boolean) => {
      if (done) return;
      done = true;
      const raw = Number.parseFloat(inp.value);
      if (apply && Number.isFinite(raw)) {
        cfg.set(Math.max(cfg.min, Math.min(cfg.max, raw)));
      } else {
        cfg.set(prev);
      }
    };
    inp.addEventListener("keydown", (ke) => {
      if (ke.key === "Enter") { ke.preventDefault(); commit(true); }
      else if (ke.key === "Escape") { ke.preventDefault(); commit(false); }
    });
    inp.addEventListener("blur", () => commit(true));
  });
}

targetColorsEl.addEventListener("input", () => setTargetColors(Number.parseInt(targetColorsEl.value, 10)));
inkMinEl.addEventListener("input", () => setInkMin(Number.parseFloat(inkMinEl.value)));
inkMaxEl.addEventListener("input", () => setInkMax(Number.parseFloat(inkMaxEl.value)));
oscSpanEl.addEventListener("input", () => setOscSpan(Number.parseFloat(oscSpanEl.value)));
bindInlineNumberEdit(targetColorsValEl, { get: () => curTargetColors, set: setTargetColors, min: 48, max: 256, step: 1, decimals: 0 });
bindInlineNumberEdit(inkMinValEl, { get: () => curInkMin, set: setInkMin, min: 0.4, max: 6.0, step: 0.1, decimals: 1 });
bindInlineNumberEdit(inkMaxValEl, { get: () => curInkMax, set: setInkMax, min: 0.6, max: 10.0, step: 0.1, decimals: 1 });
bindInlineNumberEdit(oscSpanValEl, { get: () => curOscSpan, set: setOscSpan, min: 0, max: 30, step: 0.5, decimals: 1 });

function applyLocale(state: WorkshopUiState): void {
  applyWorkshopUiState(state);
  const loc = String((state as { locale?: string }).locale ?? "zh-CN").toLowerCase();
  isEn = loc.startsWith("en");
  titleEl.textContent = isEn ? `Lumina-IMTVec Vectorizer v${MODULE_VERSION}` : `Lumina-IMTVec 矢量引擎 v${MODULE_VERSION}`;
  subEl.textContent = isEn
    ? "Pure-ONNX dual-layer planar SVG engine for stacked-color 3D printing (supports RGBA transparency)."
    : "面向 Lumina 叠色 3D 打印的纯 ONNX 双层平面矢量引擎（支持透明底无损保留）。";
  lblColorMerge.textContent = isEn ? "Smart Color Merge & Edge Cleanup (Optional)" : "智能色彩合并与去毛边（可选）";
  hintColorMerge.textContent = isEn
    ? "Proportional area/length merging, monochrome fine strands & AA fringe removal; uncheck for raw regions."
    : "按 8 类主体面积/线长比例合并近色块、均色融合细发丝并清理边缘毛边；关闭则保留全量原始分区。";
  lblSmooth.textContent = isEn ? "Smooth Outline Curves" : "抑制线条锯齿（平滑锐化）";
  hintSmooth.textContent = isEn
    ? "Fit clean Cubic Bezier & arc curves along shared boundaries."
    : "将共享边界拟合为平滑三次贝塞尔曲线与圆弧。";
  lblScale.textContent = isEn ? "Detail Scale" : "细节放大倍率";
  lblTargetColors.textContent = isEn ? "Target Colors (click number to edit)" : "目标色彩数量（点击数字可修改）";
  lblInkMin.textContent = isEn ? "Ink Min Width" : "墨线最小宽度";
  lblInkMax.textContent = isEn ? "Ink Max Width" : "墨线最大宽度";
  lblOscSpan.textContent = isEn ? "Jaggedness Smoothing Span (default 10 px)" : "锯齿平滑跨度（默认 10 px）";
  setOscSpan(curOscSpan);
  convertBtn.textContent = isEn ? "Choose Image & Vectorize" : "选择图片并转换";
  cancelBtn.textContent = isEn ? "Cancel" : "取消";
  handoffBtn.textContent = isEn ? "Send to Lumina Converter" : "交给 Lumina 转换器";
  licNoteEl.textContent = isEn
    ? "License Notice: Plugin code is Apache-2.0; the 5 self-trained ONNX weights are CC-BY-NC-SA-4.0 (Non-Commercial personal/academic/community use only; no paid software, commercial APIs, or commercial print-on-demand)."
    : "许可提示：插件代码遵循 Apache-2.0；内置 5 个自训 ONNX 权重遵循 CC-BY-NC-SA-4.0，仅限个人/学术/非商用（禁止用于付费软件、商业 API 或商业按需打印流水线）。";
}

function setStatus(text: string): void {
  statusEl.textContent = text;
}

function setPreview(pngBytes: ArrayBuffer, meta: { width: number; height: number; paths: number; colors: number; colorMerge: boolean }): void {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(new Blob([pngBytes], { type: "image/png" }));
  previewImg.src = previewUrl;
  metaLine.textContent = isEn
    ? `${meta.width}×${meta.height} · ${meta.paths.toLocaleString()} paths · ${meta.colors} colors · Color merge: ${meta.colorMerge ? "ON" : "OFF"}`
    : `${meta.width}×${meta.height} · ${meta.paths.toLocaleString()} 条路径 · ${meta.colors} 色 · 色彩合并：${meta.colorMerge ? "已开启" : "已关闭"}`;
  previewWrap.hidden = false;
}

async function main(): Promise<void> {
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
      const colorMerge = colorMergeEl.checked;
      const smoothLines = smoothLinesEl.checked;
      const srScale = Number(srScaleEl.value) === 5 ? 5 : 2;

      setStatus(isEn ? "Submitting ONNX vectorization task..." : "已提交纯 ONNX 矢量化任务…");
      barFillEl.style.width = "3%";
      const task = await client.backend.submit({
        operation: "vectorize",
        params: {
          colorMerge,
          smoothLines,
          srScale,
          targetColors: curTargetColors,
          inkMin: curInkMin,
          inkMax: curInkMax,
          oscSpan: curOscSpan,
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
        colorMerge: boolean;
        smoothLines: boolean;
        srScale: number;
      };

      lastResult = newConversion({
        pngBytes: pngOutput.bytes.slice(0),
        svgBytes: svgOutput.bytes.slice(0),
        pixelWidth: meta.width,
        pixelHeight: meta.height,
        paths: meta.paths,
        colors: meta.colors,
        colorMerge: meta.colorMerge,
        smoothLines: meta.smoothLines,
        srScale: meta.srScale,
        inputName: picked.name,
      });
      setPreview(lastResult.pngBytes, meta);
      handoffBtn.disabled = false;
      setStatus(isEn ? "Vectorization complete. Click to send SVG to Lumina Converter." : "矢量化完成，可点击下方按钮直接交给 Lumina 转换器。");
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
        setStatus(isEn ? "Sent dual-layer SVG to Lumina Converter." : "已将双层矢量 SVG 交接至 Lumina 转换器。");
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
