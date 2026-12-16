// Reads the model's reply. The model is asked for strict JSON, but nothing
// about its output is trusted: anything odd becomes a safe default, and a
// target is only ever a box that fits inside the picture.

const MIN_SIDE = 4;
const MAX_SAY = 280;
const MAX_LABEL = 40;
const MAX_QUESTION = 200;

export function extractJson(text) {
  if (typeof text !== 'string') return null;
  const body = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(body);
  } catch {
    // Not bare JSON: try the outermost braces, in case there is stray prose.
  }
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(body.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  return null;
}

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

// Returns an integer box inside the picture, or null when it is unusable.
export function clampBox(box, width, height) {
  if (!box || typeof box !== 'object') return null;
  const values = [box.x, box.y, box.w, box.h];
  if (!values.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  const x0 = Math.max(0, Math.min(width, box.x));
  const y0 = Math.max(0, Math.min(height, box.y));
  const x1 = Math.max(0, Math.min(width, box.x + box.w));
  const y1 = Math.max(0, Math.min(height, box.y + box.h));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w < MIN_SIDE || h < MIN_SIDE) return null;
  return { x: Math.round(x0), y: Math.round(y0), w: Math.round(w), h: Math.round(h) };
}

// A box on a 0 to 1000 grid, turned into pixels of the picture.
export function fromGrid(box, width, height) {
  if (!box || typeof box !== 'object') return null;
  return { x: (box.x * width) / 1000, y: (box.y * height) / 1000, w: (box.w * width) / 1000, h: (box.h * height) / 1000 };
}

// Result: { ok: true, say, label, target, done, question } or { ok: false, reason }.
// A target is never returned unless it is a real box inside the picture.
export function validateReply(text, width, height, { grid = false } = {}) {
  const data = extractJson(text);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, reason: 'garbage' };
  }
  if (data.refusal === true) return { ok: false, reason: 'refusal' };

  const question = cleanText(data.question, MAX_QUESTION) || null;
  let say = cleanText(data.say, MAX_SAY);
  if (!say && question) say = question;
  if (!say) return { ok: false, reason: 'no-say' };

  const done = data.done === true;
  const target = done ? null : clampBox(grid ? fromGrid(data.target, width, height) : data.target, width, height);
  return {
    ok: true,
    say,
    label: cleanText(data.label, MAX_LABEL),
    target,
    done,
    question,
  };
}
