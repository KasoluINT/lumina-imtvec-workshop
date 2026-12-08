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
.card{max-width:620px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px;box-shadow:0 8px 28px rgba(15,23,42,.08)}
.hdr{display:flex;align-items:center;gap:12px;margin-bottom:16px}
.hdr img{width:42px;height:42px;border-radius:11px;flex:0 0 auto;border:1px solid var(--line)}
.hdr-title{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
h1{font-size:17px;font-weight:700;margin:0;letter-spacing:-.01em}
.badge{font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--accent-soft);color:var(--accent);border:1px solid rgba(56,189,248,.28)}
.sub{color:var(--muted);margin:3px 0 0;font-size:12.2px}
.sec{margin:13px 0}
.sec-lbl{display:block;font-size:12.5px;font-weight:600;margin-bottom:7px;color:var(--ink)}
.tier-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
.tier-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:9px 6px;border-radius:10px;border:1px solid var(--line);background:var(--soft);color:var(--ink);cursor:pointer;transition:border-color .15s,background .15s,transform .1s}
.tier-btn b{font-size:13px;font-weight:700}
.tier-btn small{font-size:11px;color:var(--muted)}
.tier-btn.active{border-color:var(--accent);background:var(--accent-soft);box-shadow:inset 0 0 0 1px var(--accent)}
.tier-btn.active b{color:var(--accent)}
.tier-hint{margin:6px 0 0;font-size:11.8px;color:var(--muted)}
.mode-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mode-btn{text-align:left;padding:10px 11px;border-radius:10px;border:1px solid var(--line);background:var(--soft);color:var(--ink);cursor:pointer;transition:border-color .15s,background .15s}
.mode-btn b{display:block;font-size:12.8px;font-weight:700;margin-bottom:2px}
.mode-btn small{display:block;font-size:11.2px;color:var(--muted);line-height:1.4}
.mode-btn.active{border-color:var(--accent);background:var(--accent-soft);box-shadow:inset 0 0 0 1px var(--accent)}
.mode-btn.active b{color:var(--accent)}
.opt{display:flex;align-items:flex-start;gap:9px;padding:10px 11px;border:1px solid var(--line);border-radius:10px;font-size:12.5px;cursor:pointer;background:var(--soft)}
.opt input{margin-top:2px;accent-color:var(--accent)}
.opt b{display:block;font-size:12.8px}
.opt small{color:var(--muted);font-size:11.5px}
.srow{display:flex;flex-direction:column;gap:5px;padding:10px 11px;border:1px solid var(--line);border-radius:10px;font-size:12.5px;background:var(--soft)}
.srow-hdr{display:flex;align-items:center;justify-content:space-between;gap:8px}
.srow-hdr b{font-size:12.6px}
.srow-ctl{display:flex;align-items:center;gap:8px}
.srow-ctl small{color:var(--muted);font-size:11px;min-width:28px;text-align:center}
.srow-ctl input[type=range]{flex:1;accent-color:var(--accent)}
.val-edit{cursor:text;font-weight:700;color:var(--accent);border-bottom:1px dashed var(--accent);padding:1px 4px;border-radius:5px;font-variant-numeric:tabular-nums}
.val-input{width:64px;padding:1px 5px;border-radius:5px;border:1.5px solid var(--accent);background:var(--card);color:var(--ink);font:inherit;font-size:12px;font-weight:700;text-align:right;outline:none}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:15px}
.acts button{font:inherit;padding:9.5px 16px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;font-weight:600}
.acts button:disabled{opacity:.45;cursor:not-allowed}
.acts button.primary{background:linear-gradient(135deg,var(--accent),var(--accent-2));border-color:transparent;color:var(--accent-ink);font-weight:700}
.lic-note{margin-top:12px;padding:8px 10px;border-radius:9px;border:1px solid var(--line);background:var(--soft);font-size:11.4px;color:var(--muted);line-height:1.48}
.status{margin-top:12px;padding:10px 12px;background:var(--soft);border:1px solid var(--line);border-radius:10px;font-size:12.8px}
.bar{height:5px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:8px}
.bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--accent),var(--accent-2));transition:width .3s}
.prog{margin-top:6px;color:var(--muted);font-size:11.8px;min-height:18px}
.prev{margin-top:14px;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:repeating-conic-gradient(var(--checker-a) 0 25%,var(--checker-b) 0 50%) 0 0/16px 16px;text-align:center}
.prev img{max-width:100%;max-height:340px;display:block;margin:0 auto;object-fit:contain}
.meta{padding:8px 11px;background:var(--card);border-top:1px solid var(--line);font-size:11.8px;color:var(--muted);text-align:left}
</style>
</head>
<body>
<div class="card">
  <div class="hdr">
    <img src="${iconData}" alt="">
    <div>
      <div class="hdr-title">
        <h1 id="title">Lumina-IMTVec 矢量引擎</h1>
        <span class="badge" id="verBadge">v3.0.2 · Subpixel-Vec</span>
      </div>
      <p class="sub" id="sub">单模型 Stage-1 V4 亚像素共享边界矢量引擎（零重叠 L/A/Q/C 平面拟合，支持透明底）。</p>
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
    <span class="sec-lbl" id="lblGradMode">填充与渐变输出模式</span>
    <div class="mode-grid">
      <button type="button" class="mode-btn active" id="modeSolid">
        <b id="solidTitle">纯色平滑分层（3D 打印推荐）</b>
        <small id="solidDesc">纯平涂无重叠色块，无 &lt;defs&gt; 渐变标签，最适配 Lumina 叠色 3D 转换器。</small>
      </button>
      <button type="button" class="mode-btn" id="modeSvgGrad">
        <b id="svgGradTitle">真 SVG 渐变（线性 / 椭圆径向）</b>
        <small id="svgGradDesc">将柔和光影拟合为原生线性与椭圆径向渐变，适合矢量设计软件与网页渲染。</small>
      </button>
    </div>
  </div>

  <div class="sec">
    <label class="opt">
      <input type="checkbox" id="gapFiller">
      <span><b id="lblGapFiller">防微缝底衬描边（1.0 px，可选）</b><small id="hintGapFiller">默认关闭（0 px 纯填充，适合 3D 转换器）；开启后消除浏览器抗锯齿共享边界微缝。</small></span>
    </label>
  </div>

  <div class="sec">
    <div class="srow">
      <div class="srow-hdr"><b id="lblTol">共享边界曲线拟合容差（点击数字修改）</b><span class="val-edit" id="tolVal" title="点击数字直接修改">0.30 px</span></div>
      <div class="srow-ctl"><small>0.15</small><input type="range" id="tol" min="0.15" max="0.60" step="0.01" value="0.30"><small>0.60</small></div>
    </div>
  </div>

  <div class="acts">
    <button id="convert" class="primary" disabled>选择图片并转换</button>
    <button id="cancel" hidden>取消</button>
    <button id="handoff" disabled>交给 Lumina 转换器</button>
  </div>

  <div class="lic-note" id="licNote">许可提示：插件源码遵循 Apache-2.0；内置单个自训 ONNX 权重（boundary_contour_v4.onnx）遵循 CC-BY-NC-SA-4.0，仅限个人/学术/非商用（禁止用于付费软件、商业 API 或商业按需打印流水线）。用户对自有原图保留完整版权。</div>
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
