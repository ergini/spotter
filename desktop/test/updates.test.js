const test = require("node:test");
const assert = require("node:assert/strict");
const {
  Updates,
  findUpdate,
  releasePage,
  releases,
} = require("../app/updates");

const release = (tag, extra = {}) => ({
  tag_name: tag,
  draft: false,
  prerelease: false,
  ...extra,
});

test("a newer published release is found, and older, equal or draft ones are not", () => {
  assert.deepEqual(findUpdate(release("v1.0.1"), "1.0.0"), {
    version: "1.0.1",
  });
  assert.deepEqual(findUpdate(release("v1.10.0"), "1.9.9"), {
    version: "1.10.0",
  });
  assert.equal(findUpdate(release("v1.0.0"), "1.0.0"), null);
  assert.equal(findUpdate(release("v0.9.0"), "1.0.0"), null);
  assert.throws(() => findUpdate(release("v2.0.0", { draft: true }), "1.0.0"));
  assert.throws(() =>
    findUpdate(release("v2.0.0", { prerelease: true }), "1.0.0"),
  );
  assert.throws(() => findUpdate(release("2.0.0"), "1.0.0"));
  assert.throws(() => findUpdate(release("v2.0.0-beta"), "1.0.0"));
  assert.throws(() => findUpdate(null, "1.0.0"));
  assert.throws(() => findUpdate(release("v2.0.0"), "latest"));
});

test("the page opened is built from the version alone, on this repository", () => {
  assert.equal(
    releasePage("1.0.1"),
    "https://github.com/ergini/spotter/releases/tag/v1.0.1",
  );
  assert.equal(releases, "https://github.com/ergini/spotter/releases");
  assert.throws(() => releasePage("1.0.1/../../evil"));
  assert.throws(() => releasePage("https://example.com"));
});

function fixture({
  response,
  ok = true,
  enabled = true,
  packaged = true,
} = {}) {
  const requests = [];
  const opened = [];
  const dialogs = [];
  const app = { getVersion: () => "1.0.0", isPackaged: packaged };
  const updates = new Updates({
    app,
    dialog: {
      showMessageBox: async (options) => {
        dialogs.push(options);
        return { response: 0 };
      },
    },
    shell: { openExternal: async (url) => opened.push(url) },
    Notification: Object.assign(function () {}, { isSupported: () => false }),
    request: async (url, options) => {
      requests.push({ url, options });
      return { ok, json: async () => response };
    },
  });
  updates.schedule(enabled);
  return { updates, requests, opened, dialogs };
}

test("a check asks only GitHub's latest release endpoint and sends no other request", async () => {
  const { updates, requests } = fixture({ response: release("v1.0.0") });
  await updates.check(false);
  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    "https://api.github.com/repos/ergini/spotter/releases/latest",
  );
  assert.equal(requests[0].options.redirect, "error");
  assert.equal(
    requests[0].options.headers["User-Agent"],
    "Spotter-update-check",
  );
  updates.schedule(false);
});

test("a manual check opens the release page and never downloads", async () => {
  const { updates, opened, dialogs } = fixture({ response: release("v1.2.0") });
  await updates.check(true);
  assert.deepEqual(opened, [
    "https://github.com/ergini/spotter/releases/tag/v1.2.0",
  ]);
  assert.equal(dialogs.length, 1);
  assert.equal(typeof updates.download, "undefined");
  assert.equal(typeof updates.beforeRestart, "undefined");
  updates.schedule(false);
});

test("an up-to-date manual check says so and opens nothing", async () => {
  const { updates, opened, dialogs } = fixture({ response: release("v1.0.0") });
  await updates.check(true);
  assert.deepEqual(opened, []);
  assert.equal(dialogs.length, 1);
  updates.schedule(false);
});

test("a failed request reports the problem and links to the releases page", async () => {
  const { updates, opened } = fixture({ ok: false, response: null });
  await updates.check(true);
  assert.deepEqual(opened, ["https://github.com/ergini/spotter/releases"]);
  updates.schedule(false);
});

test("the daily check is opt-in and off in unpackaged builds", () => {
  const off = fixture({ response: null, enabled: false });
  off.updates.schedule(false);
  assert.equal(off.updates.enabled, false);
  const dev = fixture({ response: null, enabled: true, packaged: false });
  assert.equal(dev.updates.enabled, false);
  dev.updates.schedule(false);
  const on = fixture({ response: null, enabled: true });
  assert.equal(on.updates.enabled, true);
  on.updates.schedule(false);
});
