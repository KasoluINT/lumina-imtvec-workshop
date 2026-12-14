import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const result = await build({
  entryPoints: [path.join(root, "src/main.ts")],
  bundle: true,
  format: "iife",
  target: "es2022",
  write: false,
  minify: true,
  legalComments: "none",
});

const js = result.outputFiles[0].text;
const icon = await readFile(path.join(root, "public/assets/icon.png"));
const iconData = `data:image/png;base64,${icon.toString("base64")}`;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lumina-IMTVec</title>
<link rel="icon" href="${iconData}">
<style>
:root{
  color-scheme:light dark;
  --bg:#f2f5f9;--card:#ffffff;--ink:#0f172a;--muted:#526075;--line:#dbe3ee;--soft:#f1f5f9;
  --accent:#0284c7;--accent-2:#4f46e5;--accent-soft:rgba(2,132,199,.10);--accent-ink:#ffffff;
  --checker-a:#e2e8f0;--checker-b:#f8fafc;
}
@media (prefers-color-scheme:dark){:root{
  --bg:#0b0f17;--card:#111827;--ink:#f1f5f9;--muted:#94a3b8;--line:#233044;--soft:#172133;
  --accent:#38bdf8;--accent-2:#818cf8;--accent-soft:rgba(56,189,248,.14);--accent-ink:#071421;
  --checker-a:#182234;--checker-b:#1f2c42;
}}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{font:13.5px/1.55 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;margin:0;padding:18px;background:var(--bg);color:var(--ink)}
.card{max-width:640px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px;box-shadow:0 8px 28px rgba(15,23,42,.08)}
.hdr{display:flex;align-items:center;gap:12px;margin-bottom:16px}
.hdr img{width:42px;height:42px;border-radius:11px;flex:0 0 auto;border:1px solid var(--line)}
.hdr-title{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
h1{font-size:17px;font-weight:700;margin:0;letter-spacing:-.01em}
.badge{font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--accent-soft);color:var(--accent);border:1px solid rgba(56,189,248,.28)}
.sub{color:var(--muted);margin:3px 0 0;font-size:12.2px}
.sec{margin:12px 0}
.sec-lbl{display:block;font-size:12.5px;font-weight:600;margin-bottom:7px;color:var(--ink)}
.tier-grid,.prep-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
.tier-btn,.prep-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:8px 6px;border-radius:10px;border:1px solid var(--line);background:var(--soft);color:var(--ink);cursor:pointer;transition:border-color .15s,background .15s}
.tier-btn b,.prep-btn b{font-size:12.8px;font-weight:700}
.tier-btn small{font-size:11px;color:var(--muted)}
.tier-btn.active,.prep-btn.active{border-color:var(--accent);background:var(--accent-soft);box-shadow:inset 0 0 0 1px var(--accent)}
.tier-btn.active b,.prep-btn.active b{color:var(--accent)}
.tier-hint{margin:6px 0 0;font-size:11.6px;color:var(--muted)}
.opt-box{border:1px solid var(--line);border-radius:10px;background:var(--soft);overflow:hidden}
.opt{display:flex;align-items:flex-start;gap:9px;padding:10px 11px;font-size:12.5px;cursor:pointer}
.opt input{margin-top:2px;accent-color:var(--accent)}
.opt b{display:block;font-size:12.8px}
.opt small{color:var(--muted);font-size:11.4px}
.sub-panel{border-top:1px solid var(--line);padding:9px 11px 10px 30px;display:flex;flex-direction:column;gap:8px;background:var(--card)}
.sub-check{display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;color:var(--ink)}
.sub-check input{accent-color:var(--accent)}
.color-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px}
.color-pick{display:flex;align-items:center;gap:7px}
.color-pick input[type=color]{width:30px;height:24px;border:1px solid var(--line);border-radius:6px;padding:0;background:transparent;cursor:pointer}
.hex-tag{font-family:ui-monospace,Consolas,monospace;font-size:11.5px;font-weight:600;color:var(--muted)}
.srow{display:flex;flex-direction:column;gap:5px;padding:10px 11px;border:1px solid var(--line);border-radius:10px;font-size:12.5px;background:var(--soft)}
.srow-inline{display:flex;flex-direction:column;gap:4px;font-size:12px}
.srow-hdr{display:flex;align-items:center;justify-content:space-between;gap:8px}
.srow-hdr b{font-size:12.4px}
.srow-ctl{display:flex;align-items:center;gap:8px}
.srow-ctl small{color:var(--muted);font-size:11px;min-width:28px;text-align:center}
.srow-ctl input[type=range]{flex:1;accent-color:var(--accent)}
.val-ro{font-weight:700;color:var(--accent);font-variant-numeric:tabular-nums;font-size:12px}
.val-edit{cursor:text;font-weight:700;color:var(--accent);border-bottom:1px dashed var(--accent);padding:1px 4px;border-radius:5px;font-variant-numeric:tabular-nums}
.val-input{width:64px;padding:1px 5px;border-radius:5px;border:1.5px solid var(--accent);background:var(--card);color:var(--ink);font:inherit;font-size:12px;font-weight:700;text-align:right;outline:none}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:15px}
.acts button{font:inherit;padding:9.5px 16px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;font-weight:600}
.acts button:disabled{opacity:.45;cursor:not-allowed}
.acts button.primary{background:linear-gradient(135deg,var(--accent),var(--accent-2));border-color:transparent;color:var(--accent-ink);font-weight:700}
.lic-note{margin-top:12px;padding:8px 10px;border-radius:9px;border:1px solid var(--line);background:var(--soft);font-size:11.3px;color:var(--muted);line-height:1.48}
.status{margin-top:12px;padding:10px 12px;background:var(--soft);border:1px solid var(--line);border-radius:10px;font-size:12.8px}
.bar{height:5px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:8px}
.bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--accent),var(--accent-2));transition:width .3s}
.prog{margin-top:6px;color:var(--muted);font-size:11.8px;min-height:18px}
.prev{margin-top:14px;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:repeating-conic-gradient(var(--checker-a) 0 25%,var(--checker-b) 0 50%) 0 0/16px 16px;text-align:center}
.prev img{max-width:100%;max-height:340px;display:block;margin:0 auto;object-fit:contain}
.meta{padding:8px 11px;background:var(--card);border-top:1px solid var(--line);font-size:11.6px;color:var(--muted);text-align:left}
</style>
</head>
<body>
<div class="card">
  <div class="hdr">
    <img src="${iconData}" alt="">
    <div>
      <div class="hdr-title">
        <h1 id="title">Lumina-IMTVec 矢量引擎</h1>
        <span class="badge" id="verBadge">v3.3.0 · V5-First</span>
      </div>
      <p class="sub" id="sub">V5 先行零断线结构修复 + 自适应亚像素共享边界引擎（Lumina 原生顶层纯平色块 SVG）。</p>
    </div>
  </div>

  <div class="sec">
    <span class="sec-lbl" id="lblTier">单区渐变分阶档位</span>
    <div class="tier-grid">
      <button type="button" class="tier-btn" data-tier="low"><b>低</b><small>≤3 阶</small></button>
      <button type="button" class="tier-btn" data-tier="medium"><b>中</b><small>≤5 阶</small></button>
      <button type="button" class="tier-btn active" data-tier="high"><b>高</b><small>≤8 阶</small></button>
      <button type="button" class="tier-btn" data-tier="ultra"><b>极致</b><small>≤14 阶</small></button>
    </div>
    <p class="tier-hint" id="tierHint">单区渐变最多 8 阶 · 细腻还原肌肤腮红与柔和光影（默认推荐）</p>
  </div>

  <div class="sec">
    <span class="sec-lbl" id="lblPrep">原图结构修复（0 MB V5 零断线）</span>
    <div class="prep-grid">
      <button type="button" class="prep-btn active" data-prep="auto"><b>自动</b></button>
      <button type="button" class="prep-btn" data-prep="light"><b>轻度</b></button>
      <button type="button" class="prep-btn" data-prep="heavy"><b>强力</b></button>
      <button type="button" class="prep-btn" data-prep="off"><b>关闭</b></button>
    </div>
    <p class="tier-hint" id="prepHint">V5 先行锁住细线骨架，再按原图压缩程度自适应去噪提纯（零断线推荐）</p>
  </div>

  <div class="sec">
    <div class="opt-box">
      <label class="opt">
        <input type="checkbox" id="autoMatting">
        <span><b id="lblAutoMatting">自动抠图去底（0 MB，V5 边界防漏）</b><small id="hintAutoMatting">自动去除纯色/平滑渐变/假棋盘格背景并消除边缘溢色（原图自带透明通道时自动保留原透明底）。</small></span>
      </label>
      <div class="sub-panel" id="mattingSub" hidden>
        <label class="sub-check">
          <input type="checkbox" id="mattingHoles" checked>
          <span id="lblMattingHoles">同步抠除封闭镂空内孔</span>
        </label>
        <div class="srow-inline">
          <div class="srow-hdr"><b id="lblMattingTol">背景容差</b><span class="val-ro" id="mattingTolVal">24</span></div>
          <div class="srow-ctl"><small>6</small><input type="range" id="mattingTol" min="6" max="64" step="1" value="24"><small>64</small></div>
        </div>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="opt-box">
      <label class="opt">
        <input type="checkbox" id="outerBorder">
        <span><b id="lblOuterBorder">外轮廓有色厚边（贴纸包边，可选）</b><small id="hintOuterBorder">透明底原图或开启自动抠图时生效，沿最外轮廓外扩一圈固定厚度的自定义有色边。</small></span>
      </label>
      <div class="sub-panel" id="borderSub" hidden>
        <div class="srow-inline">
          <div class="srow-hdr"><b id="lblBorderWidth">外边厚度</b><span class="val-ro" id="borderWidthVal">8 px</span></div>
          <div class="srow-ctl"><small>1</small><input type="range" id="borderWidth" min="1" max="60" step="1" value="8"><small>60</small></div>
        </div>
        <div class="color-row">
          <b id="lblBorderColor">外边颜色</b>
          <div class="color-pick">
            <input type="color" id="borderColor" value="#ffffff">
            <span class="hex-tag" id="borderColorHex">#FFFFFF</span>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="sec">
    <div class="srow">
      <div class="srow-hdr"><b id="lblMinArea">最小区块合并面积（碎块清理）</b><span class="val-ro" id="minAreaVal">智能自动</span></div>
      <div class="srow-ctl"><small>自动</small><input type="range" id="minArea" min="0" max="64" step="1" value="0"><small>64</small></div>
    </div>
  </div>

  <div class="sec">
    <div class="srow">
      <div class="srow-hdr"><b id="lblTol">共享边界曲线拟合容差（点击数字修改）</b><span class="val-edit" id="tolVal" title="点击数字直接修改">0.30 px</span></div>
      <div class="srow-ctl"><small>0.15</small><input type="range" id="tol" min="0.15" max="0.60" step="0.01" value="0.30"><small>0.60</small></div>
    </div>
  </div>

  <div class="sec">
    <div class="opt-box">
      <label class="opt">
        <input type="checkbox" id="gapFiller">
        <span><b id="lblGapFiller">防微缝底衬描边（1.0 px，可选）</b><small id="hintGapFiller">默认关闭（0 px 纯填充，最适配 Lumina 3D 转换器）；开启后消除浏览器抗锯齿微缝。</small></span>
      </label>
    </div>
  </div>

  <div class="acts">
    <button id="convert" class="primary" disabled>选择图片并转换</button>
    <button id="cancel" hidden>取消</button>
    <button id="handoff" disabled>交给 Lumina 转换器</button>
  </div>

  <div class="lic-note" id="licNote">许可提示：插件源码遵循 Apache-2.0；内置自训 ONNX 权重（line_boundary_v5.onnx、meta_param_predictor.onnx）遵循 CC-BY-NC-SA-4.0，仅限个人/学术/非商用（禁止用于付费软件、商业 API 或商业按需打印流水线）。用户对自有原图保留完整版权。</div>
  <div class="status" id="status">正在连接宿主…</div>
  <div class="bar"><i id="barFill"></i></div>
  <div class="prog" id="progress"></div>
  <div class="prev" id="previewWrap" hidden>
    <img id="previewImg" alt="">
    <div class="meta" id="metaLine"></div>
  </div>
</div>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>
`;

await mkdir(path.join(root, "ui"), { recursive: true });
await writeFile(path.join(root, "ui/index.html"), html, "utf8");
console.log(`ui/index.html written (${html.length} bytes, self-contained)`);
