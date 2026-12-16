// Builds bar, review and overlay into desktop/app/ui, one window per run.
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const config = fileURLToPath(new URL("../vite.desktop.config.ts", import.meta.url));
const outDir = fileURLToPath(new URL("../../desktop/app/ui", import.meta.url));
rmSync(outDir, { recursive: true, force: true });
for (const window of ["bar", "review", "overlay"]) {
  process.env.SPOTTER_WINDOW = window;
  await build({ configFile: config, logLevel: "warn" });
}
console.log("desktop windows built in", outDir);
