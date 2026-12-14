const PHASE_ZH: Record<string, string> = {
  preparing: "安全解码图像与加载 V5 模型权重",
  analyzing: "V5 先行推理原图锐利线条骨架与边界场（零断线保护）",
  restoring: "执行 0 MB V5 结构化无断线修复与色域提纯",
  matting: "执行 0 MB V5 边界防漏自动抠图与前景去溢色",
  partitioning: "一等公民骨架保护、S-CIELAB 感知并色与色心提纯",
  border: "生成等距有色外轮廓包边",
  merging: "软渐变域合并与渐变拟合",
  topology: "构建亚像素共享边界拓扑图与 T 结点平滑",
  fitting: "共享链 L / A / Q / C 多图元精确拟合",
  writing: "组装 Lumina 原生顶层无重叠 SVG 与 PNG 预览",
  done: "矢量化完成",
};

const PHASE_EN: Record<string, string> = {
  preparing: "Decoding image & loading V5 ONNX models",
  analyzing: "Running V5-First 7-ch line skeleton & boundary CNN",
  restoring: "Running 0-MB V5 structure-guided zero-line-break restoration",
  matting: "Running 0-MB V5 boundary-guided auto-matting & despill",
  partitioning: "First-class skeleton protection, S-CIELAB JND & core inverse-PSF",
  border: "Generating constant-distance colored outer border",
  merging: "Soft-seam gradient domain merging",
  topology: "Building subpixel shared-boundary planar graph",
  fitting: "Fitting shared L / A / Q / C curve primitives",
  writing: "Writing Lumina-native top-level SVG & preview PNG",
  done: "Vectorization complete",
};

export function describeProgress(
  phase: string | undefined,
  completed: number | undefined,
  total: number | undefined,
  elapsedSeconds: number,
  isEn: boolean,
): string {
  const pct = total && total > 0 ? Math.min(100, Math.round(((completed ?? 0) / total) * 100)) : 0;
  const label = phase ? ((isEn ? PHASE_EN[phase] : PHASE_ZH[phase]) ?? phase) : (isEn ? "Working" : "处理中");
  const sec = Math.floor(elapsedSeconds);
  if (phase === "done") {
    return isEn ? `${label} · ${sec}s` : `${label} · 用时 ${sec} 秒`;
  }
  const parts = [`${label} (${pct}%)`];
  if (sec >= 1) parts.push(isEn ? `${sec}s elapsed` : `已用 ${sec} 秒`);
  if (sec >= 30) parts.push(isEn ? "still running, safe to switch tabs" : "仍在运算，切换页面不会中断任务");
  return parts.join(" · ");
}
