import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMediaRequest, frameGeometry } from "../../src/desktop/logic/media.js";

test("rejects a request without an id or with an unknown kind", () => {
  assert.equal(parseMediaRequest({ kind: "frame" }).ok, false);
  assert.equal(parseMediaRequest({ id: 1, kind: "video" }).ok, false);
  assert.equal(parseMediaRequest(null).ok, false);
});

test("record needs 1 to 60 seconds", () => {
  assert.equal(parseMediaRequest({ id: 2, kind: "record", arg: 0 }).ok, false);
  assert.equal(parseMediaRequest({ id: 2, kind: "record", arg: 61 }).ok, false);
  assert.equal(parseMediaRequest({ id: 2, kind: "record", arg: "nope" }).ok, false);
  const ok = parseMediaRequest({ id: 2, kind: "record", arg: 3, fresh: true });
  assert.deepEqual(ok.request, { id: 2, kind: "record", arg: 3, fresh: true });
});

test("crop needs a rectangle inside the screen", () => {
  assert.equal(parseMediaRequest({ id: 3, kind: "crop", arg: { x: 0, y: 0, w: 0, h: 10 } }).ok, false);
  assert.equal(parseMediaRequest({ id: 3, kind: "crop", arg: { x: 900, y: 0, w: 200, h: 10 } }).ok, false);
  assert.equal(parseMediaRequest({ id: 3, kind: "crop", arg: { x: 100, y: 0, w: 200, h: 10 } }).ok, true);
});

test("a full frame is scaled to 1440 px on its longest side", () => {
  const g = frameGeometry("frame", null, 2880, 1800);
  assert.equal(g.dw, 1440);
  assert.equal(g.dh, 900);
  assert.equal(g.sx, 0);
  assert.equal(g.sw, 2880);
});

test("a small screen is not scaled up", () => {
  const g = frameGeometry("frame", null, 1280, 800);
  assert.equal(g.dw, 1280);
  assert.equal(g.dh, 800);
});

test("a crop keeps its real size and source rectangle", () => {
  const g = frameGeometry("crop", { x: 100, y: 200, w: 500, h: 250 }, 2000, 1000);
  assert.deepEqual(g, { sx: 200, sy: 200, sw: 1000, sh: 250, dw: 1000, dh: 250 });
});

test("output is never empty", () => {
  const g = frameGeometry("crop", { x: 0, y: 0, w: 1, h: 1 }, 100, 100);
  assert.equal(g.dw >= 1 && g.dh >= 1, true);
});
