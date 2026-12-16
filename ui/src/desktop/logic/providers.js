// Provider facts shared by the first-start screens and the settings.

/** @type {Record<string, string>} */
export const names = {
  chatgpt: "ChatGPT",
  api: "OpenAI",
  gemini: "Google Gemini",
  routerlive: "OpenRouter",
  openrouter: "OpenRouter",
  trustedrouter: "TrustedRouter",
  vercel: "Vercel AI Gateway",
  deepseek: "DeepSeek",
  custom: "OpenAI-compatible API",
  ollama: "Ollama",
  studio: "MonstarX Studio",
  minicpm: "Local live",
};

/** What each connection does with your data. Kept honest and plain. */
/** @type {Record<string, string>} */
export const descriptions = {
  chatgpt:
    "Uses your Codex sign-in and ChatGPT plan limits. Selected screen images and voice clips go to ChatGPT.",
  api: "OpenAI bills Realtime separately from ChatGPT. While listening, audio streams to OpenAI along with selected screen images.",
  gemini:
    "While listening, Google receives mic audio and your primary screen at up to 1 frame per second, even during silence. On the free tier, Google may use what's sent to improve its products. Replies appear as text in the bar.",
  routerlive:
    "While listening, OpenRouter and Google receive mic audio and your primary screen at up to 1 frame per second, even during silence. Uses your OpenRouter key and credits. Realtime is in alpha.",
  vercel:
    "Vercel and the model provider receive prompts and screenshots on demand. Voice uses local Whisper.",
  deepseek:
    "DeepSeek receives prompts and screenshots on demand. Voice uses local Whisper.",
  custom:
    "Your server receives prompts and screenshots on demand. Whisper keeps microphone audio on this computer.",
  openrouter:
    "OpenRouter bills your API account, so Claude and other models are one key away. Your prompts and screen images go to the model provider you pick.",
  trustedrouter:
    "TrustedRouter and the model provider receive prompts and screenshots on demand. Voice uses local Whisper.",
  ollama:
    "Speech and screenshots stay on this computer. Choose a local vision model and turn off Ollama cloud features.",
  studio:
    "Load a vision model in MonstarX Studio, then refresh. Whisper handles spoken commands locally. No key needed.",
  minicpm:
    "While listening, MiniCPM receives your mic and a screen image every second, even in silence. Replies are read-only.",
};

export const localProviders = ["studio", "minicpm", "ollama"];
export const gatewayProviders = ["trustedrouter", "vercel", "deepseek", "custom"];
export const keyProviders = [
  "chatgpt",
  "openrouter",
  "trustedrouter",
  "vercel",
  "deepseek",
  "studio",
  "minicpm",
];

/**
 * Whether the provider sends speech through local Whisper.
 * @param {string} provider
 * @param {boolean} chatWhisper  ChatGPT with "Use local Whisper" ticked
 */
export function usesWhisper(provider, chatWhisper) {
  return (
    chatWhisper ||
    ["studio", "ollama", ...gatewayProviders].includes(provider)
  );
}

/**
 * Whether voice can work with the current choice. Mirrors canSpeak in Opensky's setup.js.
 * @param {{ provider: string, chatWhisper: boolean, localSpeech: boolean,
 *   modelHasAudio: boolean, languageWhisper: boolean | undefined,
 *   modelListed: boolean }} c
 */
export function canSpeak(c) {
  if (usesWhisper(c.provider, c.chatWhisper) && c.languageWhisper === false) return false;
  if (c.chatWhisper) return c.localSpeech && c.modelListed;
  return (
    (c.modelListed && c.modelHasAudio) ||
    c.provider === "api" ||
    (["ollama", ...gatewayProviders].includes(c.provider) && c.localSpeech)
  );
}

/** Where a user goes to get a key, when there is one. */
/** @type {Record<string, string>} */
export const keyHelp = {
  gemini: "Paste your Google AI Studio key",
  openrouter: "Paste your OpenRouter key",
  routerlive: "Paste your OpenRouter key",
  vercel: "Paste your AI Gateway key",
  trustedrouter: "Paste your TrustedRouter key",
  deepseek: "Paste your DeepSeek key",
};
