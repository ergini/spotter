import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coversToRects, paintCovers } from '../../src/web/lib/cover.js';

test('fractions become whole pixel rectangles that cover their area fully', () => {
  const rects = coversToRects([{ x: 0.1, y: 0.2, w: 0.3, h: 0.5 }], 1000, 800);
  assert.deepEqual(rects, [{ x: 100, y: 160, w: 300, h: 400 }]);
});

test('edges round outwards so no pixel of the area leaks', () => {
  const [r] = coversToRects([{ x: 0.1005, y: 0.0, w: 0.0013, h: 1 }], 1000, 1000);
  assert.ok(r.x <= 100 && r.x + r.w >= 101.8);
});

test('out-of-range and broken covers are dropped or clamped', () => {
  assert.deepEqual(coversToRects([{ x: 0.9, y: 0, w: 0.5, h: 1 }], 100, 100), [{ x: 90, y: 0, w: 10, h: 100 }]);
  assert.deepEqual(coversToRects([{ x: 0.2, y: 0.2, w: 0, h: 0.5 }], 100, 100), []);
  assert.deepEqual(coversToRects([{ x: 'a', y: 0, w: 1, h: 1 }, null], 100, 100), []);
});

test('paintCovers fills black on the given rectangles only', () => {
  const calls = [];
  const ctx = { fillRect: (...a) => calls.push(a), fillStyle: '' };
  paintCovers(ctx, [{ x: 1, y: 2, w: 3, h: 4 }]);
  assert.equal(ctx.fillStyle, '#000');
  assert.deepEqual(calls, [[1, 2, 3, 4]]);
});
