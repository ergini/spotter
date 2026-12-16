import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toGray, frameDiff, ChangeWatcher } from '../../src/web/lib/changes.js';

const flat = (v, n) => new Uint8Array(n).fill(v);

test('identical frames differ by zero', () => {
  assert.equal(frameDiff(flat(10, 50), flat(10, 50)), 0);
});

test('a change is seen, then a settle after quiet frames', () => {
  const w = new ChangeWatcher({ changeAt: 3, settleFrames: 2 });
  assert.equal(w.push(flat(0, 100)), 'idle');
  assert.equal(w.push(flat(0, 100)), 'idle');
  assert.equal(w.push(flat(50, 100)), 'changing');
  assert.equal(w.push(flat(50, 100)), 'changing');
  assert.equal(w.push(flat(50, 100)), 'settled');
});

test('a small wobble (video noise) is not a change', () => {
  const w = new ChangeWatcher({ changeAt: 3, settleFrames: 2 });
  w.push(flat(100, 100));
  assert.equal(w.push(flat(101, 100)), 'idle');
  assert.equal(w.push(flat(102, 100)), 'idle');
});

test('reset starts over', () => {
  const w = new ChangeWatcher();
  w.push(flat(0, 10));
  w.push(flat(90, 10));
  w.reset();
  assert.equal(w.state, 'idle');
  assert.equal(w.push(flat(90, 10)), 'idle');
});

test('toGray samples down to 64 by 36 luma values', () => {
  const rgba = new Uint8Array(4 * 128 * 72);
  for (let i = 0; i < rgba.length; i += 4) { rgba[i] = 255; rgba[i + 1] = 255; rgba[i + 2] = 255; rgba[i + 3] = 255; }
  const g = toGray(rgba, 128, 72);
  assert.equal(g.length, 64 * 36);
  assert.equal(g[0], 255);
});
