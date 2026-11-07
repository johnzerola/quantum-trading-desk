export type Quality = "eco" | "balanced" | "high";

export interface QualitySettings { dpr: number; fps: number; antialias: boolean; labelMs: number; decorations: boolean }

export const QUALITY: Record<Quality, QualitySettings> = {
  eco: { dpr: 0.6, fps: 20, antialias: false, labelMs: 300, decorations: false },
  balanced: { dpr: 1, fps: 30, antialias: false, labelMs: 125, decorations: true },
  high: { dpr: 1.5, fps: 60, antialias: true, labelMs: 80, decorations: true },
};

export const QUALITY_LABEL: Record<Quality, string> = { eco: "Econômico", balanced: "Equilibrado", high: "Alta qualidade" };

/** Low-end devices or low battery start in economy mode. */
export function detectQuality(info: { cores?: number | undefined; memory?: number | undefined; batteryLow?: boolean | undefined; saveData?: boolean | undefined }): Quality {
  if (info.batteryLow || info.saveData) return "eco";
  if ((info.cores ?? 8) <= 4 || (info.memory ?? 8) <= 4) return "eco";
  return "balanced";
}
