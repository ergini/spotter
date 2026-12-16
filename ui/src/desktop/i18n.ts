// The dictionary lives in desktop/app/i18n.js and is shared with the engine.
// The Vite plugin in vite.desktop.config.ts turns it into ES exports.
import { language, translate } from "../../../desktop/app/i18n.js";

let locale = "en";

export function setLocale(raw: string): string {
  locale = language(raw);
  document.documentElement.lang = locale === "en" ? "en" : raw;
  return locale;
}

export function getLocale(): string {
  return locale;
}

export function t(text: string, values?: Record<string, string | number>): string {
  return translate(locale, text, values);
}
