// Keys live in this browser only. sessionStorage by default; localStorage only
// when the person ticks "remember". forgetAll wipes both.

const SESSION_KEY = 'spotter.settings';
const LOCAL_KEY = 'spotter.settings.remembered';

export function saveSettings(settings) {
  const json = JSON.stringify(settings);
  if (settings.remember) {
    localStorage.setItem(LOCAL_KEY, json);
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, json);
    localStorage.removeItem(LOCAL_KEY);
  }
}

export function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || sessionStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

export function forgetAll() {
  localStorage.removeItem(LOCAL_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem('spotter.pkce');
}
