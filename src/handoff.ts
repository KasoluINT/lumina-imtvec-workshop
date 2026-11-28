import type { WorkshopImageHandoff } from "@lumina/workshop-sdk";
import { MODULE_ID, MODULE_VERSION } from "./version.ts";

const MM_PER_PIXEL = 25.4 / 300;

export interface ConversionResult {
  projectId: string;
  pngBytes: ArrayBuffer;
  svgBytes: ArrayBuffer | null;
  pixelWidth: number;
  pixelHeight: number;
  paths: number;
  colors: number;
  colorMerge: boolean;
  smoothLines: boolean;
  srScale: number;
  inputName: string;
}

export function newConversion(input: Omit<ConversionResult, "projectId">): ConversionResult {
  return {
    ...input,
    projectId: crypto.randomUUID(),
  };
}

export interface HandoffContext {
  projectSchema: string;
  renderSchema: string;
  colorLibraryId: string | null;
}

export function buildHandoffRequest(
  result: ConversionResult,
  ctx: HandoffContext,
): WorkshopImageHandoff {
  const pngBytes = result.pngBytes.slice(0);
  const svgBytes = result.svgBytes ? result.svgBytes.slice(0) : undefined;
  return {
    moduleId: MODULE_ID,
    moduleVersion: MODULE_VERSION,
    projectId: result.projectId,
    pngBytes,
    ...(svgBytes ? { svgBytes } : {}),
    pixelWidth: result.pixelWidth,
    pixelHeight: result.pixelHeight,
    recommendedWidthMm: Math.round(result.pixelWidth * MM_PER_PIXEL * 100) / 100,
    recommendedHeightMm: Math.round(result.pixelHeight * MM_PER_PIXEL * 100) / 100,
    preserveCanvasBounds: true,
    colorLibraryId: ctx.colorLibraryId,
    recipeSource: {
      manifestSchemaVersion: 1,
      moduleId: MODULE_ID,
      moduleVersion: MODULE_VERSION,
      projectSchemaVersion: ctx.projectSchema,
      renderSchemaVersion: ctx.renderSchema,
      payload: {
        source: result.inputName,
        engine: "lumina-imtvec",
        colorMerge: result.colorMerge,
        smoothLines: result.smoothLines,
        srScale: result.srScale,
      },
    },
  };
}
