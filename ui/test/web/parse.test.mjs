import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractJson, validateReply, clampBox } from '../../src/web/lib/parse.js';

const good = { say: 'Open Settings.', target: { x: 100, y: 50, w: 80, h: 30 }, label: 'Settings', done: false, question: null };

test('reads bare JSON', () => {
  const r = validateReply(JSON.stringify(good), 1000, 800);
  assert.equal(r.ok, true);
  assert.deepEqual(r.target, { x: 100, y: 50, w: 80, h: 30 });
  assert.equal(r.say, 'Open Settings.');
});

test('reads JSON wrapped in a code fence or stray prose', () => {
  assert.equal(validateReply('```json\n' + JSON.stringify(good) + '\n```', 1000, 800).ok, true);
  assert.equal(validateReply('Sure! ' + JSON.stringify(good) + ' Hope it helps.', 1000, 800).ok, true);
});

test('garbage, arrays and empty replies are rejected', () => {
  assert.equal(validateReply('no json here', 100, 100).reason, 'garbage');
  assert.equal(validateReply('[1,2,3]', 100, 100).reason, 'garbage');
  assert.equal(validateReply(null, 100, 100).reason, 'garbage');
  assert.equal(validateReply('{"say": "   "}', 100, 100).reason, 'no-say');
});

test('a refusal flag is reported as a refusal', () => {
  assert.equal(validateReply('{"refusal": true, "say": "no"}', 100, 100).reason, 'refusal');
});

test('a target outside the picture is clamped to it', () => {
  const r = validateReply(JSON.stringify({ say: 'x', target: { x: 900, y: -20, w: 300, h: 60 } }), 1000, 800);
  assert.deepEqual(r.target, { x: 900, y: 0, w: 100, h: 40 });
});

test('a target that is missing a number or too small becomes null, never a ring', () => {
  assert.equal(validateReply(JSON.stringify({ say: 'x', target: { x: 1, y: 1, w: 'big', h: 9 } }), 100, 100).target, null);
  assert.equal(validateReply(JSON.stringify({ say: 'x', target: { x: 10, y: 10, w: 2, h: 40 } }), 100, 100).target, null);
  assert.equal(clampBox({ x: 500, y: 500, w: 10, h: 10 }, 100, 100), null);
  assert.equal(clampBox(null, 100, 100), null);
});

test('done true drops the target', () => {
  const r = validateReply(JSON.stringify({ say: 'Saved.', done: true, target: { x: 1, y: 1, w: 50, h: 50 } }), 100, 100);
  assert.equal(r.done, true);
  assert.equal(r.target, null);
});

test('a question with no say becomes the say', () => {
  const r = validateReply(JSON.stringify({ say: '', question: 'Which invoice?', target: null }), 100, 100);
  assert.equal(r.ok, true);
  assert.equal(r.say, 'Which invoice?');
  assert.equal(r.question, 'Which invoice?');
});

test('long text is cut and whitespace is collapsed', () => {
  const r = validateReply(JSON.stringify({ say: 'a \n\n b '.repeat(200) }), 100, 100);
  assert.ok(r.say.length <= 280);
  assert.ok(!/\s{2}/.test(r.say));
});

test('extractJson returns null for broken JSON', () => {
  assert.equal(extractJson('{"say": '), null);
});

test('a grid box lands on the same spot as its pixel box', () => {
  const reply = JSON.stringify({ say: 'Here.', target: { x: 500, y: 250, w: 100, h: 50 } });
  assert.deepEqual(validateReply(reply, 1600, 800, { grid: true }).target, { x: 800, y: 200, w: 160, h: 40 });
  assert.deepEqual(validateReply(reply, 1600, 800).target, { x: 500, y: 250, w: 100, h: 50 });
});
