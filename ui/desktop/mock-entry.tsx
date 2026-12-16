// DEV ONLY. Renders one window state over the busy desktop, at real size.
import "../src/desktop/mock";
import { createRoot } from "react-dom/client";
import "../src/desktop/desktop.css";
import { emit } from "../src/desktop/mock";
import { Bar } from "../src/desktop/bar/Bar";
import { Review } from "../src/desktop/review/Review";
import { Overlay } from "../src/desktop/overlay/Overlay";
import { MockDesktop, ReadmeDesktop } from "../src/desktop/mock-desktop";

const params = new URLSearchParams(location.search);
const state = params.get("state") ?? "bar-idle";
const windowName = state.startsWith("review") ? "review" : state.startsWith("overlay") ? "overlay" : "bar";
const root = document.getElementById("root")!;

function clickText(text: string) {
  const el = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim().startsWith(text));
  el?.click();
}
function type(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement | null;
  if (!el) return;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const steps: Record<string, Array<() => void | Promise<void>>> = {
  "bar-typing": [() => type("prompt", "open calculator")],
  "bar-busy": [() => emit("ui", "busy", true), () => emit("ui", "status", "Working on it")],
  "bar-step-waiting": [
    () => emit("ui", "busy", true),
    () =>
      emit("ui", "step", {
        index: 2,
        text: "Open Settings from the Apple menu, then choose Privacy & Security.",
        action: "click",
        state: "waiting",
        typed: "Privacy & Security",
      }),
  ],
  "bar-step-doing": [
    () => emit("ui", "busy", true),
    () => emit("ui", "step", { index: 3, text: "Waiting for the window to finish loading.", action: "wait", state: "doing" }),
  ],
  "bar-guide": [() => emit("ui", "guide", { steps: 4, title: "Export a PDF from Pages" })],
  "bar-whisper": [() => emit("ui", "whisperUnavailable", "Local Whisper isn’t running. Start it, then check again.")],
  "bar-approval": [() => emit("ui", "review", true), () => emit("ui", "status", "Click Export PDF?")],
  "settings-connection": [() => emit("ui", "setup", "")],
  "settings-permissions": [() => emit("ui", "setup", ""), async () => { await wait(60); clickText("Permissions"); }],
  "settings-preferences": [() => emit("ui", "setup", ""), async () => { await wait(60); clickText("Preferences"); }],
  "settings-about": [() => emit("ui", "setup", ""), async () => { await wait(60); clickText("About"); }],
  "settings-ollama": [() => emit("ui", "setup", ""), async () => { await wait(60); const s = document.getElementById("provider") as HTMLSelectElement; if (s) { s.value = "ollama"; s.dispatchEvent(new Event("change", { bubbles: true })); } }],
  "first-1": [],
  "first-2": [
    async () => { await wait(80); clickText("Ollama on this computer"); await wait(80); clickText("Check this computer"); await wait(200); clickText("Continue"); },
  ],
  "first-3": [
    async () => { await wait(80); clickText("Ollama on this computer"); await wait(80); clickText("Check this computer"); await wait(200); clickText("Continue"); await wait(300); },
    async () => { await wait(200); },
  ],
  "readme-app": [
    () => emit("ui", "busy", true),
    () => emit("ui", "step", { index: 1, text: "Open Keller. They're the third one down.", action: "click", state: "waiting" }),
    () => emit("mark", { action: "ring", x: 211, y: 351, w: 578, h: 93, text: "", step: { index: 1 } }),
  ],
  "overlay-ring": [
    () => emit("mark", { action: "ring", x: 208, y: 367, w: 83, h: 40, text: "Click Export PDF", step: { index: 2 } }),
  ],
  "overlay-marks": [
    () => emit("mark", { action: "numbers", points: [{ x: 280, y: 180 }, { x: 640, y: 320 }, { x: 820, y: 600 }] }),
    () => emit("mark", { action: "box", x: 700, y: 120, w: 170, h: 80, text: "Search" }),
    () => emit("mark", { action: "line", x: 120, y: 700, w: 200, h: 80 }),
    () => emit("mark", { action: "label", x: 620, y: 880, text: "Look here" }),
  ],
};

function Scene() {
  if (windowName === "review") {
    return (
      <div className="absolute" style={{ left: 521, top: 308, width: 398, height: 284 }}>
        <Review />
      </div>
    );
  }
  if (windowName === "overlay") {
    return (
      <>
        <Overlay />
      </>
    );
  }
  if (state === "readme-list" || state === "readme-customer") return null;
  if (state === "readme-app") {
    return (
      <>
        <Overlay />
        <div className="absolute" style={{ left: 440, top: 655, width: 560 }}>
          <Bar />
        </div>
      </>
    );
  }
  return (
    <div className="absolute" style={{ left: 440, top: 40, width: 560 }}>
      <Bar />
    </div>
  );
}

root.replaceChildren();
createRoot(root).render(
  <div className="relative" style={{ width: 1440, height: 900 }}>
    {state.startsWith("readme") ? <ReadmeDesktop view={state === "readme-customer" ? "customer" : "list"} /> : <MockDesktop />}
    <div className="absolute inset-0 pointer-events-none" />
    <Scene />
  </div>,
);

// Scripted states run after the first render.
const plan = steps[state] ?? [];
(async () => {
  await wait(120);
  for (const step of plan) await step();
  if (windowName === "review") fillReview();
})();

function fillReview() {
  // The preload fills these ids in the real window. The mock does the same.
  const set = (id: string, text: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  set("title", "Review this action");
  set("action", "Click");
  set("details", "#1 · Export PDF · 62%, 48%");
  set("note", "Check the active app before continuing. Esc cancels.");
  set("cancel", "Cancel");
  set("allow", "Allow once");
  set("shortcut", "⌘ ⇧ ↵");
  const img = document.getElementById("preview") as HTMLImageElement | null;
  if (img) {
    const canvas = document.createElement("canvas");
    canvas.width = 330;
    canvas.height = 150;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#f4f6f5";
    c.fillRect(0, 0, 330, 150);
    c.fillStyle = "#2f6fd6";
    c.fillRect(70, 56, 140, 36);
    c.fillStyle = "#ffffff";
    c.font = "600 14px sans-serif";
    c.fillText("Export PDF", 100, 79);
    c.fillStyle = "#b9c3bd";
    for (let i = 0; i < 5; i++) c.fillRect(20, 16 + i * 10, 150 - i * 14, 5);
    c.beginPath();
    c.arc(140, 74, 8, 0, Math.PI * 2);
    c.lineWidth = 5;
    c.strokeStyle = "white";
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = "#145aff";
    c.stroke();
    img.src = canvas.toDataURL();
    img.hidden = false;
  }
}
