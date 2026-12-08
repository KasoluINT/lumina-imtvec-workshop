const PHASE_ZH: Record<string, string> = {
  preparing: "安全解码图像与加载单模型权重",
  analyzing: "一阶 V4 26 通道神经边界与角点场推理",
  partitioning: "渐变扩散去噪、AA 去混色与单区渐变分阶",
  merging: "软渐变域合并与线性 / 椭圆径向渐变拟合",
  topology: "构建亚像素共享边界拓扑图与 T 结点平滑",
  fitting: "共享链 L / A / Q / C 多图元精确拟合",
  writing: "组装无重叠 SVG 与高保真 PNG 预览",
  done: "矢量化完成",
};

const PHASE_EN: Record<string, string> = {
  preparing: "Decoding image & loading Stage-1 V4 ONNX",
  analyzing: "Running Stage-1 V4 26-ch boundary & corner CNN",
  partitioning: "Gradient diffusion, AA unmixing & step stratification",
  merging: "Soft-seam gradient domain merging & fitting",
  topology: "Building subpixel shared-boundary planar graph",
  fitting: "Fitting shared L / A / Q / C curve primitives",
  writing: "Writing zero-overlap SVG & preview PNG",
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
