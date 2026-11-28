import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("manifest identity and version match package.json", async () => {
  const manifest = JSON.parse(await readFile(path.join(root, "manifest.json"), "utf8"));
  const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(manifest.manifestVersion, 2);
  assert.equal(manifest.id, "community.lumina-imtvec");
  assert.equal(manifest.version, pkg.version);
  assert.equal(manifest.entrypoints.ui, "ui/index.html");
  assert.equal(manifest.backend.models.length, 8);
});

test("bundled ui/index.html is self-contained and has <head> before <script>", async () => {
  const html = await readFile(path.join(root, "ui/index.html"), "utf8");
  const headIdx = html.indexOf("<head");
  const scriptIdx = html.indexOf("<script");
  assert.ok(headIdx >= 0 && scriptIdx > headIdx);
  assert.equal(/\b(?:eval|import)\s*\(/i.test(html), false);
});
