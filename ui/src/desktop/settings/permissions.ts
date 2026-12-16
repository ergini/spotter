// Access checks for desktop control, screen capture and the microphone. The
// same logic serves the first-start screen and the Permissions tab.
import { message, sky, type Permissions } from "../bridge";
import { isReady } from "../logic/permissions.js";

// Passed tests in this session. A grant revoked later still shows as needed.
export const tested = new Set<string>();

export interface Context {
  platform: string;
  gnome: boolean;
}

async function checkOne(name: string, perms: Permissions, ctx: Context): Promise<void> {
  if (perms[name as keyof Permissions] === "help") {
    await sky.invoke("permissions", "help");
    return;
  }
  if (name === "mic" && ctx.platform === "darwin") {
    await sky.invoke("permissions", "mic");
    return;
  }
  if (name === "input") {
    await sky.invoke("permissions", "input");
    // GNOME has no setting to read, so this opened a session and captured the
    // screen. One permission covers both. Don't ask twice.
    if (ctx.gnome) {
      tested.add("input");
      tested.add("screen");
    }
    return;
  }
  try {
    if (name === "screen" && (await sky.invoke("testScreen"))) {
      tested.add(name);
      return;
    }
    const sample =
      name === "mic"
        ? await navigator.mediaDevices.getUserMedia({ audio: true })
        : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    sample.getTracks().forEach((t) => t.stop());
    tested.add(name);
  } catch (e) {
    if (ctx.platform === "darwin" || (name === "mic" && ctx.platform === "win32"))
      await sky.invoke("permissions", name);
    throw Error(
      `${name === "mic" ? "Microphone" : "Screen"} access failed. ${message(e)}` +
        (ctx.platform === "darwin" ? " After granting access, quit and reopen Spotter." : ""),
    );
  }
}

/** Checks the named permissions in order and returns the problems to show. */
export async function checkAccess(names: string[], ctx: Context): Promise<{ errors: string[]; perms: Permissions }> {
  const errors: string[] = [];
  let perms = await sky.invoke("permissions");
  for (const name of names) {
    if (isReady(name, perms[name as keyof Permissions], tested)) continue;
    if (perms[name as keyof Permissions] === "help" && names.length > 1) {
      errors.push(name === "input" ? perms.detail : perms.screenDetail ?? "");
      continue;
    }
    try {
      await checkOne(name, perms, ctx);
    } catch (e) {
      errors.push(message(e));
    }
  }
  perms = await sky.invoke("permissions");
  return { errors, perms };
}

export function readPermissions(): Promise<Permissions> {
  return sky.invoke("permissions");
}
