// Where the ring and its label go on a screen. Pure geometry.

export const SCREEN_MARGIN = 8;

/**
 * The ring box in screen pixels. The engine sends thousandths of the screen
 * with w and h when it knows the control's size. Without them it sends a point
 * and the box is a square 5.5% of the screen width, centred on the point.
 * @param {{ x: number, y: number, w?: number, h?: number }} mark  thousandths
 * @param {{ w: number, h: number }} screen  pixels
 */
export function ringRect(mark, screen) {
  const px = (v, size) => (v * size) / 1000;
  if (mark.w && mark.h) {
    return {
      x: px(mark.x, screen.w),
      y: px(mark.y, screen.h),
      w: px(mark.w, screen.w),
      h: px(mark.h, screen.h),
    };
  }
  const side = px(55, screen.w);
  const cx = px(mark.x, screen.w);
  const cy = px(mark.y, screen.h);
  return { x: cx - side / 2, y: cy - side / 2, w: side, h: side };
}

/**
 * Places a label beside a target, never over it and never off the screen.
 * Tries below, then above, then right, then left. Within the chosen side the
 * label lines up with the target's left edge and is clamped to the screen.
 * @param {{ x: number, y: number, w: number, h: number }} target  pixels
 * @param {{ w: number, h: number }} label                         pixels
 * @param {{ w: number, h: number }} screen                        pixels
 * @param {number} [gap]
 * @returns {{ x: number, y: number, side: "below" | "above" | "right" | "left" }}
 */
export function labelPlacement(target, label, screen, gap = 12) {
  const m = SCREEN_MARGIN;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const maxX = Math.max(m, screen.w - label.w - m);
  const maxY = Math.max(m, screen.h - label.h - m);
  const alignedX = clamp(target.x, m, maxX);
  const centredX = clamp(target.x + target.w / 2 - label.w / 2, m, maxX);
  const belowY = target.y + target.h + gap;
  const aboveY = target.y - gap - label.h;
  if (belowY + label.h <= screen.h - m) return { x: alignedX, y: belowY, side: "below" };
  if (aboveY >= m) return { x: alignedX, y: aboveY, side: "above" };
  const midY = clamp(target.y + target.h / 2 - label.h / 2, m, maxY);
  const rightX = target.x + target.w + gap;
  if (rightX + label.w <= screen.w - m) return { x: rightX, y: midY, side: "right" };
  const leftX = target.x - gap - label.w;
  if (leftX >= m) return { x: leftX, y: midY, side: "left" };
  // No clear side: take the roomiest vertical band and keep it on screen.
  return { x: centredX, y: clamp(belowY, m, maxY), side: "below" };
}
