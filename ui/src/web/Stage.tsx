// The picture: the live shared screen (cropped around the ring, or whole), the
// black-out layer, and the example screen. Used by the page and the floating
// window alike; a canvas draws in the window it lives in.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { cropAround } from './lib/geometry.js';
import { video, useStore, addCover, removeCover, advanceDemo, type Box } from "./store";
import { FakeScreen } from './FakeScreen';

const FLARE = '#ff5a1f';

// Turns the ring's box (fractions of the picture) into canvas pixels and draws
// the frame. The ring glides from where it was to where the answer points.
function paint(canvas: HTMLCanvasElement, shown: { current: Box | null }, target: Box | null, whole: boolean, covers: Box[]) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== cw) canvas.width = cw;
  if (canvas.height !== ch) canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, cw, ch);
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;

  // Glide the ring toward its target.
  if (target) {
    const s = shown.current;
    shown.current = s
      ? { x: s.x + (target.x - s.x) * 0.22, y: s.y + (target.y - s.y) * 0.22, w: s.w + (target.w - s.w) * 0.22, h: s.h + (target.h - s.h) * 0.22 }
      : target;
  } else {
    shown.current = null;
  }
  const t = shown.current;

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  if (!whole && t) {
    const r = cropAround({ x: t.x * vw, y: t.y * vh, w: t.w * vw, h: t.h * vh }, vw, vh, {
      pad: 1.1,
      minSide: Math.round(vh * 0.3),
      aspect: cw / ch,
    });
    ({ sx, sy, sw, sh } = r);
  }
  // Fit the crop into the canvas without stretching it.
  const k = Math.min(cw / sw, ch / sh);
  const dw = sw * k;
  const dh = sh * k;
  const dx = (cw - dw) / 2;
  const dy = (ch - dh) / 2;
  ctx.drawImage(video, sx, sy, sw, sh, dx, dy, dw, dh);

  // Black-out areas, drawn over the live picture too.
  ctx.fillStyle = '#000';
  for (const c of covers) {
    const x0 = dx + (c.x * vw - sx) * k;
    const y0 = dy + (c.y * vh - sy) * k;
    ctx.fillRect(x0, y0, c.w * vw * k, c.h * vh * k);
  }

  if (t) {
    const rx = dx + (t.x * vw - sx) * k;
    const ry = dy + (t.y * vh - sy) * k;
    const rw = t.w * vw * k;
    const rh = t.h * vh * k;
    const pad = 6 * dpr;
    const radius = 12 * dpr;
    ctx.beginPath();
    ctx.roundRect(rx - pad, ry - pad, rw + pad * 2, rh + pad * 2, radius);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 7 * dpr;
    ctx.stroke();
    ctx.strokeStyle = FLARE;
    ctx.lineWidth = 3.5 * dpr;
    ctx.stroke();
  }
}

// Draws the live video into a canvas, every frame, in the window the canvas is in.
export function LiveCanvas({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shown = useRef<Box | null>(null);
  const target = useStore((s) => s.answer?.target ?? null);
  const whole = useStore((s) => s.wholeWindow || s.covering);
  const covers = useStore((s) => s.covers);
  const latest = useRef({ target, whole, covers });
  latest.current = { target, whole, covers };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const win = canvas.ownerDocument.defaultView ?? window;
    let frame = 0;
    let alive = true;
    const loop = () => {
      if (!alive) return;
      const { target: t, whole: w, covers: c } = latest.current;
      paint(canvas, shown, t, w, c);
      frame = win.requestAnimationFrame(loop);
    };
    frame = win.requestAnimationFrame(loop);
    return () => {
      alive = false;
      win.cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={ref} className={`block h-full w-full ${className}`} aria-label="The shared screen, with the spot to press" role="img" />;
}

// Black-out: drag over the picture to paint an area black. Areas are fractions.
export function CoverLayer() {
  const covers = useStore((s) => s.covers);
  const editing = useStore((s) => s.covering);
  const [draft, setDraft] = useState<Box | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  const local = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };

  return (
    <div
      className={`absolute inset-0 ${editing ? 'cursor-crosshair touch-none' : 'pointer-events-none'}`}
      onPointerDown={(e) => {
        if (!editing) return;
        start.current = local(e);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        const p = local(e);
        const s = start.current;
        setDraft({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
      }}
      onPointerUp={() => {
        if (draft) addCover(draft);
        start.current = null;
        setDraft(null);
      }}
    >
      {covers.map((c, i) => (
        <button
          key={i}
          type="button"
          tabIndex={editing ? 0 : -1}
          aria-label="Remove this black-out area"
          className={`absolute bg-black ${editing ? 'pointer-events-auto outline-2 outline-offset-1 outline-flare' : 'pointer-events-none'}`}
          style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }}
          onPointerDown={(e) => {
            if (!editing) return;
            e.stopPropagation();
            removeCover(i);
          }}
        />
      ))}
      {draft && (
        <div className="absolute bg-black/80" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%` }} />
      )}
    </div>
  );
}

// The picture panel: the example, or the live screen with the black-out layer.
export function Picture({ className = '', fixedRatio = '4 / 3' }: { className?: string; fixedRatio?: string }) {
  const mode = useStore((s) => s.mode);
  const live = useStore((s) => s.live);
  const whole = useStore((s) => s.wholeWindow || s.covering);
  const demo = useStore((s) => s.demo);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

  // Aspect ratio of the box: the video's own when the whole window is shown,
  // so a black-out lands exactly on the picture.
  useLayoutEffect(() => {
    if (!live) return;
    const read = () => video.videoWidth && setDims({ w: video.videoWidth, h: video.videoHeight });
    read();
    video.addEventListener('loadedmetadata', read);
    video.addEventListener('resize', read);
    return () => {
      video.removeEventListener('loadedmetadata', read);
      video.removeEventListener('resize', read);
    };
  }, [live]);

  if (mode === 'example') {
    return (
      <div className={`relative ${className}`}>
        <FakeScreen step={demo} onPress={() => advanceDemo()} />
      </div>
    );
  }
  const ratio = live && whole && dims ? `${dims.w} / ${dims.h}` : fixedRatio;
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-border bg-card ${className}`} style={{ aspectRatio: live ? ratio : fixedRatio }}>
      {live ? (
        <>
          <LiveCanvas />
          <CoverLayer />
        </>
      ) : (
        <div className="grid h-full place-items-center p-8 text-center text-muted-foreground">Share a window and the screen shows up here.</div>
      )}
    </div>
  );
}
