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
  --bg:#f4f3ef;--card:#ffffff;--ink:#1d1b18;--muted:#6d685f;--line:#e2ded5;--soft:#f0ede6;
  --accent:#d9480f;--accent-ink:#ffffff;
  --checker-a:#e9e6df;--checker-b:#f8f7f3;
}
@media (prefers-color-scheme:dark){:root{
  --bg:#141312;--card:#1d1c1a;--ink:#ecebe7;--muted:#9a958c;--line:#2e2c29;--soft:#262421;
  --accent:#ff6b2c;--accent-ink:#1a0d06;
  --checker-a:#232120;--checker-b:#2b2927;
}}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{font:14px/1.55 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;margin:0;padding:20px;background:var(--bg);color:var(--ink)}
.card{max-width:600px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:20px}
.hdr{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.hdr img{width:40px;height:40px;border-radius:10px;flex:0 0 auto}
h1{font-size:17px;font-weight:600;margin:0}
.sub{color:var(--muted);margin:2px 0 0;font-size:12.5px}
.opts{display:flex;flex-direction:column;gap:8px;margin:14px 0}
.opt{display:flex;align-items:flex-start;gap:8px;padding:9px 11px;border:1px solid var(--line);border-radius:10px;font-size:12.5px;cursor:pointer}
.opt input{margin-top:2px;accent-color:var(--accent)}
.opt b{display:block;font-size:13px}
.opt small{color:var(--muted)}
.row{display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border:1px solid var(--line);border-radius:10px;font-size:13px}
.srow{display:flex;flex-direction:column;gap:5px;padding:9px 11px;border:1px solid var(--line);border-radius:10px;font-size:12.5px}
.srow-hdr{display:flex;align-items:center;justify-content:space-between;gap:8px}
.srow-hdr b{font-size:12.8px}
.srow-ctl{display:flex;align-items:center;gap:8px}
.srow-ctl small{color:var(--muted);font-size:11px;min-width:22px;text-align:center}
.srow-ctl input[type=range]{flex:1;accent-color:var(--accent)}
.val-edit{cursor:text;font-weight:700;color:var(--accent);border-bottom:1px dashed var(--accent);padding:1px 4px;border-radius:5px;font-variant-numeric:tabular-nums}
.val-edit:hover{background:var(--soft)}
.val-input{width:64px;padding:1px 5px;border-radius:5px;border:1.5px solid var(--accent);background:var(--card);color:var(--ink);font:inherit;font-size:12px;font-weight:700;text-align:right;outline:none}
select{font:inherit;padding:4px 8px;border:1px solid var(--line);border-radius:7px;background:var(--soft);color:var(--ink)}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
button{font:inherit;padding:9px 16px;border-radius:9px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;font-weight:500}
button:disabled{opacity:.45;cursor:not-allowed}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink);font-weight:600}
.status{margin-top:14px;padding:10px 12px;background:var(--soft);border-radius:9px;font-size:13px}
.bar{height:5px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:8px}
.bar i{display:block;height:100%;width:0;background:var(--accent);transition:width .3s}
.prog{margin-top:6px;color:var(--muted);font-size:12px;min-height:18px}
.prev{margin-top:14px;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:repeating-conic-gradient(var(--checker-a) 0 25%,var(--checker-b) 0 50%) 0 0/16px 16px;text-align:center}
.prev img{max-width:100%;max-height:320px;display:block;margin:0 auto;object-fit:contain}
.meta{padding:7px 10px;background:var(--card);border-top:1px solid var(--line);font-size:12px;color:var(--muted);text-align:left}
.lic-note{margin-top:10px;padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:var(--soft);font-size:11.5px;color:var(--muted);line-height:1.45}
</style>
</head>
<body>
<div class="card">
  <div class="hdr">
    <img src="${iconData}" alt="">
    <div>
      <h1 id="title">Lumina-IMTVec 矢量引擎</h1>
      <p class="sub" id="sub">面向 Lumina 叠色 3D 打印的纯 ONNX 双层平面矢量引擎。</p>
    </div>
  </div>
  <div class="opts">
    <label class="opt">
      <input type="checkbox" id="colorMerge" checked>
      <span><b id="lblColorMerge">智能色彩合并与去毛边（可选）</b><small id="hintColorMerge">按 8 类主体面积/线长比例合并近色块、均色融合细发丝并清理边缘毛边；关闭则保留全量原始分区。</small></span>
    </label>
    <label class="opt">
      <input type="checkbox" id="smoothLines" checked>
      <span><b id="lblSmooth">抑制线条锯齿（平滑锐化）</b><small id="hintSmooth">将共享边界拟合为平滑三次贝塞尔曲线与圆弧。</small></span>
    </label>
    <div class="row">
      <b id="lblScale">细节放大倍率</b>
      <select id="srScale">
        <option value="2" selected>2× (默认 / Default)</option>
        <option value="5">5× (高密线条 / Fine)</option>
      </select>
    </div>
    <div class="srow">
      <div class="srow-hdr"><b id="lblTargetColors">目标色彩数量</b><span class="val-edit" id="targetColorsVal" title="点击数字直接修改">128</span></div>
      <div class="srow-ctl"><small>48</small><input type="range" id="targetColors" min="48" max="256" step="4" value="128"><small>256</small></div>
    </div>
    <div class="srow">
      <div class="srow-hdr"><b id="lblInkMin">墨线最小宽度</b><span class="val-edit" id="inkMinVal" title="点击数字直接修改">1.4 px</span></div>
      <div class="srow-ctl"><small>0.4</small><input type="range" id="inkMin" min="0.4" max="6.0" step="0.1" value="1.4"><small>6.0</small></div>
    </div>
    <div class="srow">
      <div class="srow-hdr"><b id="lblInkMax">墨线最大宽度</b><span class="val-edit" id="inkMaxVal" title="点击数字直接修改">3.3 px</span></div>
      <div class="srow-ctl"><small>0.6</small><input type="range" id="inkMax" min="0.6" max="10.0" step="0.1" value="3.3"><small>10.0</small></div>
    </div>
    <div class="srow">
      <div class="srow-hdr"><b id="lblOscSpan">锯齿平滑跨度（默认 10 px）</b><span class="val-edit" id="oscSpanVal" title="点击数字直接修改">10.0 px</span></div>
      <div class="srow-ctl"><small>0</small><input type="range" id="oscSpan" min="0" max="30" step="0.5" value="10.0"><small>30</small></div>
    </div>
  </div>
  <div class="acts">
    <button id="convert" class="primary" disabled>选择图片并转换</button>
    <button id="cancel" hidden>取消</button>
    <button id="handoff" disabled>交给 Lumina 转换器</button>
  </div>
  <div class="lic-note" id="licNote">许可提示：插件代码遵循 Apache-2.0；内置 5 个自训 ONNX 权重遵循 CC-BY-NC-SA-4.0，仅限个人/学术/非商用（禁止用于付费软件、商业 API 或商业按需打印流水线）。</div>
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
