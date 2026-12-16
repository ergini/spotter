// Builds the guide: one self-contained HTML file with a numbered picture per
// step and the target ringed over it. Pure: no Electron, no file access.
// Everything from a run goes through escape(), and no script is emitted.

const labelsEnglish = {
  steps: "Steps",
  typed: "Type your text here",
  noPicture: "No picture for this step.",
  noSteps: "No steps in this guide yet.",
  footer: "Made with Spotter, by Ergini",
  app: "App",
};
const pictures = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function escape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// A target in thousandths of the picture, or null when it is not usable.
function ringBox(target) {
  if (!target || typeof target !== "object") return null;
  const { x, y, w, h } = target;
  const values = [x, y, w, h];
  if (!values.every((n) => Number.isFinite(n))) return null;
  if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1000 || y + h > 1000)
    return null;
  return { x, y, w, h };
}

function picture(step, index, labels) {
  const source = step.picture;
  if (typeof source !== "string" || !pictures.test(source))
    return `<p class="none">${escape(labels.noPicture)}</p>`;
  const box = ringBox(step.target);
  const ring = box
    ? `<svg class="ring" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="10" ry="10"/></svg>`
    : "";
  return `<figure class="shot"><div class="frame"><img alt="Step ${index + 1}" src="${escape(source)}">${ring}</div></figure>`;
}

// The typed text never appears unless includeTyped is on. The instruction is
// scrubbed of it too, so the text can't leak through the wording.
function instruction(step, includeTyped) {
  let text = String(step.instruction ?? "");
  const typed = String(step.typed ?? "");
  if (!includeTyped && typed) text = text.split(typed).join("...");
  return text;
}

function stepHtml(step, index, options) {
  const { includeTyped, labels } = options;
  const typed = String(step.typed ?? "");
  const typedLine = typed
    ? `<p class="typed">${escape(includeTyped ? typed : labels.typed)}</p>`
    : "";
  const app = step.app
    ? `<p class="app"><span>${escape(labels.app)}</span> ${escape(step.app)}</p>`
    : "";
  return `<li class="step">
  <div class="text"><span class="num">${index + 1}</span><div>
    <p class="say">${escape(instruction(step, includeTyped))}</p>
    ${typedLine}${app}
  </div></div>
  ${picture(step, index, labels)}
</li>`;
}

function guideHtml({
  title = "Spotter guide",
  date = "",
  steps = [],
  includeTyped = false,
  labels = {},
} = {}) {
  const t = { ...labelsEnglish, ...labels };
  const list = Array.isArray(steps) ? steps : [];
  const body = list.length
    ? `<ol class="steps">${list.map((step, index) => stepHtml(step ?? {}, index, { includeTyped, labels: t })).join("\n")}</ol>`
    : `<p class="none">${escape(t.noSteps)}</p>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>
:root {
  color-scheme: light dark;
  --paper: #f1f8f4;
  --ink: #0f2822;
  --muted: #47655b;
  --card: #e0eee6;
  --line: rgb(15 40 34 / 0.13);
  --pine: #12302a;
  --flare: #ff5a1f;
}
@media (prefers-color-scheme: dark) {
  :root {
    --paper: #12302a;
    --ink: #e7f3ed;
    --muted: #a3c2b5;
    --card: #1a4339;
    --line: rgb(224 238 230 / 0.14);
    --pine: #e0eee6;
  }
}
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--paper); color: var(--ink); }
body {
  font-family: "Mona Sans", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  line-height: 1.5;
  padding: 40px 32px 48px;
  max-width: 760px;
  margin: 0 auto;
}
header { border-bottom: 1px solid var(--line); padding-bottom: 18px; margin-bottom: 28px; }
h1 { font-size: 26px; font-weight: 640; margin: 0 0 6px; letter-spacing: -0.01em; }
.date { color: var(--muted); font-size: 14px; margin: 0; }
.steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 28px; }
.step { break-inside: avoid; page-break-inside: avoid; background: var(--card); border-radius: 16px; padding: 18px; }
.text { display: flex; gap: 14px; align-items: flex-start; }
.num {
  flex: none; display: inline-grid; place-items: center; width: 28px; height: 28px;
  border-radius: 999px; background: var(--pine); color: var(--paper); font-size: 14px; font-weight: 640;
}
.say { margin: 2px 0 0; font-size: 17px; font-weight: 520; }
.typed { margin: 6px 0 0; color: var(--muted); font-size: 14px; font-style: normal; }
.app { margin: 6px 0 0; color: var(--muted); font-size: 13px; }
.app span { opacity: 0.8; }
.shot { margin: 14px 0 0; }
.frame { position: relative; border-radius: 10px; overflow: hidden; border: 1px solid var(--line); background: var(--paper); }
.frame img { display: block; width: 100%; height: auto; }
.ring { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.ring rect { fill: none; stroke: var(--flare); stroke-width: 5; vector-effect: non-scaling-stroke; }
.none { color: var(--muted); font-size: 14px; margin: 10px 0 0; }
footer { margin-top: 40px; color: var(--muted); font-size: 13px; border-top: 1px solid var(--line); padding-top: 14px; }
footer a { color: inherit; text-decoration: underline; text-underline-offset: 3px; }
@page { size: A4; margin: 16mm; }
@media print {
  body { padding: 0; max-width: none; }
  .step { background: transparent; border: 1px solid var(--line); }
}
</style>
</head>
<body>
<header>
  <h1>${escape(title)}</h1>
  <p class="date">${escape(date)}</p>
</header>
<main>
${body}
</main>
<footer><a href="https://ergini.com/spotter">${escape(t.footer)}</a></footer>
</body>
</html>
`;
}

module.exports = { guideHtml, escape, ringBox, labelsEnglish };
