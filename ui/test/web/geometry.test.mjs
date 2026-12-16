import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitPicture, cropAround, toScreen, toPercent, fractionRect } from '../../src/web/lib/geometry.js';

test('the crop contains the target and stays inside the picture', () => {
  const box = { x: 900, y: 700, w: 60, h: 40 };
  const c = cropAround(box, 1000, 800);
  assert.ok(c.sx >= 0 && c.sy >= 0);
  assert.ok(c.sx + c.sw <= 1000 && c.sy + c.sh <= 800);
  assert.ok(box.x >= c.sx && box.x + box.w <= c.sx + c.sw);
  assert.ok(box.y >= c.sy && box.y + box.h <= c.sy + c.sh);
});

test('a small target gets a crop of at least the minimum side', () => {
  const c = cropAround({ x: 500, y: 400, w: 10, h: 10 }, 1000, 800);
  assert.ok(c.sw >= 160 && c.sh >= 160);
});

test('scale maps still pixels back to screen pixels', () => {
  assert.deepEqual(toScreen({ x: 640, y: 320, w: 128, h: 64 }, 0.5), { x: 1280, y: 640, w: 256, h: 128 });
});

test('percentages place the ring over the same spot at any display size', () => {
  const p = toPercent({ x: 100, y: 200, w: 50, h: 25 }, 1000, 500);
  assert.deepEqual(p, { left: 10, top: 40, width: 5, height: 5 });
});

test('pointer fractions are ordered and clamped', () => {
  assert.deepEqual(fractionRect(200, 100, 50, 300, 100, 400), { x: 0.5, y: 0.25, w: 0.5, h: 0.5 });
  const f = fractionRect(-50, -10, 500, 900, 100, 100);
  assert.deepEqual(f, { x: 0, y: 0, w: 1, h: 1 });
});

test('a picture is never sent bigger than the provider keeps it', () => {
  assert.deepEqual(fitPicture(1280, 800), { width: 1280, height: 800 });
  for (const [w, h] of [[3456, 2234], [1920, 1080], [900, 3000], [5120, 1440]]) {
    for (const limits of [{}, { maxEdge: 1568, maxPatches: 1500 }]) {
      const p = fitPicture(w, h, limits);
      assert.ok(Math.max(p.width, p.height) <= (limits.maxEdge ?? 1920));
      assert.ok(Math.ceil(p.width / 28) * Math.ceil(p.height / 28) <= (limits.maxPatches ?? 3000));
      assert.ok(Math.abs(p.width / p.height - w / h) < 0.01 * (w / h));
    }
  }
});
