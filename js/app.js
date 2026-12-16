// The page: share, ask, ring, zoom, next, follow along, cover, pop out, try it.
import { validateReply } from './parse.js';
import { cropAround, fitPicture, toPercent, fractionRect } from './geometry.js';
import { coversToRects, paintCovers } from './cover.js';
import { toGray, ChangeWatcher } from './changes.js';
import { PROVIDERS, buildRequest, pointsOnGrid, readReply } from './providers.js';
import { systemPrompt, userText } from './prompt.js';
import { loadSettings, saveSettings, forgetAll } from './storage.js';
import { randomVerifier, challengeFor, openRouterAuthUrl, exchangeOpenRouterCode } from './oauth.js';
import { DEMO_TASK, DEMO_STEPS, renderFakeScreen, showFakeView } from './demo.js';

const MAX_MOVES = 12;
const FOLLOW_EVERY_MS = 400;
const RING = '#ff4a1c';
const $ = (id) => document.getElementById(id);

const ui = {
  start: $('start'), work: $('work'), still: $('still'), shot: $('shot'), ring: $('ring'),
  covers: $('covers'), video: $('video'), say: $('say'), zoom: $('zoom'),
  counter: $('counter'), done: $('done'), next: $('btn-next'), follow: $('btn-follow'),
  ask: $('ask'), askText: $('ask-text'), mic: $('btn-mic'), speechNote: $('speech-note'),
  mute: $('btn-mute'), pip: $('btn-pip'), cover: $('btn-cover'), stop: $('btn-stop'),
  status: $('status'), share: $('btn-share'), tryit: $('btn-try'), mobile: $('mobile-note'),
  settingsOpen: $('btn-settings-open'), dialog: $('settings'), more: $('more'), leave: $('btn-leave'),
  code: $('link-code'),
};

const state = {
  mode: null, // 'share' | 'demo' | null
  stream: null,
  task: '',
  moves: 0,
  busy: false,
  still: null,
  lastSay: null,
  awaitingAnswer: false,
  follow: null, // { timer, watcher }
  fakeEl: null,
  covering: false,
  muted: true,
  pending: false, // a question that is waiting for a key
  pipWin: null,
  demoIndex: 0,
};
let covers = []; // cover areas as fractions of the screen, kept for this page

function show(view) {
  const demo = state.mode === 'demo';
  ui.start.hidden = view !== 'start';
  ui.work.hidden = view !== 'work';
  ui.stop.hidden = view !== 'work' || demo;
  ui.code.hidden = view === 'work' && !demo;
  ui.ask.hidden = demo;
  ui.more.hidden = demo;
  ui.leave.hidden = !demo;
  ui.pip.hidden = demo || !('documentPictureInPicture' in window);
  ui.next.disabled = !demo;
}

function startNote(text) {
  $('start-note').textContent = text;
}

function setStatus(text) {
  ui.status.textContent = text;
}

function isMobile() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || !navigator.mediaDevices?.getDisplayMedia;
}

function settings() {
  return loadSettings() || { provider: 'google', key: '', model: '', baseUrl: '', remember: false };
}

// Share, then capture ---------------------------------------------------------

async function share() {
  if (isMobile()) return playExample();
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: 'always' }, audio: false });
  } catch {
    return; // the person closed the picker; nothing was shared
  }
  state.stream = stream;
  state.mode = 'share';
  ui.video.srcObject = stream;
  await ui.video.play();
  stream.getVideoTracks()[0].addEventListener('ended', stopAll);
  leaveExample();
  ui.covers.hidden = false;
  show('work');
  setStatus('');
  ui.askText.focus();
}

// Claude before 4.7 shrinks anything over 1,568 patches, so it gets less.
function pictureLimits() {
  const s = settings();
  const model = s.model || PROVIDERS[s.provider].defaultModel;
  return /claude/.test(model) && !/claude-(opus|sonnet|haiku|fable)-(4[.-][78]|5)/.test(model) ? { maxEdge: 1568, maxPatches: 1500 } : {};
}

function captureStill() {
  const v = ui.video;
  if (!v.videoWidth) throw new Error('no frame yet');
  const { width, height } = fitPicture(v.videoWidth, v.videoHeight, pictureLimits());
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(v, 0, 0, width, height);
  // Cover areas are painted before anything is encoded or shown.
  paintCovers(ctx, coversToRects(covers, width, height));
  return { canvas, width, height, dataUrl: canvas.toDataURL('image/jpeg', 0.85) };
}

