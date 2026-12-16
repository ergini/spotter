// Coordinates. A still is `width` x `height` pixels, origin top left.
// `scale` is still pixels per screen pixel, so a box maps back with toScreen.

export function cropAround(box, width, height, { pad = 0.6, minSide = 160, aspect = 1 } = {}) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const side = Math.max(minSide, Math.max(box.w, box.h) * (1 + pad * 2));
  const sw = Math.min(width, side * aspect);
  const sh = Math.min(height, side);
  const sx = Math.max(0, Math.min(width - sw, cx - sw / 2));
  const sy = Math.max(0, Math.min(height - sh, cy - sh / 2));
  return { sx: Math.round(sx), sy: Math.round(sy), sw: Math.round(sw), sh: Math.round(sh) };
}

// The biggest size a picture can be sent at without the provider shrinking it,
// which would shift every box it sends back. Claude counts 28 px patches:
// 4,784 of them from Claude 4.7 on, 1,568 before that.
export function fitPicture(width, height, { maxEdge = 1920, maxPatches = 3000 } = {}) {
  let scale = Math.min(1, maxEdge / Math.max(width, height));
  const size = () => [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
  let [w, h] = size();
  while (Math.ceil(w / 28) * Math.ceil(h / 28) > maxPatches) {
    scale *= 0.98;
    [w, h] = size();
  }
  return { width: w, height: h };
}

export function toScreen(box, scale) {
  return { x: box.x / scale, y: box.y / scale, w: box.w / scale, h: box.h / scale };
}

export function toPercent(box, width, height) {
  return {
    left: (box.x / width) * 100,
    top: (box.y / height) * 100,
    width: (box.w / width) * 100,
    height: (box.h / height) * 100,
  };
}

// Turns two pointer positions (CSS px, relative to a box of cw x ch) into
// fractions of that box, ordered and clamped to 0..1.
export function fractionRect(x0, y0, x1, y1, cw, ch) {
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ax = clamp(Math.min(x0, x1) / cw);
  const ay = clamp(Math.min(y0, y1) / ch);
  const bx = clamp(Math.max(x0, x1) / cw);
  const by = clamp(Math.max(y0, y1) / ch);
  return { x: ax, y: ay, w: bx - ax, h: by - ay };
}
