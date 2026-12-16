import { test } from "node:test";
import assert from "node:assert/strict";
import { stepView, copyText } from "../../src/desktop/logic/step.js";

test("no step means no step view", () => {
  assert.equal(stepView(null, true), null);
  assert.equal(stepView(undefined, false), null);
});

test("a waiting step offers Next and Skip, and no Stop", () => {
  const v = stepView({ index: 2, text: "Open Settings", state: "waiting" }, true);
  assert.equal(v.label, "Step 2");
  assert.equal(v.text, "Open Settings");
  assert.equal(v.status, "Your turn");
  assert.equal(v.primary, "next");
  assert.equal(v.primaryLabel, "Next");
  assert.equal(v.skip, true);
  assert.equal(v.copy, false);
});

test("a doing step offers Stop only", () => {
  const v = stepView({ index: 1, text: "Wait for the page", state: "doing" }, true);
  assert.equal(v.primary, "stop");
  assert.equal(v.primaryLabel, "Stop");
  assert.equal(v.skip, false);
});

test("typed text turns on Copy text, and whitespace-only text does not", () => {
  assert.equal(stepView({ index: 3, text: "Paste it", state: "waiting", typed: "  hi  " }, true).copy, true);
  assert.equal(stepView({ index: 3, text: "Paste it", state: "waiting", typed: "   " }, true).copy, false);
  assert.equal(copyText({ typed: "  hi  " }), "  hi  ");
  assert.equal(copyText({}), "");
});

test("a finished step ends the view when the engine is no longer running", () => {
  assert.equal(stepView({ index: 4, text: "x", state: "done" }, false), null);
  assert.equal(stepView({ index: 4, text: "x", state: "skipped" }, false), null);
  // A waiting step still shows while the engine is idle: it needs the person.
  assert.notEqual(stepView({ index: 4, text: "x", state: "waiting" }, false), null);
});

test("finished steps read as done or skipped while the run goes on", () => {
  assert.equal(stepView({ index: 5, text: "x", state: "done" }, true).status, "Done");
  assert.equal(stepView({ index: 5, text: "x", state: "skipped" }, true).status, "Skipped");
});
