import { test } from "node:test";
import assert from "node:assert/strict";
import { isReady, actionLabel, stateLabel } from "../../src/desktop/logic/permissions.js";
import { canSpeak, usesWhisper } from "../../src/desktop/logic/providers.js";
import { ringRect, labelPlacement } from "../../src/desktop/logic/ring.js";
import { goAction, stateLine, answerOpen, placeholderFor } from "../../src/desktop/logic/bar-state.js";

test("a macOS grant revoked after a test is not ready", () => {
  const tested = new Set(["screen"]);
  assert.equal(isReady("screen", "test", tested), true);
  assert.equal(isReady("input", "test", tested), false);
  assert.equal(isReady("screen", "settings", tested), false);
  assert.equal(isReady("mic", "ready", new Set()), true);
});

test("each permission state has a plain action and a plain line", () => {
  assert.equal(actionLabel("settings"), "Open settings");
  assert.equal(actionLabel("help"), "Setup");
  assert.equal(stateLabel("", true), "Ready");
  assert.equal(stateLabel("restricted", false), "Blocked by your organisation");
});

test("usesWhisper follows the provider and the ChatGPT switch", () => {
  assert.equal(usesWhisper("ollama", false), true);
  assert.equal(usesWhisper("chatgpt", false), false);
  assert.equal(usesWhisper("chatgpt", true), true);
  assert.equal(usesWhisper("gemini", false), false);
});

test("voice is off when the language cannot be transcribed by Whisper", () => {
  const base = { provider: "ollama", chatWhisper: false, localSpeech: true, modelHasAudio: false, modelListed: true };
  assert.equal(canSpeak({ ...base, languageWhisper: true }), true);
  assert.equal(canSpeak({ ...base, languageWhisper: false }), false);
  assert.equal(canSpeak({ ...base, provider: "api", languageWhisper: undefined }), true);
  assert.equal(canSpeak({ ...base, provider: "openrouter", modelHasAudio: false }), false);
});

test("a point becomes a 5.5% square centred on it", () => {
  const r = ringRect({ x: 500, y: 500 }, { w: 1000, h: 800 });
  assert.equal(r.w, 55);
  assert.equal(r.h, 55);
  assert.equal(r.x + r.w / 2, 500);
  assert.equal(r.y + r.h / 2, 400);
});

test("a known control keeps its size", () => {
  assert.deepEqual(ringRect({ x: 100, y: 200, w: 50, h: 20 }, { w: 1000, h: 500 }), { x: 100, y: 100, w: 50, h: 10 });
});

test("the label sits below the target when it fits", () => {
  const p = labelPlacement({ x: 100, y: 100, w: 80, h: 30 }, { w: 200, h: 40 }, { w: 1000, h: 800 });
  assert.equal(p.side, "below");
  assert.equal(p.y, 142);
});

test("the label never covers the target and never leaves the screen", () => {
  const screen = { w: 1000, h: 800 };
  const cases = [
    { x: 900, y: 780, w: 60, h: 30 },
    { x: 0, y: 0, w: 1000, h: 60 },
    { x: 450, y: 760, w: 100, h: 35 },
  ];
  for (const target of cases) {
    const label = { w: 240, h: 40 };
    const p = labelPlacement(target, label, screen);
    assert.ok(p.x >= 0 && p.x + label.w <= screen.w, "x on screen " + JSON.stringify(p));
    assert.ok(p.y >= 0 && p.y + label.h <= screen.h, "y on screen " + JSON.stringify(p));
    const overlaps =
      p.x < target.x + target.w && p.x + label.w > target.x && p.y < target.y + target.h && p.y + label.h > target.y;
    assert.equal(overlaps, false, "label covers target " + JSON.stringify(target) + " at " + JSON.stringify(p));
  }
});

test("bar state: go button, state line, answer panel and placeholder", () => {
  assert.equal(goAction({ text: "open calc", voice: false, wayland: false }), "run");
  assert.equal(goAction({ text: "", voice: true, wayland: false }), "end-voice");
  assert.equal(goAction({ text: "", voice: false, wayland: true }), "hidden");
  assert.equal(stateLine({ voice: true, sharing: true, busy: false }), "Sharing mic + screen");
  assert.equal(stateLine({ voice: false, busy: true, working: "Working" }), "Working");
  assert.equal(answerOpen({ approval: true, text: "x", listeningMessage: false, voice: false, identityShown: false }), false);
  assert.equal(answerOpen({ approval: false, text: "", listeningMessage: false, voice: false, identityShown: false }), false);
  assert.equal(answerOpen({ approval: false, text: "Listening", listeningMessage: true, voice: true, identityShown: true }), false);
  assert.equal(answerOpen({ approval: false, text: "Click Save", listeningMessage: false, voice: false, identityShown: true, stepText: "Click Save" }), false);
  assert.equal(answerOpen({ approval: false, text: "Done", listeningMessage: false, voice: false, identityShown: true, stepText: "Click Save" }), true);
  assert.equal(placeholderFor("", "What do you need?"), "What do you need?");
  assert.equal(placeholderFor("scroll", "What do you need?"), "scroll");
});
