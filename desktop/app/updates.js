const { translate } = require("./i18n");

// Spotter never downloads or installs anything. A check asks GitHub which
// release is the newest and, if it is newer, opens that release's page.
const repository = "ergini/spotter";
const releases = "https://github.com/" + repository + "/releases";
const catalog =
  "https://api.github.com/repos/" + repository + "/releases/latest";
const day = 24 * 60 * 60 * 1000;
const versionPattern = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;

function newer(a, b) {
  const before = b.split(".").map(Number);
  const after = a.split(".").map(Number);
  for (let i = 0; i < 3; i++)
    if (after[i] !== before[i]) return after[i] > before[i];
  return false;
}

// Only a published, non-prerelease release with a plain version tag can
// count. The page opened is always built here, never taken from the response.
function findUpdate(release, current) {
  if (!versionPattern.test(current)) throw Error("Unexpected version.");
  if (
    !release ||
    typeof release !== "object" ||
    release.draft ||
    release.prerelease ||
    typeof release.tag_name !== "string" ||
    !release.tag_name.startsWith("v")
  )
    throw Error("Unexpected release data.");
  const version = release.tag_name.slice(1);
  if (!versionPattern.test(version)) throw Error("Unexpected release data.");
  return newer(version, current) ? { version } : null;
}

function releasePage(version) {
  if (!versionPattern.test(version)) throw Error("Unexpected version.");
  return releases + "/tag/v" + version;
}

class Updates {
  constructor({
    tr = (text, values) => translate("en", text, values),
    app,
    dialog,
    shell,
    Notification,
    request = fetch,
    progress = () => {},
  }) {
    Object.assign(this, {
      tr,
      app,
      dialog,
      shell,
      Notification,
      request,
      progress,
    });
    this.current = app.getVersion();
  }
  // The daily check is opt-in. Turning it off clears both timers.
  schedule(enabled) {
    clearTimeout(this.launchTimer);
    clearInterval(this.timer);
    this.enabled = !!enabled && this.app.isPackaged;
    if (!this.enabled) return;
    this.launchTimer = setTimeout(() => this.check(false), 30000);
    this.timer = setInterval(() => this.check(false), day);
    this.launchTimer.unref();
    this.timer.unref();
  }
  async latest() {
    const response = await this.request(catalog, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "Spotter-update-check",
      },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error("Cannot reach GitHub Releases.");
    return findUpdate(await response.json(), this.current);
  }
  async confirm(message, detail, action) {
    const result = await this.dialog.showMessageBox({
      type: "info",
      title: this.tr("Spotter updates"),
      message,
      detail,
      buttons: action ? [this.tr(action), this.tr("Later")] : [this.tr("OK")],
      defaultId: 0,
      cancelId: action ? 1 : 0,
    });
    return !!action && result.response === 0;
  }
  async check(manual = true) {
    if (this.checking) return;
    this.checking = true;
    if (manual) this.progress(this.tr("Checking for updates…"));
    try {
      const update = await this.latest();
      if (!update) {
        if (manual)
          await this.confirm(
            this.tr("Spotter is up to date"),
            this.tr("You’re running {version}.", { version: this.current }),
          );
        return;
      }
      const available = this.tr("Spotter {version} is available", {
        version: update.version,
      });
      if (!manual) {
        if (
          !this.enabled ||
          this.notified === update.version ||
          !this.Notification.isSupported()
        )
          return;
        const notice = new this.Notification({
          title: available,
          body: this.tr("Open the release page when you are ready."),
        });
        notice.on("click", () => this.check());
        notice.show();
        this.notified = update.version;
        return;
      }
      const open = await this.confirm(
        available,
        this.tr(
          "Current version {version}. Spotter opens the release page. It never installs anything for you.",
          { version: this.current },
        ),
        "View release",
      );
      if (open) await this.shell.openExternal(releasePage(update.version));
    } catch {
      if (manual) await this.failure();
    } finally {
      this.checking = false;
      if (manual) this.progress("");
    }
  }
  async failure() {
    if (
      await this.confirm(
        this.tr("Couldn’t check for updates"),
        this.tr("Check your connection or open the releases page on GitHub."),
        "View releases",
      )
    )
      await this.shell.openExternal(releases);
  }
}
module.exports = { findUpdate, releasePage, releases, catalog, Updates };
