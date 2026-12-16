// Cover areas are stored as fractions of the screen, so they keep their place
// at any still size. They are painted black on the still in the page, before
// the still is encoded. Nothing covered ever reaches the encoder.

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function coversToRects(covers, width, height) {
  const rects = [];
  for (const c of covers) {
    if (!c || ![c.x, c.y, c.w, c.h].every(Number.isFinite)) continue;
    const x0 = clamp01(c.x);
    const y0 = clamp01(c.y);
    const x1 = clamp01(c.x + c.w);
    const y1 = clamp01(c.y + c.h);
    if (x1 - x0 <= 0 || y1 - y0 <= 0) continue;
    const px0 = Math.floor(x0 * width);
    const py0 = Math.floor(y0 * height);
    const px1 = Math.ceil(x1 * width);
    const py1 = Math.ceil(y1 * height);
    rects.push({ x: px0, y: py0, w: px1 - px0, h: py1 - py0 });
  }
  return rects;
}

export function paintCovers(ctx, rects) {
  ctx.fillStyle = '#000';
  for (const r of rects) ctx.fillRect(r.x, r.y, r.w, r.h);
}
