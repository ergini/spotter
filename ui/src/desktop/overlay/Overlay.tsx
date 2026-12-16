import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useChannel } from "../hooks";
import { labelPlacement, ringRect } from "../logic/ring.js";

// Marks from the engine. Coordinates are thousandths of the screen.
type Rect = { x: number; y: number; w?: number; h?: number };
type Point = { x: number; y: number };
interface Ring extends Rect { id: number; text?: string; step?: unknown }
interface Mark extends Rect { id: number; action: "box" | "line" | "label"; text?: string }

export function Overlay() {
  const [screen, setScreen] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [numbers, setNumbers] = useState<Point[]>([]);
  const [ring, setRing] = useState<Ring | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const counter = useRef(0);

  useEffect(() => {
    const resize = () => setScreen({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useChannel("mark", (s: any) => {
    const id = ++counter.current;
    if (s.action === "numbers") {
      setNumbers((s.points as Point[]) ?? []);
      return;
    }
    if (s.action === "ring") {
      // One ring at a time: the next step replaces the last one.
      setRing({ id, x: s.x, y: s.y, w: s.w, h: s.h, text: s.text, step: s.step });
      return;
    }
    if (s.action === "box" || s.action === "line" || s.action === "label") {
      setMarks((m) => [...m, { id, action: s.action, x: s.x, y: s.y, w: s.w, h: s.h, text: s.text }]);
    }
  });
  useChannel("clear", () => {
    setNumbers([]);
    setRing(null);
    setMarks([]);
  });

  const px = (v: number, size: number) => (v * size) / 1000;
  return (
    <div className="fixed inset-0 overflow-hidden" aria-hidden="true">
      {numbers.map((p, i) => (
        <div
          key={i}
          className="absolute grid h-7 min-w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[9px] border-2 border-mist-100 bg-pine-900 px-1.5 font-sans text-[15px] font-semibold tabular-nums text-mist-100 shadow-[0_1px_3px_rgb(7_20_17/0.45)]"
          style={{ left: px(p.x, screen.w), top: px(p.y, screen.h) }}
        >
          {i + 1}
        </div>
      ))}
      {marks.map((m) => {
        const rect = ringRect({ x: m.x, y: m.y, w: m.w, h: m.h }, screen);
        const box = m.w && m.h ? rect : { x: px(m.x, screen.w), y: px(m.y, screen.h), w: 0, h: 0 };
        if (m.action === "line") {
          const x2 = box.x + box.w;
          const y2 = box.y + box.h;
          return (
            <svg key={m.id} className="absolute inset-0 size-full overflow-visible">
              <line x1={box.x} y1={box.y} x2={x2} y2={y2} stroke="var(--color-pine-900)" strokeWidth={3.5} strokeLinecap="round" />
              <line x1={box.x} y1={box.y} x2={x2} y2={y2} stroke="var(--color-mist-100)" strokeWidth={1} strokeLinecap="round" opacity={0.9} />
            </svg>
          );
        }
        if (m.action === "box") {
          return (
            <div key={m.id}>
              <div className="absolute rounded-xl border-2 border-pine-900 bg-pine-900/10 shadow-[0_0_0_1.5px_rgb(224_238_230/0.85)]" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />
              {m.text ? <Callout text={m.text} target={box} screen={screen} /> : null}
            </div>
          );
        }
        return <Callout key={m.id} text={m.text ?? ""} target={{ x: box.x, y: box.y, w: 0, h: 0 }} screen={screen} dot />;
      })}
      {ring ? (
        <RingBox key={ring.id} ring={ring} screen={screen} />
      ) : null}
    </div>
  );
}

// The ring settles into its target in about 250 ms and then stays still.
// Reduced motion keeps the same ring with no movement.
function RingBox({ ring, screen }: { ring: Ring; screen: { w: number; h: number } }) {
  const rect = ringRect(ring, screen);
  return (
    <>
      <div
        className="spot-ring absolute motion-safe:animate-[spot-arrive_250ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
        style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
      />
      {ring.text ? <Callout text={ring.text} target={rect} screen={screen} /> : null}
    </>
  );
}

// A label that never covers its target and never leaves the screen. It is
// measured once it has rendered, then placed beside the target.
function Callout({
  text,
  target,
  screen,
  dot = false,
}: {
  text: string;
  target: { x: number; y: number; w: number; h: number };
  screen: { w: number; h: number };
  dot?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const size = { w: el.offsetWidth, h: el.offsetHeight };
    const place = labelPlacement(target, size, screen);
    setAt({ x: place.x, y: place.y });
  }, [text, target.x, target.y, target.w, target.h, screen.w, screen.h]);
  return (
    <>
      {dot ? <div className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-mist-100 bg-pine-900" style={{ left: target.x, top: target.y }} /> : null}
      <div
        ref={ref}
        dir="auto"
        className="absolute max-w-[36vw] break-words rounded-xl border border-mist-100/25 bg-pine-900 px-3 py-2 font-sans text-[15px] leading-snug font-medium text-mist-100 shadow-[0_6px_18px_rgb(7_20_17/0.35)]"
        style={{ left: at?.x ?? -9999, top: at?.y ?? -9999, visibility: at ? "visible" : "hidden" }}
      >
        {text}
      </div>
    </>
  );
}
