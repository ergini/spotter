// The one state of the browser version. The page and the floating window both
// read it, so they always show the same thing. Nothing here renders; components
// subscribe with useStore. Logic lives in lib/*.js, unchanged from the old version.
import { useSyncExternalStore } from 'react';
import { validateReply } from './lib/parse.js';
import { fitPicture } from './lib/geometry.js';
import { coversToRects, paintCovers } from './lib/cover.js';
import { toGray, ChangeWatcher } from './lib/changes.js';
import { PROVIDERS, buildRequest, pointsOnGrid, readReply } from './lib/providers.js';
import { systemPrompt, userText } from './lib/prompt.js';
import { loadSettings, saveSettings, forgetAll } from './lib/storage.js';
import { randomVerifier, challengeFor, openRouterAuthUrl, exchangeOpenRouterCode } from './lib/oauth.js';
import { DEMO_TASK, DEMO_STEPS } from './lib/demo.js';

export type Box = { x: number; y: number; w: number; h: number };
// Targets and covers are fractions (0 to 1) of the picture, so they keep their
// place at any size.
export type Answer = { say: string; where: string; target: Box | null; done: boolean; question: string | null };

export interface State {
  view: 'start' | 'work';
  mode: 'share' | 'example' | null;
  live: boolean; // a shared stream is attached
  task: string;
  moves: number;
  busy: boolean;
  status: string;
  answer: Answer | null;
  lastSay: string | null;
  awaiting: boolean; // the last reply asked a question
  demo: number; // index of the example step on screen
  wholeWindow: boolean;
  follow: boolean;
  muted: boolean;
  covering: boolean;
  covers: Box[];
  floating: boolean;
  settingsOpen: boolean;
  settingsPending: boolean;
  notice: string;
}

const MAX_MOVES = 12;
const FOLLOW_EVERY_MS = 400;
const MAX_TEXT = 'Twelve moves is the limit for one task. Ask a new question to start again.';

let state: State = {
  view: 'start', mode: null, live: false, task: '', moves: 0, busy: false, status: '', answer: null,
  lastSay: null, awaiting: false, demo: 0, wholeWindow: false, follow: false, muted: true,
  covering: false, covers: [], floating: false, settingsOpen: false, settingsPending: false, notice: '',
};
const listeners = new Set<() => void>();

export function getState(): State {
  return state;
}

export function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state), () => pick(state));
}

