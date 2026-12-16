// The step view: what the bar shows while a run goes on. Pure, so the rules
// can be tested without a window.

/**
 * @typedef {{ index: number, text: string, action?: string, typed?: string,
 *   state: "waiting" | "doing" | "done" | "skipped" }} StepData
 */

/**
 * @param {StepData | null | undefined} step  the latest "step" event
 * @param {boolean} running                   the engine reports busy
 * @returns {null | {
 *   label: string, text: string, status: string,
 *   primary: "next" | "stop", primaryLabel: string,
 *   skip: boolean, copy: boolean, typed: string }}
 */
export function stepView(step, running) {
  if (!step) return null;
  // A finished step with nothing else pending is the end of the run; the
  // guide offer takes over from here.
  if (!running && step.state !== "waiting") return null;
  const waiting = step.state === "waiting";
  const typed = (step.typed ?? "").trim();
  return {
    label: `Step ${step.index}`,
    text: step.text,
    status: statusText(step.state),
    primary: waiting ? "next" : "stop",
    primaryLabel: waiting ? "Next" : "Stop",
    skip: waiting,
    copy: typed.length > 0,
    typed,
  };
}

/** @param {StepData["state"]} state */
export function statusText(state) {
  switch (state) {
    case "waiting":
      return "Your turn";
    case "doing":
      return "Working";
    case "done":
      return "Done";
    case "skipped":
      return "Skipped";
    default:
      return "";
  }
}

/**
 * Where the step's text goes when the person copies it. Typed text is copied
 * as it is, never trimmed of its own spaces.
 * @param {{ typed?: string }} step
 */
export function copyText(step) {
  return step.typed ?? "";
}
