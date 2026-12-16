// DEV ONLY. Installs a fake window.sky so each window state can be looked at
// in a browser. desktop/*.html never imports this; only ui/desktop/mock.html does.
// Imported before anything else on the mock page, so bridge.ts sees it.

type Handler = (...args: any[]) => void;
const handlers: Record<string, Handler[]> = {};
export const sent: { name: string; args: unknown[] }[] = [];

export function emit(channel: string, ...args: unknown[]) {
  for (const fn of handlers[channel] ?? []) fn(...args);
}

const base = {
  version: "0.8.0",
  platform: "darwin",
  packaged: false,
  locale: "en",
  appName: "Spotter",
  guideSteps: 0,
  shortcut: "⌥ Space",
  pointerMode: "standard",
  startAtLoginAvailable: true,
  startAtLogin: false,
  automaticUpdates: false,
  autoListen: false,
  shareControls: false,
  slow: false,
  preferences: "",
  language: "auto",
  localVoice: false,
  speed: "",
  mode: "show",
  fallbackProvider: "gemini",
  models: { gemini: "gemini-live-2.5-flash", ollama: "qwen3-vl:2b-instruct", chatgpt: "gpt-6.1-terra", openrouter: "anthropic/claude-sonnet", minicpm: "minicpm-live", custom: "", api: "gpt-realtime-2.1", studio: "", trustedrouter: "", vercel: "", deepseek: "" },
  defaults: { openrouter: "anthropic/claude-sonnet" },
  liveModels: { gemini: ["gemini-live-2.5-flash"], routerlive: ["google/gemini-live"] },
  credentials: {
    gemini: { saved: false },
    openrouter: { saved: true },
    chatgpt: { env: undefined, saved: false },
    ollama: {},
    studio: {},
    custom: { envBaseUrl: "" },
    api: { saved: false },
    trustedrouter: { saved: false },
    vercel: { saved: false },
    deepseek: { saved: false },
    minicpm: {},
    routerlive: { saved: false },
  },
  languages: [
    { id: "en", label: "English", native: "English", examples: ["Open Calculator", "Scroll down"], whisper: true, status: { listening: "Listening", working: "Working", done: "Done" } },
    { id: "de", label: "German", native: "Deutsch", examples: ["Öffne den Rechner"], whisper: true, status: { listening: "Hört zu", working: "Arbeitet", done: "Fertig" } },
    { id: "sq", label: "Albanian", native: "Shqip", examples: ["Hap kalkulatorin"], whisper: true, status: { listening: "Dëgjon", working: "Punon", done: "Gati" } },
  ],
  permissions: { input: "ready", screen: "test", mic: "allow", detail: "Control the mouse and keyboard so Spotter can click for you.", screenDetail: "Read your screen to locate controls." },
};

export function settingsFor(state: string) {
  const onboarded = !state.startsWith("first");
  return {
    ...base,
    onboarded,
    provider: state.includes("ollama") ? "ollama" : "gemini",
    wayland: false,
    startedAtLogin: false,
    mode: state.includes("ask") ? "ask" : "show",
    permissions: state.includes("permission-denied")
      ? { ...base.permissions, input: "settings", screen: "help", mic: "restricted", detail: "Turn Accessibility on for Spotter in System Settings, then come back." }
      : base.permissions,
  };
}

function respond(name: string, args: unknown[], state: string): unknown {
  switch (name) {
    case "settings":
      return settingsFor(state);
    case "permissions":
      return settingsFor(state).permissions;
    case "account":
      return [
        { id: "gpt-6.1-terra", preferred: true, audio: false, tiers: [{ id: "fast", name: "Fast" }, { id: "standard", name: "Standard" }] },
        { id: "gpt-6-mini", audio: false },
      ];
    case "gatewayModels":
      return { models: [{ id: "anthropic/claude-sonnet" }, { id: "openai/gpt-5-mini" }], speech: true };
    case "routerModels":
      return [{ id: "anthropic/claude-sonnet", audio: false }];
    case "localModels":
      return { models: ["qwen3-vl:2b-instruct"], speech: true, error: "" };
    case "localSetup":
      return { ollama: "qwen3-vl:2b-instruct", speech: true, studio: undefined };
    case "checkWhisper":
      return "";
    case "testScreen":
      return true;
    case "save":
      return settingsFor(state);
    default:
      return undefined;
  }
}

export function installMock(state: string) {
  (window as any).sky = {
    on(name: string, fn: Handler) {
      (handlers[name] ??= []).push(fn);
    },
    send(name: string, ...args: unknown[]) {
      sent.push({ name, args });
    },
    invoke(name: string, ...args: unknown[]) {
      sent.push({ name, args });
      return Promise.resolve(respond(name, args, state));
    },
  };
}

// Installs at import time, before the bridge reads window.sky.
if (!(window as any).sky) installMock(new URLSearchParams(location.search).get("state") ?? "bar-idle");
