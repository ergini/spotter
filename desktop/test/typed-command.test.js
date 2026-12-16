const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { setImmediate: tick } = require("node:timers/promises");
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

// A stand-in for any Electron object: every unknown member is callable and
// returns another stand-in, so the real startup code runs without a desktop.
function anything(values = {}) {
  const target = Object.assign(function () {}, values);
  return new Proxy(target, {
    get(object, key) {
      if (key in object) return object[key];
      if (typeof key === "symbol" || key === "then") return undefined;
      return anything();
    },
    apply: () => anything(),
    construct: () => anything(),
  });
}

function loadCommand(t, Client, driver = {}, cursor) {
  const ipcMain = new EventEmitter();
  ipcMain.handle = () => {};
  const windows = [];
  class BrowserWindow {
    constructor() {
      this.webContents = anything({ mainFrame: {} });
      this.destroyed = false;
      windows.push(this);
      return new Proxy(this, {
        get: (object, key) => {
          if (key in object) return object[key];
          if (typeof key === "symbol" || key === "then") return undefined;
          return () => anything();
        },
      });
    }
  }
  BrowserWindow.prototype.loadFile = function (file) {
    this.file = file;
    return Promise.resolve();
  };
  BrowserWindow.prototype.isDestroyed = () => false;
  BrowserWindow.prototype.isFocused = () => false;
  BrowserWindow.prototype.isVisible = () => false;
  BrowserWindow.prototype.getBounds = () => ({
    x: 0,
    y: 0,
    width: 300,
    height: 80,
  });
  class Tray {
    constructor() {
      return anything();
    }
  }
  const userData = mkdtempSync(join(tmpdir(), "spotter-test-"));
  const display = {
    id: 1,
    scaleFactor: 1,
    bounds: { x: 0, y: 0, width: 1000, height: 800 },
    workArea: { x: 0, y: 0, width: 1000, height: 800 },
  };
  function stub(name, exports) {
    const id = require.resolve(name);
    const original = require.cache[id];
    require.cache[id] = { loaded: true, exports };
    t.after(() => {
      if (original) require.cache[id] = original;
      else delete require.cache[id];
    });
  }
  stub(
    "electron",
    anything({
      ipcMain,
      BrowserWindow,
      Tray,
      app: anything({
        requestSingleInstanceLock: () => true,
        whenReady: () => Promise.resolve(),
        getPath: () => userData,
        getVersion: () => "1.0.0",
        isPackaged: false,
        getPreferredSystemLanguages: () => ["en"],
        getLocale: () => "en",
        quit() {},
        on() {},
      }),
      globalShortcut: anything({
        register: () => true,
        isRegistered: () => true,
        unregister() {},
      }),
      screen: anything({
        getCursorScreenPoint: cursor,
        getPrimaryDisplay: () => display,
        getAllDisplays: () => [display],
      }),
      nativeImage: anything(),
      Menu: anything({ buildFromTemplate: () => ({}) }),
    }),
  );
  stub("../app/updates", {
    Updates: class {
      schedule() {}
    },
  });
  stub("../app/native", driver);
  stub("../app/linux", { linux: () => driver });
  stub("../app/controls/platform", { platformAccess: () => ({ close() {} }) });
  stub("../app/providers", {
    takeProviderEnvironment: () => ({}),
    availableKey: () => "chatgpt",
    readKey: () => "",
    modelSettings: () => ({}),
    dialModes: ["show", "ask", "do"],
    defaults: {},
    liveModels: {},
    credentials: () => ({}),
    saveConfig: () => ({}),
    codexModels: () => [],
    routerModels: () => [],
  });
  stub("../app/codex", { Subscription: Client });
  const main = require.resolve("../app/main");
  t.after(() => delete require.cache[main]);
  require("../app/main");
  const [command] = ipcMain.listeners("command");
  return async (_, input) => {
    // The bar is the only window that may send commands. Startup runs on a
    // microtask, so the bar exists once the first tick has passed.
    await tick();
    const bar = windows.find((w) =>
      String(w.file).endsWith(join("ui", "bar.html")),
    );
    assert.ok(bar, "the bar window was created");
    return command({ sender: bar.webContents }, input);
  };
}

test("a late typed command failure cannot stop its replacement", async (t) => {
  const attempts = [];
  const errors = [];
  let restartOnAsk = false;
  class Client {
    constructor(_, callbacks) {
      this.interrupt = callbacks.cancel;
    }
    ask() {
      if (restartOnAsk) this.interrupt();
      const attempt = Promise.withResolvers();
      attempts.push(attempt);
      return attempt.promise;
    }
    fail(message) {
      errors.push(message);
    }
  }
  const command = loadCommand(t, Client);
  const first = command(null, "Describe this picture");
  await tick();
  const second = command(null, "Describe the other picture");
  await tick();
  assert.equal(attempts.length, 2);
  attempts[0].reject(Error("stale"));
  await first;
  assert.deepEqual(errors, []);
  attempts[1].reject(Error("current"));
  await second;
  assert.deepEqual(errors, ["current"]);

  // OpenAI Realtime interrupts synchronously at the start of ask().
  restartOnAsk = true;
  const third = command(null, "Describe the last picture");
  await tick();
  attempts[2].reject(Error("current after restart"));
  await third;
  assert.deepEqual(errors, ["current", "current after restart"]);
});

test("only a held Enter waits and takeover prevents dispatch", async (t) => {
  const attempts = [];
  class Client {
    constructor(_, callbacks) {
      this.interrupt = callbacks.cancel;
    }
    async ask(text) {
      attempts.push(text);
    }
  }
  let active = "first-window";
  let x = 0;
  let held = true;
  let change;
  const checks = [];
  const driver = {
    active: () => active,
    enterHeld: () => held,
    async waitForEnterRelease({ interrupted }) {
      checks.push(interrupted());
      change();
      const paused = interrupted();
      checks.push(paused);
      if (paused) throw Error("Paused · You took control");
    },
  };
  const command = loadCommand(t, Client, driver, () => ({ x, y: 0 }));
  change = () => (active = "replacement-window");
  await command(null, "Describe the first picture");
  change = () => (x += 80);
  await command(null, "Describe the second picture");
  assert.deepEqual(checks, [false, true, false, true]);
  assert.deepEqual(attempts, []);

  change = () => (held = false);
  await command(null, "Describe the third picture");
  // A button submit may have no foreground window as the bar blurs.
  active = null;
  await command(null, "Describe the fourth picture");
  assert.deepEqual(checks, [false, true, false, true, false, false]);
  assert.deepEqual(attempts, [
    "Describe the third picture",
    "Describe the fourth picture",
  ]);
});
