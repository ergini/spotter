"use strict";
// Prints the folder of the Windows installer compiler, for ELECTRON_BUILDER_NSIS_DIR.
//
// electron-builder 26.18.1 starts the bundled compiler through a batch file, and
// the quoted values it passes don't survive that: "unterminated string parsing
// line at <command line>". The fix is merged (electron-builder pull request
// 10725) but not released. This does the same from outside: it fetches the same
// bundle, with electron-builder's own checksum, and points at makensis.exe in it.
// Delete this file and its two workflow steps once a release has the fix.
const fs = require("node:fs");
const path = require("node:path");
const {
  downloadBuilderToolset,
} = require("app-builder-lib/out/util/electronGet");
const { nsisChecksums } = require("app-builder-lib/out/toolsets/windows");
const { build } = require("../package.json");

const version = build.toolsets.nsis;

(async () => {
  const [[file, checksum]] = Object.entries(nsisChecksums[version]);
  const bundle = await downloadBuilderToolset({
    releaseName: `nsis@${version}`,
    filenameWithExt: file,
    checksums: { [file]: checksum },
  });
  const folder = path.join(bundle, "windows");
  fs.accessSync(path.join(folder, "Bin", "makensis.exe"));
  const helper = path.join(folder, "elevate.exe");
  if (!fs.existsSync(helper) && fs.existsSync(path.join(bundle, "elevate.exe")))
    fs.copyFileSync(path.join(bundle, "elevate.exe"), helper);
  fs.writeFileSync(
    process.env.GITHUB_ENV || 1,
    `ELECTRON_BUILDER_NSIS_DIR=${folder}\n`,
    process.env.GITHUB_ENV ? { flag: "a" } : undefined,
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
