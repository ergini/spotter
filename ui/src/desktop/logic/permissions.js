// Permission states as the engine reports them (permissions.js in desktop/app).

/**
 * A permission counts as ready when the engine says so, or when a test in this
 * session passed and the engine still answers "test". A macOS grant revoked
 * since the test must never be masked by an old result.
 * @param {string} name       "input" | "screen" | "mic"
 * @param {string} state      what the engine reports
 * @param {Set<string>} tested names that passed a test in this session
 */
export function isReady(name, state, tested) {
  return state === "ready" || (state === "test" && tested.has(name));
}

/** Button text for a state that is not ready. */
export function actionLabel(state) {
  switch (state) {
    case "settings":
      return "Open settings";
    case "restricted":
      return "Restricted";
    case "help":
      return "Setup";
    case "allow":
      return "Allow";
    default:
      return "Check";
  }
}

/** Plain words for the state, shown next to each permission. */
export function stateLabel(state, ready) {
  if (ready) return "Ready";
  switch (state) {
    case "settings":
      return "Turned off in system settings";
    case "restricted":
      return "Blocked by your organisation";
    case "help":
      return "Needs a one-time setup";
    case "allow":
      return "Waiting for your permission";
    default:
      return "Not checked yet";
  }
}