// The video the shared screen plays in. It lives in the page; the floating
// window draws from it too.
export const video = document.createElement('video');
video.muted = true;
video.playsInline = true;
video.setAttribute('aria-hidden', 'true');
Object.assign(video.style, { position: 'fixed', left: '-9999px', top: '0', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none' });
document.body.append(video);

// The floating window, when open. Set by share.tsx.
let floatWin: Window | null = null;
export function setFloatWin(win: Window | null) {
  floatWin = win;
}

export function canShare() {
  return !isMobile() && !!navigator.mediaDevices?.getDisplayMedia;
}

export function isMobile() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || !navigator.mediaDevices?.getDisplayMedia;
}

export function floatingSupported() {
  return 'documentPictureInPicture' in window;
}

// Where a box sits, in words: "top right", "bottom", "in the middle".
export function whereWords(t: Box): string {
  const cx = t.x + t.w / 2;
  const cy = t.y + t.h / 2;
  const v = cy < 1 / 3 ? 'top' : cy > 2 / 3 ? 'bottom' : '';
  const h = cx < 1 / 3 ? 'left' : cx > 2 / 3 ? 'right' : '';
  return v || h ? `${v} ${h}`.trim() : 'in the middle';
}

export function settings() {
  return loadSettings() || { provider: 'google', key: '', model: '', baseUrl: '', remember: false };
}

// Share, then capture -------------------------------------------------------------

export function attachStream(stream: MediaStream) {
  video.srcObject = stream;
  video.play().catch(() => {});
  stream.getVideoTracks()[0]?.addEventListener('ended', stopAll);
  set({ live: true, mode: 'share', view: 'work', status: '', answer: null, moves: 0, task: '', lastSay: null, awaiting: false });
}

// Claude before 4.7 shrinks anything over 1,568 patches, so it gets less.
function pictureLimits() {
  const s = settings();
  const model = s.model || PROVIDERS[s.provider as keyof typeof PROVIDERS].defaultModel;
  return /claude/.test(model) && !/claude-(opus|sonnet|haiku|fable)-(4[.-][78]|5)/.test(model) ? { maxEdge: 1568, maxPatches: 1500 } : {};
}

export function captureStill() {
  if (!video.videoWidth) throw new Error('no frame yet');
  const { width, height } = fitPicture(video.videoWidth, video.videoHeight, pictureLimits());
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(video, 0, 0, width, height);
  // Covered areas are painted before anything is encoded or shown.
  paintCovers(ctx, coversToRects(state.covers, width, height));
  return { canvas, width, height, dataUrl: canvas.toDataURL('image/jpeg', 0.85) };
}

// Ask ------------------------------------------------------------------------------

function explain(status: number, json: any) {
  const said = typeof json?.error?.message === 'string' ? json.error.message : '';
  if (status === 401 || status === 403 || /api key/i.test(said)) return "That key didn't work. Check it under Model.";
  if (status === 429) return 'The provider is busy, or the key is out of credit. Wait a minute and press Next.';
  if (status === 404) return "The provider doesn't know this model. Change it under Model.";
  return `The provider said no (${status}).${said ? ' ' + said.slice(0, 160) : ''}`;
}

class ProviderError extends Error {}

export async function ask(task: string, extra = '') {
  if (state.busy) return;
  if (state.moves >= MAX_MOVES) return set({ status: MAX_TEXT });
  if (!state.live) return set({ status: 'Share a window first.' });
  const s = settings();
  const id = (PROVIDERS as any)[s.provider] ? s.provider : 'anthropic';
  const p = (PROVIDERS as any)[id];
  if (p.needsKey && !s.key) {
    set({ settingsPending: true, settingsOpen: true });
    return;
  }
  let still;
  try {
    still = captureStill();
  } catch {
    return set({ status: 'The screen is not ready yet. Try again in a second.' });
  }
  set({ busy: true, status: 'Looking...' });
  const model = s.model || p.defaultModel;
  const grid = pointsOnGrid(id, model);
  const req = buildRequest(id, {
    key: s.key,
    model,
    baseUrl: s.baseUrl || p.baseUrl,
    system: systemPrompt(grid),
    text: userText({ task, width: still.width, height: still.height, move: state.moves + 1, previous: state.lastSay, extra, grid }),
    imageDataUrl: still.dataUrl,
  });
  let reply;
  try {
    const res = await fetch(req.url, {
      method: 'POST',
      headers: req.headers,
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(60000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new ProviderError(explain(res.status, json));
    reply = readReply(id, json);
  } catch (err: any) {
    set({
      busy: false,
      status: err?.name === 'TimeoutError' ? 'That took over a minute. Press Next to try again.'
        : err instanceof ProviderError ? err.message
          : "I couldn't reach the AI. Check your connection, or the address under Model.",
    });
    return;
  }
  if (reply.refused) return set({ busy: false, status: "The model won't help with this one on this screen. Try asking differently." });
  const result = validateReply(reply.text, still.width, still.height, { grid });
  if (!result.ok) return set({ busy: false, status: "I didn't get a clear answer. Press Next to try again, or ask differently." });
  const target = result.target
    ? { x: result.target.x / still.width, y: result.target.y / still.height, w: result.target.w / still.width, h: result.target.h / still.height }
    : null;
  const answer: Answer = {
    say: result.question && !target ? result.question : result.say,
    where: target ? whereWords(target) : '',
    target,
    done: result.done,
    question: result.question,
  };
  set({
    busy: false,
    status: '',
    moves: state.moves + 1,
    lastSay: result.say,
    awaiting: !!result.question,
    answer,
    task: state.task,
  });
  speak(answer.say);
}

export function startTask(text: string) {
  set({ task: text, moves: 0, lastSay: null, awaiting: false, answer: null });
  ask(text);
}

export function submitQuestion(text: string) {
  if (state.mode === 'example') return advanceDemo();
  const clean = text.trim();
  if (!clean) return;
  if (state.awaiting && state.task) {
    set({ awaiting: false });
    return ask(state.task, `The person answered your question: "${clean}"`);
  }
  startTask(clean);
}

export function next() {
  if (state.mode === 'example') return advanceDemo();
  if (!state.task) return set({ status: 'Type what you want to do first.' });
  ask(state.task, 'The person did the previous move and pressed Next. Show the next move.');
}

// Example ----------------------------------------------------------------------------

export function startExample() {
  stopCapture();
  set({
    view: 'work', mode: 'example', live: false, task: DEMO_TASK, demo: 0, status: '', moves: 0,
    answer: exampleAnswer(0),
  });
}

export function exampleAnswer(index: number): Answer {
  const step = DEMO_STEPS[index];
  return { say: step.say, where: '', target: null, done: !!step.done, question: null };
}

export function advanceDemo() {
  const step = DEMO_STEPS[state.demo];
  if (!step || step.done) return;
  const demo = state.demo + 1;
  set({ demo, answer: exampleAnswer(demo) });
}

// Follow along: local frame comparison, no network ------------------------------------

let follow: { timer: number; watcher: ChangeWatcher } | null = null;

export function toggleFollow(on = !state.follow) {
  if (!on) {
    if (follow) clearInterval(follow.timer);
    follow = null;
    return set({ follow: false });
  }
  if (follow) return;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 36;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const watcher = new ChangeWatcher({ changeAt: 3, settleFrames: 3 });
  const timer = window.setInterval(() => {
    if (state.busy || state.mode !== 'share' || state.moves >= MAX_MOVES || !state.task) return;
    ctx.drawImage(video, 0, 0, 64, 36);
    const frame = toGray(ctx.getImageData(0, 0, 64, 36).data, 64, 36);
    if (watcher.push(frame) === 'settled') {
      watcher.reset();
      ask(state.task, 'The screen changed and has settled after the last move. Show the next move.');
    }
  }, FOLLOW_EVERY_MS);
  follow = { timer, watcher };
  set({ follow: true });
}

// Black out -----------------------------------------------------------------------------

export function setCovering(on: boolean) {
  set({
    covering: on,
    wholeWindow: on ? true : state.wholeWindow,
    status: on ? 'Drag over anything that must not be sent. It is painted black before the picture leaves this page. Click a block to remove it.' : '',
  });
}

export function addCover(box: Box) {
  if (box.w > 0.01 && box.h > 0.01) set({ covers: [...state.covers, box] });
}

export function removeCover(index: number) {
  set({ covers: state.covers.filter((_, i) => i !== index) });
}

// Voice ---------------------------------------------------------------------------------

export function speak(text: string) {
  if (state.muted || !('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

export function setMuted(muted: boolean) {
  set({ muted });
  if (muted && 'speechSynthesis' in window) speechSynthesis.cancel();
  else speak(state.answer?.say ?? '');
}

// Stop ----------------------------------------------------------------------------------

function stopCapture() {
  toggleFollow(false);
  (video.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

export function stopAll() {
  stopCapture();
  floatWin?.close();
  floatWin = null;
  set({
    view: 'start', mode: null, live: false, task: '', moves: 0, busy: false, status: '', answer: null,
    lastSay: null, awaiting: false, demo: 0, covering: false, floating: false, wholeWindow: false,
  });
}

// Settings and OpenRouter ----------------------------------------------------------------

export function openSettings() {
  set({ settingsOpen: true });
}

export function closeSettings() {
  set({ settingsOpen: false, settingsPending: false });
}

export function saveSettingsAndMaybeAsk(s: { provider: string; key: string; model: string; baseUrl: string; remember: boolean }) {
  saveSettings(s);
  set({ settingsOpen: false });
  if (state.settingsPending) {
    set({ settingsPending: false });
    if (state.live && state.task) ask(state.task);
  }
}

export function forgetEverything() {
  forgetAll();
  set({ covers: [], settingsOpen: false, settingsPending: false, status: 'Forgotten: the key, the settings and the covered areas.' });
}

export async function startOpenRouter() {
  const verifier = randomVerifier();
  sessionStorage.setItem('spotter.pkce', verifier);
  const challenge = await challengeFor(verifier);
  location.href = openRouterAuthUrl({ challenge, callbackUrl: location.origin + location.pathname });
}

export async function finishOpenRouterIfAny() {
  const params = new URL(location.href).searchParams;
  const code = params.get('code');
  const verifier = sessionStorage.getItem('spotter.pkce');
  if (!code || !verifier) return;
  sessionStorage.removeItem('spotter.pkce');
  history.replaceState(null, '', location.pathname);
  try {
    const key = await exchangeOpenRouterCode({ code, verifier });
    saveSettings({ ...settings(), provider: 'openrouter', key, model: '' });
    set({ notice: 'OpenRouter is connected. Share a window to start.' });
  } catch {
    set({ notice: "OpenRouter didn't connect. Try again, or paste a key under Model." });
  }
}
