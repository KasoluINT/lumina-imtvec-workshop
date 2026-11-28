const SAFE_FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._ -]{0,127}$/;
const MAX_FILE_NAME_LENGTH = 128;

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const KNOWN_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp"]);

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return "";
  const ext = name.slice(dot + 1).toLowerCase();
  return KNOWN_EXTENSIONS.has(ext) ? ext : "";
}

export function isHostSafeFileName(name: string): boolean {
  return SAFE_FILE_NAME.test(name) && !/[. ]$/.test(name);
}

export function safeTaskFileName(name: string, mimeType: string): string {
  if (isHostSafeFileName(name)) return name;
  const ext = EXTENSION_BY_MIME[mimeType] || extensionOf(name) || "png";
  const dot = name.lastIndexOf(".");
  const rawStem = dot > 0 ? name.slice(0, dot) : name;
  const budget = MAX_FILE_NAME_LENGTH - ext.length - 1;
  let stem = rawStem
    .replace(/[^A-Za-z0-9._ -]/g, "-")
    .replace(/^[^A-Za-z0-9]+/, "")
    .replace(/[. ]+$/, "");
  if (stem.length > budget) {
    stem = stem.slice(0, budget).replace(/[. ]+$/, "");
  }
  if (stem.length === 0) stem = "image";
  const candidate = `${stem}.${ext}`;
  return isHostSafeFileName(candidate) ? candidate : `image.${ext}`;
}

export function safeTaskMimeType(mimeType: string, name: string): string {
  const trimmed = (mimeType ?? "").trim();
  if (trimmed.length > 0 && trimmed.length <= 127) return trimmed;
  const ext = extensionOf(name);
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  return "image/png";
}
