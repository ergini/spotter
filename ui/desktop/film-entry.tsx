// DEV ONLY. The short demo film: the real bar and the real ring over an example
// app, driven by a script with fixed answers. Open film.html to watch it, or
// step through it with window.film(milliseconds) and take a picture of each frame.
import "../src/desktop/mock";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "../src/desktop/desktop.css";
import { emit } from "../src/desktop/mock";
import { Bar } from "../src/desktop/bar/Bar";
import { Overlay } from "../src/desktop/overlay/Overlay";
import { Mark } from "../src/desktop/icons";

const SIZE = 1080;
const LENGTH = 14600;
const END = 12000;
const BAR_SCALE = 1.5;

const INVOICES = [
  ["Berg Möbel", "Paid", "1,240.00"],
  ["Lindqvist AB", "Due Friday", "860.00"],
  ["Keller GmbH", "9 days late", "2,115.00"],
  ["Atelier Roux", "Due Monday", "430.00"],
];

type Scene = { view: "list" | "customer"; sent: boolean };
let setScene: (next: Scene) => void = () => {};

function App() {
  const [scene, set] = useState<Scene>({ view: "list", sent: false });
  useEffect(() => {
    setScene = set;
  }, []);
  return (
    <div
      className="absolute overflow-hidden rounded-[24px] bg-[#f3f8f5] font-sans text-[#12302a] shadow-[0_40px_90px_rgb(4_14_12/0.5)]"
      style={{ left: 80, top: 70, width: 920, height: 610 }}
    >
      <div className="flex h-[62px] items-center gap-2.5 border-b border-[#12302a]/10 px-7">
        <span className="size-3.5 rounded-full bg-[#12302a]/15" />
        <span className="size-3.5 rounded-full bg-[#12302a]/15" />
        <span className="size-3.5 rounded-full bg-[#12302a]/15" />
        <span className="ms-4 text-[19px] text-[#12302a]/70">Invoices</span>
      </div>
      {scene.view === "list" ? (
        <div className="px-9 pt-4">
          {INVOICES.map(([name, due, sum]) => (
            <div key={name} data-film={name} className="flex h-[126px] items-center border-b border-[#12302a]/10 px-5 last:border-0">
              <div>
                <div className="text-[30px] font-medium tracking-[-0.01em]">{name}</div>
                <div className="mt-1 text-[21px] text-[#12302a]/65">{due}</div>
              </div>
              <span className="ms-auto text-[27px] tabular-nums">{sum}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-14 pt-14">
          <div className="text-[46px] font-medium tracking-[-0.02em]">Keller GmbH</div>
          <div className="mt-1.5 text-[23px] text-[#12302a]/65">Invoice 2041, 9 days late</div>
          <div className="mt-11 flex border-y border-[#12302a]/10 py-6 text-[25px]">
            <span>Open amount</span>
            <span className="ms-auto tabular-nums">2,115.00</span>
          </div>
          <div className="mt-11 flex gap-5 text-[24px] font-medium">
            <span data-film="send" className={`rounded-2xl px-8 py-5 ${scene.sent ? "bg-[#12302a]/10 text-[#12302a]" : "bg-[#12302a] text-[#f3f8f5]"}`}>
              {scene.sent ? "Reminder sent" : "Send reminder"}
            </span>
            <span className="rounded-2xl border border-[#12302a]/20 px-8 py-5">Mark as paid</span>
          </div>
        </div>
      )}
    </div>
  );
}

// The overlay measures the screen in CSS pixels, the stage is exactly the screen.
function Stage() {
  return (
    <div className="relative overflow-hidden" style={{ width: SIZE, height: SIZE, background: "radial-gradient(120% 90% at 78% 8%,#2f5a4c 0%,#17382f 46%,#0c211c 100%)" }}>
      <App />
      <Overlay />
      <div className="absolute" style={{ left: (SIZE - 560 * BAR_SCALE) / 2, top: 705, width: 560, transform: `scale(${BAR_SCALE})`, transformOrigin: "0 0" }}>
        <Bar />
      </div>
      <svg id="cursor" className="absolute" width="54" height="54" viewBox="0 0 24 24" style={{ left: 0, top: 0, filter: "drop-shadow(0 3px 5px rgb(4 14 12 / 0.45))" }} aria-hidden="true">
        <path d="M4 2.5 19.5 11l-6.9 1.9L9.2 19.5z" fill="#0c211c" stroke="#f3f8f5" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      <div id="end" className="absolute inset-0 flex flex-col items-center justify-center bg-[#12302a] font-sans text-[#e7f3ed]" style={{ opacity: 0 }}>
        <Mark size={150} title="" />
        <div className="mt-9 text-[104px] leading-none font-medium tracking-[-0.045em]">Spotter</div>
        <div className="mt-7 text-[38px] text-[#a3c2b5]">You pick who clicks.</div>
        <div className="mt-20 text-[30px]">ergini.com/spotter</div>
        <div className="mt-2.5 text-[24px] text-[#a3c2b5]">Free and open source. Mac, Windows, Linux.</div>
      </div>
    </div>
  );
}

document.documentElement.style.background = "#0c211c";
document.body.style.margin = "0";
createRoot(document.getElementById("root")!).render(<Stage />);

const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
const nextButton = () => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Next");
function ring(selector: string, index: number) {
  const r = box(selector);
  const k = 1000 / SIZE;
  emit("mark", { action: "ring", x: r.x * k, y: r.y * k, w: r.width * k, h: r.height * k, text: "", step: { index } });
}
function type(value: string) {
  const el = document.getElementById("prompt") as HTMLInputElement;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

const QUESTION = "Send Keller a reminder";
const events: [number, () => void][] = [
  ...[...QUESTION].map((_, i): [number, () => void] => [700 + i * 62, () => type(QUESTION.slice(0, i + 1))]),
  [2450, () => { type(""); emit("ui", "busy", true); }],
  [3300, () => { emit("ui", "step", { index: 1, text: "Open Keller. They're the third one down.", action: "click", state: "waiting" }); ring('[data-film="Keller GmbH"]', 1); }],
  [5150, () => { emit("clear"); setScene({ view: "customer", sent: false }); }],
  [6350, () => emit("ui", "step", { index: 1, text: "Open Keller. They're the third one down.", action: "click", state: "done" })],
  [7000, () => { emit("ui", "step", { index: 2, text: "Press Send reminder.", action: "click", state: "waiting" }); ring('[data-film="send"]', 2); }],
  [8600, () => { emit("clear"); setScene({ view: "customer", sent: true }); }],
  [9750, () => { emit("ui", "busy", false); emit("ui", "guide", { steps: 2, title: "Send Keller a reminder" }); emit("ui", "status", "Done. Keller has the reminder."); }],
];

// Where the cursor goes: arrive at `at`, coming from the last place over `over` ms.
type Stop = { at: number; over: number; to: () => { x: number; y: number }; click?: boolean };
const centre = (r: DOMRect, fx = 0.5) => ({ x: r.x + r.width * fx, y: r.y + r.height * 0.55 });
const stops: Stop[] = [
  { at: 0, over: 0, to: () => ({ x: 900, y: 660 }) },
  { at: 4950, over: 950, to: () => centre(box('[data-film="Keller GmbH"]'), 0.62), click: true },
  { at: 6250, over: 750, to: () => centre(nextButton()!.getBoundingClientRect(), 0.7), click: true },
  { at: 8450, over: 800, to: () => centre(box('[data-film="send"]'), 0.6), click: true },
  { at: 9600, over: 750, to: () => centre(nextButton()!.getBoundingClientRect(), 0.7), click: true },
  { at: 11000, over: 900, to: () => ({ x: 960, y: 690 }) },
];
const ease = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const places: { x: number; y: number }[] = [];
function moveCursor(ms: number) {
  const el = document.getElementById("cursor")!;
  let x = 0, y = 0, press = 0;
  stops.forEach((stop, i) => {
    const start = stop.at - stop.over;
    if (ms < start) return;
    places[i] ??= stop.to();
    const from = places[i - 1] ?? places[i];
    const p = stop.over ? ease(Math.min(1, (ms - start) / stop.over)) : 1;
    x = from.x + (places[i].x - from.x) * p;
    y = from.y + (places[i].y - from.y) * p;
    if (stop.click) press = Math.max(press, 1 - Math.abs(ms - stop.at - 70) / 110);
  });
  el.style.transform = `translate(${x - 9}px, ${y - 6}px) scale(${1 - 0.16 * Math.max(0, press)})`;
}

let done = 0;
const started = new Map<Animation, number>();
const paint = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

// Puts the film at one moment. Moments have to go forward.
async function film(ms: number) {
  while (done < events.length && events[done][0] <= ms) flushSync(events[done++][1]);
  moveCursor(ms);
  document.getElementById("end")!.style.opacity = String(Math.max(0, Math.min(1, (ms - END) / 450)));
  await paint();
  for (const a of document.getAnimations()) {
    if (!started.has(a)) started.set(a, ms);
    a.pause();
    const length = Number(a.effect?.getComputedTiming().endTime ?? 0);
    const at = ms - started.get(a)!;
    if (Number.isFinite(length) && at >= length) a.finish();
    else a.currentTime = at;
  }
  await paint();
}
Object.assign(window, { film, filmLength: LENGTH });

if (new URLSearchParams(location.search).has("play")) {
  const t0 = performance.now();
  const tick = async () => {
    const ms = performance.now() - t0;
    if (ms > LENGTH) return;
    await film(ms);
    requestAnimationFrame(tick);
  };
  setTimeout(tick, 600);
}