// Ask --------------------------------------------------------------------------

function explain(status, json) {
  const said = typeof json?.error?.message === 'string' ? json.error.message : '';
  if (status === 401 || status === 403 || /api key/i.test(said)) return "That key didn't work. Check it under Model.";
  if (status === 429) return 'The provider is busy, or the key is out of credit. Wait a minute and press Next.';
  if (status === 404) return "The provider doesn't know this model. Change it under Model.";
  return `The provider said no (${status}).${said ? ' ' + said.slice(0, 160) : ''}`;
}

class ProviderError extends Error {}

async function ask(task, extra = '') {
  if (state.busy) return;
  if (state.moves >= MAX_MOVES) {
    setStatus('Twelve moves is the limit for one task. Ask a new question to start again.');
    return;
  }
  const s = settings();
  const p = PROVIDERS[s.provider] || PROVIDERS.anthropic;
  if (p.needsKey && !s.key) {
    state.pending = true;
    openSettings();
    return;
  }
  let still;
  try {
    still = captureStill();
  } catch {
    setStatus('The screen is not ready yet. Try again in a second.');
    return;
  }
  state.busy = true;
  setStatus('Looking...');
  const model = s.model || p.defaultModel;
  const grid = pointsOnGrid(s.provider, model);
  const req = buildRequest(s.provider, {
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
    reply = readReply(s.provider, json);
  } catch (err) {
    state.busy = false;
    ui.next.disabled = !state.task;
    setStatus(err.name === 'TimeoutError' ? 'That took over a minute. Press Next to try again.' : err instanceof ProviderError ? err.message : "I couldn't reach the AI. Check your connection, or the address under Model.");
    return;
  }
  state.busy = false;
  ui.next.disabled = false;
  if (reply.refused) {
    setStatus("The model won't help with this one on this screen. Try asking differently.");
    return;
  }
  const result = validateReply(reply.text, still.width, still.height, { grid });
  if (!result.ok) {
    setStatus("I didn't get a clear answer. Press Next to try again, or ask differently.");
    return;
  }
  state.moves += 1;
  state.still = still;
  state.lastSay = result.say;
  state.awaitingAnswer = !!result.question;
  showResult(result, still);
}

function showResult(result, still) {
  ui.still.src = still.dataUrl;
  ui.still.hidden = false;
  ui.say.textContent = result.question && !result.target ? result.question : result.say;
  placeRing(result.target ? toPercent(result.target, still.width, still.height) : null);
  drawZoom(still, result.target);
  ui.done.hidden = !result.done;
  ui.counter.textContent = `"${state.task}"`;
  if (!result.target && !result.done && !result.question) ui.counter.textContent += ', no clear spot this time';
  ui.next.disabled = result.done;
  setStatus('');
  speak(ui.say.textContent);
  renderPip();
}

function placeRing(pct) {
  if (!pct) {
    ui.ring.hidden = true;
    return;
  }
  Object.assign(ui.ring.style, {
    left: pct.left + '%', top: pct.top + '%', width: pct.width + '%', height: pct.height + '%',
  });
  // A ring that is already showing travels to the next spot; a new one lands.
  const wasHidden = ui.ring.hidden;
  ui.ring.hidden = false;
  if (wasHidden) {
    ui.ring.classList.remove('land');
    void ui.ring.offsetWidth; // restart the landing animation
    ui.ring.classList.add('land');
  }
}

function drawZoom(still, target) {
  if (!target) {
    ui.zoom.hidden = true;
    return;
  }
  const r = cropAround(target, still.width, still.height, { pad: 0.8, minSide: 300, aspect: 1.6 });
  const c = ui.zoom;
  c.width = 720;
  c.height = Math.round((720 * r.sh) / r.sw);
  const ctx = c.getContext('2d');
  ctx.drawImage(still.canvas, r.sx, r.sy, r.sw, r.sh, 0, 0, c.width, c.height);
  const k = c.width / r.sw;
  const gap = 8;
  ctx.beginPath();
  ctx.roundRect((target.x - r.sx) * k - gap, (target.y - r.sy) * k - gap, target.w * k + gap * 2, target.h * k + gap * 2, 16);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = RING;
  ctx.lineWidth = 6;
  ctx.stroke();
  c.hidden = false;
}

function next() {
  if (state.mode === 'demo') return runDemoStep();
  if (!state.task) {
    setStatus('Type what you want to do first.');
    ui.askText.focus();
    return;
  }
  ask(state.task, 'The person did the previous move and pressed Next. Show the next move.');
}

ui.ask.addEventListener('submit', (e) => {
  e.preventDefault();
  if (state.mode === 'demo') return runDemoStep();
  const text = ui.askText.value.trim();
  if (!text) return;
  ui.askText.value = '';
  if (state.awaitingAnswer && state.task) {
    state.awaitingAnswer = false;
    return ask(state.task, `The person answered your question: "${text}"`);
  }
  state.task = text;
  state.moves = 0;
  state.lastSay = null;
  ask(text);
});

// Follow along: local frame comparison, no network ---------------------------

function toggleFollow() {
  if (state.follow) return stopFollow();
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 36;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const watcher = new ChangeWatcher({ changeAt: 3, settleFrames: 3 });
  const timer = setInterval(() => {
    if (state.busy || state.mode !== 'share' || state.moves >= MAX_MOVES || !state.task) return;
    ctx.drawImage(ui.video, 0, 0, 64, 36);
    const frame = toGray(ctx.getImageData(0, 0, 64, 36).data, 64, 36);
    if (watcher.push(frame) === 'settled') {
      watcher.reset();
      ask(state.task, 'The screen changed and has settled after the last move. Show the next move.');
    }
  }, FOLLOW_EVERY_MS);
  state.follow = { timer, watcher };
  ui.follow.checked = true;
}

function stopFollow() {
  if (state.follow) clearInterval(state.follow.timer);
  state.follow = null;
  ui.follow.checked = false;
}

// Cover areas --------------------------------------------------------------------

function toggleCover() {
  state.covering = !state.covering;
  ui.covers.classList.toggle('editing', state.covering);
  ui.cover.textContent = state.covering ? 'Done covering' : 'Cover something private';
  setStatus(state.covering ? 'Drag over anything that must not be sent. It is painted black before the picture leaves this page. Click a block to remove it.' : '');
  renderCovers();
}

function renderCovers() {
  ui.covers.replaceChildren();
  for (const [i, c] of covers.entries()) {
    const box = document.createElement('div');
    box.className = 'cover';
    Object.assign(box.style, { left: c.x * 100 + '%', top: c.y * 100 + '%', width: c.w * 100 + '%', height: c.h * 100 + '%' });
    if (state.covering) {
      box.title = 'Click to remove';
      box.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        covers.splice(i, 1);
        renderCovers();
      });
    }
    ui.covers.append(box);
  }
}

