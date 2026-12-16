// The engine's bridge (preload.js). Everything goes through window.sky; the
// mock in mock.ts provides the same surface for the dev page only.

export type Mode = "show" | "ask" | "do";
export type StepState = "waiting" | "doing" | "done" | "skipped";

export interface StepData {
  index: number;
  text: string;
  action?: string;
  typed?: string;
  state: StepState;
}

export interface GuideData {
  steps: number;
  title: string;
}

export interface Language {
  id: string;
  label: string;
  native?: string;
  examples?: string[];
  whisper?: boolean;
  status?: { listening: string; working: string; done: string };
}

export interface Permissions {
  input: string;
  screen: string;
  mic: string;
  detail: string;
  screenDetail?: string;
}

export interface Settings {
  version: string;
  platform: string;
  packaged: boolean;
  onboarded: boolean;
  wayland?: boolean;
  gnome?: boolean;
  hypr?: boolean;
  startedAtLogin?: boolean;
  locale: string;
  appName: string;
  mode: Mode;
  guideSteps: number;
  provider: string;
  models: Record<string, string>;
  defaults: Record<string, string>;
  liveModels: Record<string, string[]>;
  fallbackProvider: string;
  credentials: Record<string, { env?: string; saved?: boolean; envBaseUrl?: string }>;
  customBaseUrl?: string;
  languages: Language[];
  language: string;
  localVoice?: boolean;
  speed?: string;
  preferences: string;
  slow: boolean;
  shareControls: boolean;
  autoListen: boolean;
  shortcut: string;
  startAtLogin: boolean;
  startAtLoginAvailable: boolean;
  startAtLoginError?: string;
  pointerMode: "sensitive" | "standard" | "controller";
  automaticUpdates: boolean;
  permissions?: Permissions;
}

export interface Session {
  rate?: number;
  capture?: boolean;
}

export interface Sky {
  on(name: string, fn: (...args: any[]) => void): void;
  send(name: string, ...args: unknown[]): void;
  invoke(name: string, ...args: unknown[]): Promise<any>;
}

declare global {
  interface Window {
    sky: Sky;
  }
}

export const sky: Sky = window.sky;

type Listener = (data: any) => void;
const listeners = new Map<string, Set<Listener>>();
let wired = false;

// preload.js has no off(), so one subscription per channel fans out here.
// A ui listener gets only its own event name; mark and clear get their data.
export function onChannel(channel: "ui" | "mark" | "clear", name: string | null, fn: Listener): () => void {
  if (!wired) {
    wired = true;
    sky.on("ui", (eventName: string, data: unknown) => emit("ui:" + eventName, data));
    sky.on("mark", (data: unknown) => emit("mark", data));
    sky.on("clear", () => emit("clear", undefined));
  }
  const key = name === null ? channel : channel + ":" + name;
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(fn);
  return () => listeners.get(key)?.delete(fn);
}

function emit(key: string, data: unknown) {
  for (const fn of listeners.get(key) ?? []) fn(data);
}

export function message(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/^Error invoking remote method '[^']+': Error: /, "");
}
