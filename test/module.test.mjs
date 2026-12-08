import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("manifest identity, version, single-model declaration, and pre-install license disclosure", async () => {
  const manifest = JSON.parse(await readFile(path.join(root, "manifest.json"), "utf8"));
  const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(manifest.manifestVersion, 2);
  assert.equal(manifest.id, "community.lumina-imtvec");
  assert.equal(manifest.version, pkg.version);
  assert.equal(manifest.version, "3.0.0");
  assert.equal(manifest.entrypoints.ui, "ui/index.html");
  assert.equal(manifest.backend.models.length, 1);
  assert.equal(manifest.backend.models[0].id, "boundary_contour_v4");
  assert.equal(manifest.backend.models[0].license, "CC-BY-NC-SA-4.0");
  assert.deepEqual(manifest.backend.capabilities, []);
  assert.ok(manifest.description["zh-CN"].length <= 200);
  assert.ok(manifest.description["en-US"].length <= 200);
  assert.match(manifest.description["zh-CN"], /CC-BY-NC-SA-4\.0/);
  assert.match(manifest.description["en-US"], /CC-BY-NC-SA-4\.0/);
});

test("bundled ui/index.html is self-contained, has <head> before <script>, and no dynamic code", async () => {
  const html = await readFile(path.join(root, "ui/index.html"), "utf8");
  const headIdx = html.indexOf("<head");
  const scriptIdx = html.indexOf("<script");
  assert.ok(headIdx >= 0 && scriptIdx > headIdx);
  assert.equal(/\b(?:eval|import)\s*\(/i.test(html), false);
  assert.equal(/https?:\/\//i.test(html), false);
});

test("buildHandoffRequest preserves SVG/PNG bytes, bounds, colorLibraryId, and v3 recipe payload", async () => {
  const bundled = await build({
    entryPoints: [path.join(root, "src/handoff.ts")],
    bundle: true,
    format: "esm",
    target: "es2022",
    write: false,
  });
  const modUrl = `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`;
  const { newConversion, buildHandoffRequest } = await import(modUrl);
  const png = new Uint8Array([137, 80, 78, 71]).buffer;
  const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>").buffer;
  const conv = newConversion({
    pngBytes: png,
    svgBytes: svg,
    pixelWidth: 960,
    pixelHeight: 1440,
    paths: 420,
    colors: 64,
    colorTier: "high",
    maxGradSteps: 8,
    gradientMode: "solid",
    gapFiller: false,
    linearGradients: 0,
    radialGradients: 0,
    tol: 0.3,
    inputName: "sample.png",
  });
  const req = buildHandoffRequest(conv, {
    projectSchema: "community.lumina-imtvec/v2",
    renderSchema: "community.lumina-imtvec-render/v2",
    colorLibraryId: "lumina-default",
  });
  assert.equal(req.moduleId, "community.lumina-imtvec");
  assert.equal(req.moduleVersion, "3.0.0");
  assert.equal(req.preserveCanvasBounds, true);
  assert.equal(req.colorLibraryId, "lumina-default");
  assert.equal(req.pngBytes.byteLength, 4);
  assert.ok(req.svgBytes && req.svgBytes.byteLength > 10);
  assert.equal(req.recipeSource.payload.engine, "lumina-imtvec-subpixel-v3");
  assert.equal(req.recipeSource.payload.colorTier, "high");
  assert.equal(req.recipeSource.payload.gradientMode, "solid");
  assert.equal(req.recipeSource.payload.gapFiller, false);
});
