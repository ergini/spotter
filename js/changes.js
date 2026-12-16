// Follow-along: compares tiny grey frames of the shared screen, all on this
// machine. Nothing here leaves the page.

export function toGray(rgba, width, height, outW = 64, outH = 36) {
  const out = new Uint8Array(outW * outH);
  for (let y = 0; y < outH; y++) {
    const sy = Math.min(height - 1, Math.floor(((y + 0.5) * height) / outH));
    for (let x = 0; x < outW; x++) {
      const sx = Math.min(width - 1, Math.floor(((x + 0.5) * width) / outW));
      const i = (sy * width + sx) * 4;
      out[y * outW + x] = (rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 1000;
    }
  }
  return out;
}

export function frameDiff(a, b) {
  if (a.length !== b.length) throw new Error('frames differ in size');
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

// idle -> changing (a frame moved more than changeAt) -> settled (settleFrames
// quiet frames in a row after a change). Call reset() after acting on it.
export class ChangeWatcher {
  constructor({ changeAt = 3, settleFrames = 3 } = {}) {
    this.changeAt = changeAt;
    this.settleFrames = settleFrames;
    this.reset();
  }

  reset() {
    this.prev = null;
    this.state = 'idle';
    this.quiet = 0;
  }

  push(frame) {
    if (!this.prev) {
      this.prev = frame;
      return this.state;
    }
    const diff = frameDiff(this.prev, frame);
    this.prev = frame;
    if (diff > this.changeAt) {
      this.state = 'changing';
      this.quiet = 0;
    } else if (this.state === 'changing') {
      this.quiet += 1;
      if (this.quiet >= this.settleFrames) this.state = 'settled';
    }
    return this.state;
  }
}
