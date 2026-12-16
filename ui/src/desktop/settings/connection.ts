// Loads what a connection offers (models, voice support) and builds the save
// payload. This is Opensky's setup.js loadProvider and save, without the DOM.
import { message, sky, type Settings } from "../bridge";
import { gatewayProviders, localProviders } from "../logic/providers.js";

export interface Choice {
  id: string;
  audio?: boolean;
  preferred?: boolean;
  tiers?: { id: string; name: string }[];
}

export interface Loaded {
  models: Choice[];
  localSpeech: boolean;
  warn: string;
  loginNeeded: boolean;
  account: string;
  fallback?: string;
  custom?: boolean;
}

const apiModels: Choice[] = [
  { id: "gpt-realtime-2.1", audio: true },
  { id: "gpt-realtime-2.1-mini", audio: true },
  { id: "gpt-realtime", audio: true },
];

/**
 * Loads the model list and voice support for one connection.
 * `chatWhisper` is ChatGPT with local Whisper ticked: its speech comes from the
 * local Whisper server, not from the model.
 */
export async function loadConnection(
  settings: Settings,
  provider: string,
  opts: { login?: boolean; detect?: boolean; chatWhisper?: boolean } = {},
): Promise<Loaded> {
  const base: Loaded = { models: [], localSpeech: false, warn: "", loginNeeded: false, account: "" };
  if (provider === "chatgpt") {
    let list: Choice[] = [];
    let reason = "";
    try {
      list = await sky.invoke("account", !!opts.login);
    } catch (e) {
      reason = message(e);
    }
    const speech = opts.chatWhisper
      ? await sky.invoke("gatewayModels", "chatgpt").then((r: any) => !!r.speech).catch(() => false)
      : false;
    if (!list.length && opts.detect) return { ...base, fallback: settings.fallbackProvider };
    return {
      ...base,
      models: list,
      localSpeech: speech,
      loginNeeded: !list.length,
      account: list.length ? "Connected to ChatGPT" : reason || "Sign in to load your models.",
    };
  }
  if (settings.liveModels[provider]) {
    return { ...base, models: settings.liveModels[provider].map((id) => ({ id, audio: true })) };
  }
  if (provider === "api") return { ...base, models: apiModels, custom: true };
  if (provider === "custom") {
    const r = await sky.invoke("gatewayModels", "custom").catch(() => ({ models: [], speech: false }));
    return { ...base, models: r.models ?? [], localSpeech: !!r.speech, custom: true };
  }
  if (gatewayProviders.includes(provider)) {
    const r = await sky.invoke("gatewayModels", provider);
    const listed = provider !== "deepseek" || !!settings.credentials[provider]?.saved || !!settings.credentials[provider]?.env;
    let warn = "";
    if (!r.models.length && listed)
      warn =
        provider === "deepseek"
          ? "Couldn’t load DeepSeek models. Check your key or refresh."
          : provider === "trustedrouter"
            ? "Couldn’t load the TrustedRouter catalog. Check the model ID or refresh."
            : "Couldn’t load the gateway catalog. Check the model ID or refresh.";
    return {
      ...base,
      models: r.models.length ? r.models : [{ id: settings.models[provider] }],
      localSpeech: !!r.speech,
      warn,
      custom: true,
    };
  }
  if (localProviders.includes(provider)) {
    const r = await sky.invoke("localModels", provider);
    const mini = provider === "minicpm";
    const models: string[] = mini && !r.error ? [settings.models.minicpm] : r.models;
    return {
      ...base,
      localSpeech: !!r.speech,
      models: models.map((id) => ({ id, audio: mini || !!r.speech })),
      warn: r.error ?? "",
      custom: provider === "ollama",
    };
  }
  let list: Choice[] = [];
  let warn = "";
  try {
    list = await sky.invoke("routerModels");
  } catch (e) {
    warn = message(e);
  }
  if (provider === "openrouter" && !list.length) {
    list = [{ id: settings.defaults.openrouter, audio: true }];
    warn = "Could not load the OpenRouter catalog. Showing the default model.";
  }
  return { ...base, models: list, warn };
}

export interface Form {
  provider: string;
  model: string;
  baseUrl: string;
  key: string;
  remove: boolean;
  localVoice: boolean;
  language: string;
  speed: string;
  preferences: string;
  slow: boolean;
  shareControls: boolean;
  autoListen: boolean;
}

/** The args for the "save" invoke. `key` is only sent when a key is typed. */
export function savePayload(f: Form, hasCredential: boolean, customRoot: string) {
  return {
    provider: f.provider,
    model: f.model,
    baseUrl: f.provider === "custom" ? customRoot : undefined,
    language: f.language,
    speed: f.speed,
    localVoice: f.provider === "chatgpt" && f.localVoice,
    key: hasCredential ? f.key.trim() : "",
    remove: f.remove,
    preferences: f.preferences,
    slow: f.slow,
    shareControls: f.shareControls,
    autoListen: f.autoListen,
  };
}

/** Whether a connection needs a typed key before it can be saved. */
export function keyMissing(settings: Settings, f: Form): boolean {
  const cred = settings.credentials[f.provider];
  if (!cred || f.provider === "custom") return false;
  return !cred.env && !cred.saved && !f.key.trim();
}
