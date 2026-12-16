// Opens the packaged app, the one people download, and checks that its bar
// window loads. Run after packaging: node scripts/open-packaged.js
const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const { join } = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");

const dist = join(__dirname, "..", "dist");
const mac = join("Spotter.app", "Contents", "MacOS", "Spotter");
const app = [
  join(dist, "mac-arm64", mac),
  join(dist, "mac", mac),
  join(dist, "win-unpacked", "Spotter.exe"),
  join(dist, "linux-unpacked", "spotter"),
].find(existsSync);
if (!app) throw Error("No packaged app in dist.");

const port = 9377;
const child = spawn(app, ["--remote-debugging-port=" + port], {
  stdio: "inherit",
});
let exited = null;
child.on("exit", (code, signal) => (exited = code ?? signal));

async function main() {
  for (let i = 0; i < 60; i++) {
    await wait(500);
    if (exited !== null) throw Error("The app closed by itself: " + exited);
    const pages = await fetch("http://127.0.0.1:" + port + "/json")
      .then((res) => res.json())
      .catch(() => []);
    if (pages.some((page) => page.url.endsWith("/ui/bar.html"))) {
      console.log("The packaged app opened: " + app);
      return;
    }
  }
  throw Error("The bar window did not load within 30 seconds.");
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => child.kill());