let drag = null;
ui.shot.addEventListener('pointerdown', (e) => {
  if (!state.covering) return;
  const r = ui.covers.getBoundingClientRect();
  drag = { x0: e.clientX - r.left, y0: e.clientY - r.top, r };
  ui.shot.setPointerCapture(e.pointerId);
});
ui.shot.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const x1 = e.clientX - drag.r.left;
  const y1 = e.clientY - drag.r.top;
  const f = fractionRect(drag.x0, drag.y0, x1, y1, drag.r.width, drag.r.height);
  renderCovers();
  const preview = document.createElement('div');
  preview.className = 'cover';
  Object.assign(preview.style, { left: f.x * 100 + '%', top: f.y * 100 + '%', width: f.w * 100 + '%', height: f.h * 100 + '%' });
  ui.covers.append(preview);
});
ui.shot.addEventListener('pointerup', (e) => {
  if (!drag) return;
  const x1 = e.clientX - drag.r.left;
  const y1 = e.clientY - drag.r.top;
  const f = fractionRect(drag.x0, drag.y0, x1, y1, drag.r.width, drag.r.height);
  drag = null;
  if (f.w > 0.01 && f.h > 0.01) covers.push(f);
  renderCovers();
});

// Voice ----------------------------------------------------------------------

const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
if (Rec) {
  ui.speechNote.hidden = false;
  ui.mic.addEventListener('click', () => {
    if (rec) return rec.stop();
    rec = new Rec();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = false;
    rec.onresult = (ev) => {
      ui.askText.value = ev.results[0][0].transcript;
    };
    rec.onend = () => {
      rec = null;
      ui.mic.textContent = 'Speak';
    };
    rec.start();
    ui.mic.textContent = 'Listening';
  });
} else {
  ui.mic.hidden = true;
}

