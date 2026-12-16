// Small rules the bar's controls follow. Pure, so they can be tested.

/** Plain explanation of each dial position, shown on hover or focus. */
export const modeLines = {
  show: "Points at the next thing on screen. You click.",
  ask: "Does it for you, and asks before each step that changes something.",
  do: "Does it for you, and asks only before things you can't take back.",
};

export const modeNames = { show: "Show me", ask: "Ask me", do: "Do it" };

/**
 * The input placeholder: a spoken preview wins over the hint, the hint wins
 * over the plain prompt.
 * @param {string} spoken
 * @param {string} hint
 */
export function placeholderFor(spoken, hint) {
  return spoken || hint;
}

/**
 * Which primary icon the go button shows. It sends typed text when there is
 * any, and otherwise starts or ends voice.
 * @param {{ text: string, voice: boolean, wayland: boolean }} s
 */
export function goAction(s) {
  if (s.text.trim()) return "run";
  if (s.wayland) return "hidden";
  return s.voice ? "end-voice" : "start-voice";
}

/**
 * The state line under the input.
 * @param {{ voice: boolean, busy: boolean, sharing: boolean, listening: string | undefined, working: string | undefined }} s
 */
export function stateLine(s) {
  if (s.voice) return s.sharing ? "Sharing mic + screen" : s.listening || "Listening";
  if (s.busy) return s.working || "Working";
  return "";
}

/**
 * Whether the answer panel is open. A "Listening" line never opens it on
 * its own while voice is on, to avoid a second copy of the live state.
 */
// stepText is what the step panel already says, so it never shows twice.
export function answerOpen({ approval, text, listeningMessage, voice, identityShown, stepText = "" }) {
  if (approval) return false;
  if (!text || text === stepText) return false;
  return !(listeningMessage && voice && identityShown);
}
