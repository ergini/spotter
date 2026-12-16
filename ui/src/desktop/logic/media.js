// Screen capture geometry for "media" requests from the engine. The canvas
// work stays in the window; the arithmetic lives here so it can be tested.

/**
 * @typedef {{ id: number, kind: "frame" | "crop" | "record", arg: any, fresh?: boolean }} MediaRequest
 */

/**
 * Checks a request from the engine before anything is captured.
 * @param {any} data
 * @returns {{ ok: true, request: MediaRequest } | { ok: false, error: string }}
 */
export function parseMediaRequest(data) {
  if (!data || typeof data !== "object") return { ok: false, error: "Missing media request" };
  const { id, kind, arg, fresh } = data;
  if (!Number.isInteger(id)) return { ok: false, error: "Missing media id" };
  if (kind === "record") {
    const seconds = Number(arg);
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 60)
      return { ok: false, error: "Recording length must be 1 to 60 seconds" };
    return { ok: true, request: { id, kind, arg: seconds, fresh: !!fresh } };
  }
  if (kind === "crop") {
    const r = arg;
    const valid =
      r &&
      [r.x, r.y, r.w, r.h].every((n) => Number.isFinite(n) && n >= 0 && n <= 1000) &&
      r.w > 0 &&
      r.h > 0 &&
      r.x + r.w <= 1000 &&
      r.y + r.h <= 1000;
    if (!valid) return { ok: false, error: "Crop must be inside the screen" };
    return { ok: true, request: { id, kind, arg: { x: r.x, y: r.y, w: r.w, h: r.h }, fresh: !!fresh } };
  }
  if (kind === "frame") return { ok: true, request: { id, kind, arg: null, fresh: !!fresh } };
  return { ok: false, error: "Unknown media kind" };
}

/**
 * Source and output rectangle for a frame or a crop of a video of w x h.
 * A full frame is scaled down to at most 1440 px on its longest side; a crop
 * keeps its real size. Coordinates are thousandths of the video.
 * @param {"frame" | "crop"} kind
 * @param {{ x: number, y: number, w: number, h: number } | null} arg
 * @param {number} w
 * @param {number} h
 */
export function frameGeometry(kind, arg, w, h) {
  const r = kind === "crop" ? arg : { x: 0, y: 0, w: 1000, h: 1000 };
  const scale = kind === "crop" ? 1 : Math.min(1, 1440 / Math.max(w, h));
  const dw = Math.max(1, Math.round(((w * r.w) / 1000) * scale));
  const dh = Math.max(1, Math.round(((h * r.h) / 1000) * scale));
  return {
    sx: (w * r.x) / 1000,
    sy: (h * r.y) / 1000,
    sw: (w * r.w) / 1000,
    sh: (h * r.h) / 1000,
    dw,
    dh,
  };
}