function speak(text) {
  if (state.muted || !('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

ui.mute.addEventListener('change', () => {
  state.muted = !ui.mute.checked;
  if (state.muted && 'speechSynthesis' in window) speechSynthesis.cancel();
  else speak(ui.say.textContent);
});

// Pop out (Document Picture-in-Picture) -------------------------------------------

async function popOut() {
  if (!('documentPictureInPicture' in window)) {
    ui.pip.hidden = true;
    return;
  }
  if (state.pipWin) return state.pipWin.close();
  const win = await documentPictureInPicture.requestWindow({ width: 360, height: 380 });
  const css = document.querySelector('link[rel="stylesheet"]').cloneNode();
  win.document.head.append(css);
  win.document.documentElement.classList.add('pip');
  win.addEventListener('pagehide', () => { state.pipWin = null; });
  state.pipWin = win;
  renderPip();
}

function renderPip() {
  const win = state.pipWin;
  if (!win) return;
  const d = win.document;
  d.body.replaceChildren();
  const say = d.createElement('p');
  say.className = 'say';
  say.textContent = ui.say.textContent || 'Say what you want to do on the Spotter page. The answer shows up here.';
  d.body.append(say);
  if (!ui.zoom.hidden) {
    const img = d.createElement('img');
    img.src = ui.zoom.toDataURL('image/png');
    img.alt = 'Where to click, up close';
    d.body.append(img);
  }
  const btn = d.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Next';
  btn.addEventListener('click', next);
  d.body.append(btn);
}

// Try it: a made-up screen, a scripted run, nothing sent ----------------------------

function playExample() {
  leaveExample();
  state.mode = 'demo';
  state.demoIndex = 0;
  state.task = DEMO_TASK;
  ui.still.hidden = true;
  ui.zoom.hidden = true;
  ui.ring.hidden = true;
  ui.covers.hidden = true;
  state.fakeEl = renderFakeScreen();
  state.fakeEl.addEventListener('click', (e) => {
    const target = DEMO_STEPS[state.demoIndex - 1]?.targetId;
    if (target && e.target.closest('#' + target)) runDemoStep();
  });
  ui.shot.prepend(state.fakeEl);
  ui.shot.classList.add('demo');
  ui.counter.textContent = `You asked: "${DEMO_TASK}"`;
  setStatus('');
  show('work');
  runDemoStep();
}

function leaveExample() {
  state.fakeEl?.remove();
  state.fakeEl = null;
  ui.shot.classList.remove('demo');
}

function runDemoStep() {
  const step = DEMO_STEPS[state.demoIndex];
  if (!step) return;
  state.demoIndex += 1;
  showFakeView(state.fakeEl, step.view);
  ui.say.textContent = step.say;
  ui.done.hidden = !step.done;
  ui.next.hidden = !!step.done;
  ui.leave.textContent = step.done && !isMobile() ? 'Try it on your own screen' : 'Leave the example';
  ui.leave.className = step.done && !isMobile() ? '' : 'text';
  if (step.targetId) {
    const el = ui.shot.querySelector('#' + step.targetId);
    const base = ui.shot.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    placeRing({
      left: ((box.left - base.left) / base.width) * 100,
      top: ((box.top - base.top) / base.height) * 100,
      width: (box.width / base.width) * 100,
      height: (box.height / base.height) * 100,
    });
  } else {
    placeRing(null);
  }
  renderPip();
}

// Stop, forget, settings -------------------------------------------------------------

function stopAll() {
  stopFollow();
  state.stream?.getTracks().forEach((t) => t.stop());
  state.stream = null;
  ui.video.srcObject = null;
  state.mode = null;
  state.still = null;
  state.moves = 0;
  state.task = '';
  state.lastSay = null;
  state.awaitingAnswer = false;
  ui.still.hidden = true;
  ui.ring.hidden = true;
  ui.zoom.hidden = true;
  ui.done.hidden = true;
  ui.say.textContent = '';
  ui.counter.textContent = '';
  ui.next.hidden = false;
  leaveExample();
  state.pipWin?.close();
  show('start');
  setStatus('');
}

function openSettings() {
  const s = settings();
  const select = $('set-provider');
  if (!select.options.length) {
    for (const [id, p] of Object.entries(PROVIDERS)) select.add(new Option(p.label, id));
  }
  select.value = s.provider;
  $('set-key').value = s.key || '';
  $('set-model').value = s.model || '';
  $('set-model').placeholder = PROVIDERS[s.provider].defaultModel;
  $('set-base').value = s.baseUrl || '';
  $('set-remember').checked = !!s.remember;
  syncSettingsRows();
  ui.dialog.showModal();
}

function syncSettingsRows() {
  const id = $('set-provider').value;
  const p = PROVIDERS[id];
  $('set-note').textContent = p.note;
  $('set-key-row').hidden = !p.needsKey;
  $('set-key').placeholder = p.keyHint;
  $('set-key-link').hidden = !p.needsKey;
  if (p.keyUrl) $('set-key-link').href = p.keyUrl;
  $('set-key-link').textContent = p.keyLink || '';
  $('set-base-row').hidden = p.needsKey;
  $('set-base').placeholder = p.baseUrl || '';
  $('set-model').placeholder = p.defaultModel;
  $('set-openrouter').hidden = id !== 'openrouter';
}

$('set-provider').addEventListener('change', () => {
  // A key and a model belong to one provider, so they don't move to the next.
  $('set-key').value = '';
  $('set-model').value = '';
  syncSettingsRows();
});

$('set-save').addEventListener('click', () => {
  const provider = $('set-provider').value;
  const remember = $('set-remember').checked;
  saveSettings({
    provider,
    key: $('set-key').value.trim(),
    model: $('set-model').value.trim(),
    baseUrl: $('set-base').value.trim(),
    remember,
  });
  ui.dialog.close();
  if (state.pending) {
    state.pending = false;
    ask(state.task);
  }
});

$('set-close').addEventListener('click', () => ui.dialog.close());
ui.dialog.addEventListener('cancel', () => { state.pending = false; });

$('set-forget').addEventListener('click', () => {
  forgetAll();
  covers = [];
  renderCovers();
  $('set-key').value = '';
  $('set-model').value = '';
  $('set-base').value = '';
  $('set-remember').checked = false;
  ui.dialog.close();
  setStatus('Forgotten: the key, the settings and the covered areas.');
});

$('set-openrouter').addEventListener('click', async () => {
  const verifier = randomVerifier();
  sessionStorage.setItem('spotter.pkce', verifier);
  const challenge = await challengeFor(verifier);
  location.href = openRouterAuthUrl({ challenge, callbackUrl: location.origin + location.pathname });
});

async function finishOpenRouterIfAny() {
  const params = new URL(location.href).searchParams;
  const code = params.get('code');
  const verifier = sessionStorage.getItem('spotter.pkce');
  if (!code || !verifier) return;
  sessionStorage.removeItem('spotter.pkce');
  history.replaceState(null, '', location.pathname);
  try {
    const key = await exchangeOpenRouterCode({ code, verifier });
    const cur = settings();
    saveSettings({ ...cur, provider: 'openrouter', key, model: '' });
    startNote('OpenRouter is connected. Share a window to start.');
  } catch {
    startNote("OpenRouter didn't connect. Try again, or paste a key under Model.");
  }
}

// Wiring -------------------------------------------------------------------------------

ui.share.addEventListener('click', share);
ui.tryit.addEventListener('click', playExample);
if (location.hash === '#example') playExample();
ui.next.addEventListener('click', next);
ui.follow.addEventListener('change', toggleFollow);
ui.pip.addEventListener('click', popOut);
ui.cover.addEventListener('click', toggleCover);
ui.stop.addEventListener('click', stopAll);
ui.leave.addEventListener('click', stopAll);
ui.settingsOpen.addEventListener('click', () => openSettings());

if (isMobile()) {
  ui.mobile.hidden = false;
  $('start-note').hidden = true;
  ui.share.hidden = true;
  ui.tryit.classList.remove('ghost');
}
finishOpenRouterIfAny();
