const PHASE_ZH: Record<string, string> = {
  preparing: "准备图像与模型",
  analyzing: "多模型 CNN 特征与 8 类语义分析",
  partitioning: "无损线稿与双层平面分区",
  merging: "比例色彩合并、细发丝均色与去毛边",
  fitting: "共享矢量边界三次贝塞尔拟合",
  writing: "生成双层 SVG 与预览",
  done: "矢量化完成",
};

const PHASE_EN: Record<string, string> = {
  preparing: "Preparing image & models",
  analyzing: "Multi-CNN & 8-class part analysis",
  partitioning: "Dual-layer planar partitioning",
  merging: "Proportional color merge & fringe cleanup",
  fitting: "Shared Cubic Bezier boundary fitting",
  writing: "Writing SVG & preview outputs",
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
    return isEn
      ? `${label} · ${sec}s`
      : `${label} · 用时 ${sec} 秒`;
  }
  const parts = [`${label} (${pct}%)`];
  if (sec >= 1) parts.push(isEn ? `${sec}s elapsed` : `已用 ${sec} 秒`);
  if (sec >= 30) parts.push(isEn ? "still running, safe to switch tabs" : "仍在运算，切换页面不会中断任务");
  return parts.join(" · ");
}
