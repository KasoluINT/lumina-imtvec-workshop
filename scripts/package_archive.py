#!/usr/bin/env python3
"""Build the reproducible single-file .lumina-workshop archive + .sha256 checksum."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
BACKEND_SUFFIXES = {".py", ".toml", ".json", ".txt", ".md", ".cfg", ".ini", ".csv"}
FIXED_TIME = (1980, 1, 1, 0, 0, 0)

manifest_bytes = (ROOT / "manifest.json").read_bytes()
manifest = json.loads(manifest_bytes)
asset = f'{manifest["id"]}-{manifest["version"]}.lumina-workshop'
out_dir = ROOT / "dist-package"
out = out_dir / asset

# Bundle full license, Apache-2.0 text, upstream NOTICE, commercial restriction, third-party & SDK licenses
license_parts: list[bytes] = [(ROOT / "LICENSE").read_bytes()]
for extra_name, banner in (
    ("COMMERCIAL-LICENSE.md", b"\n\n--- COMMERCIAL-LICENSE.md ---\n\n"),
    ("NOTICE", b"\n\n--- NOTICE ---\n\n"),
    ("THIRD_PARTY_LICENSES.md", b"\n\n--- THIRD_PARTY_LICENSES.md ---\n\n"),
    ("LICENSE-APACHE-2.0", b"\n\n--- LICENSE-APACHE-2.0 ---\n\n"),
):
    ep = ROOT / extra_name
    if ep.is_file():
        license_parts.append(banner + ep.read_bytes())

sdk_license_path = ROOT / "node_modules" / "@lumina" / "workshop-sdk" / "LICENSE"
if sdk_license_path.is_file():
    license_parts.append(b"\n\n--- @lumina/workshop-sdk LICENSE ---\n\n" + sdk_license_path.read_bytes())

combined_license = b"".join(license_parts)

files: list[tuple[str, bytes]] = [
    ("manifest.json", manifest_bytes),
    ("ui/index.html", (ROOT / "ui/index.html").read_bytes()),
    ("assets/icon.png", (ROOT / "public/assets/icon.png").read_bytes()),
    ("README.md", (ROOT / "README.md").read_bytes()),
    ("LICENSE", combined_license),
]

for path in sorted((ROOT / "backend").rglob("*")):
    if not path.is_file():
        continue
    rel_parts = path.relative_to(ROOT).parts
    if any(part.startswith(".") or part == "__pycache__" for part in rel_parts):
        continue
    if path.suffix.lower() not in BACKEND_SUFFIXES:
        continue
    files.append((path.relative_to(ROOT).as_posix(), path.read_bytes()))


def add(zf: ZipFile, name: str, data: bytes) -> None:
    info = ZipInfo(name, date_time=FIXED_TIME)
    info.create_system = 0
    info.compress_type = ZIP_DEFLATED
    info.external_attr = 0
    zf.writestr(info, data)


out_dir.mkdir(exist_ok=True)
with ZipFile(out, "w", ZIP_DEFLATED, compresslevel=9) as zf:
    for name, data in files:
        add(zf, name, data)

archive_bytes = out.read_bytes()
archive_sha = hashlib.sha256(archive_bytes).hexdigest()
(out_dir / f"{asset}.sha256").write_text(f"{archive_sha}  {asset}\n", encoding="utf-8", newline="\n")

result = {
    "asset": asset,
    "assetBytes": len(archive_bytes),
    "sha256": archive_sha,
    "manifestSha256": hashlib.sha256(manifest_bytes).hexdigest(),
    "fileCount": len(files),
    "files": [name for name, _ in files],
}
print(json.dumps(result, ensure_ascii=False, indent=2))
