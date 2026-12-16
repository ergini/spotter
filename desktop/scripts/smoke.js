// Starts the real Electron app and drives its windows the way a person would.
// Finds controls by role and visible text, never by id, so the interface can
// change its markup without breaking the check. Runs under `npm run smoke`.
process.on("uncaughtException", (error) => {
  console.error(error);
  process.exitCode = 1;
});
setTimeout(() => {
  console.error("Smoke timeout");
  process.exit(1);
}, 90000).unref();

const { app, BrowserWindow, dialog, session } = require("electron");
const { setTimeout: wait } = require("node:timers/promises");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spotter-smoke-"));
const shots =
  process.env.SMOKE_SCREENSHOTS || path.join(os.tmpdir(), "spotter-shots");
fs.mkdirSync(shots, { recursive: true });
app.setPath("userData", dir);
process.env.XDG_CONFIG_HOME = path.join(dir, "xdg");
app.getPreferredSystemLanguages = () => ["en-US"];
// No provider key may reach the test, from this machine or a CI secret.
for (const name of Object.keys(process.env)) {
  if (/(API_KEY|TOKEN|SECRET)$/.test(name)) delete process.env[name];
}

// Count every input the desktop driver is asked to send. Show me must never
// reach it. Reads, such as the pointer position, are allowed.
const driver =
  process.platform === "linux"
    ? require("../app/linux").linux()
    : require("../app/native");
const { inputMethods } = require("../app/controls/gate");
const driverCalls = [];
const wrapped = inputMethods.filter((k) => typeof driver[k] === "function");
assert(wrapped.includes("click"), "The desktop driver has no click to watch");
for (const key of wrapped) {
  const original = driver[key];
  driver[key] = (...args) => {
    driverCalls.push(key);
    return original.apply(driver, args);
  };
}

// A local model made of two fixed answers: click the button, then done. It
// speaks Ollama's API, so the whole path from question to ring is real.
const instruction = "Click Export PDF in the middle of the window.";
const replies = [
  { answer: "", steps: [{ action: "click", x: 500, y: 500, instruction }] },
  { answer: "Done. The PDF is in your Downloads folder.", steps: [] },
];
const asked = [];
const model = http.createServer((req, res) => {
  let body = "";
  req.on("data", (part) => (body += part));
  req.on("end", () => {
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/api/show")
      return res.end(JSON.stringify({ capabilities: ["vision"] }));
    const data = JSON.parse(body || "{}");
    asked.push(data);
    const reply = replies[Math.min(asked.length, replies.length) - 1];
    res.end(
      JSON.stringify({
        message: { role: "assistant", content: JSON.stringify(reply) },
        done: true,
        done_reason: "stop",
      }),
    );
  });
});

// Record every "mark" sent to an overlay window, whichever window it is.
const marks = [];
app.on("web-contents-created", (_, contents) => {
  const send = contents.send.bind(contents);
  contents.send = (channel, ...args) => {
    if (channel === "mark") marks.push(args[0]);
    return send(channel, ...args);
  };
});

require("../app/main");

const find = (name) =>
  BrowserWindow.getAllWindows().find(
    (w) => w.webContents.getURL().endsWith(name) && !w.isDestroyed(),
  );

app
  .whenReady()
  .then(async () => {
    let bar;
    for (let i = 0; i < 200 && !bar; i++) {
      bar = find("/ui/bar.html");
      if (!bar?.isVisible()) bar = undefined;
      if (!bar) await wait(50);
    }
    assert(bar, "The bar window did not open");
    console.log("Bar window opened");

    const run = (code) => bar.webContents.executeJavaScript(code);
    const until = async (code, what) => {
      for (let i = 0; i < 200; i++) {
        if (await run(code)) return;
        await wait(50);
      }
      throw Error(
        "Timed out waiting for " + what + ": " + (await run("document.title")),
      );
    };
    const shot = async (win, name) => {
      const image = await win.webContents.capturePage();
      fs.writeFileSync(path.join(shots, name), image.toPNG());
    };

    const button = (name) =>
      `[...document.querySelectorAll("button")].find((b) => ` +
      `(b.getAttribute("aria-label") || b.textContent).trim() === ${JSON.stringify(name)})`;
    const click = async (name) => {
      await until(`!!${button(name)}`, `the "${name}" button`);
      await run(`${button(name)}.click()`);
    };
    const shows = (text) =>
      `document.body.innerText.includes(${JSON.stringify(text)})`;

    // First start greets a new person, and can be skipped.
    await until(shows("Set up Spotter"), "the first start screen");
    await shot(bar, "first-start.png");
    await click("Skip for now");
    console.log("First start opens and can be skipped");

    // The dial: three positions, and it starts on Show me.
    const dial = `[...document.querySelectorAll('[aria-label="How much should Spotter do"] button')]`;
    await until(`${dial}.length === 3`, "three dial positions");
    assert.deepEqual(await run(`${dial}.map((e) => e.textContent.trim())`), [
      "Show me",
      "Ask me",
      "Do it",
    ]);
    assert.equal(
      await run(
        `${dial}.find((e) => e.getAttribute("aria-pressed") === "true")` +
          `?.textContent.trim()`,
      ),
      "Show me",
    );
    assert.equal(
      await run('sky.invoke("settings").then((p) => p.mode)'),
      "show",
    );
    await shot(bar, "bar-show-me.png");
    // Nothing may be cut off: the window is as wide as the interface.
    const fits = `[...document.querySelectorAll("button, input")].every((e) => {
      const box = e.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth;
    })`;
    assert(await run(fits), "The bar is wider than its window");
    console.log("Dial has three positions and starts on Show me");

    // Settings open and close with their visible buttons.
    await click("Settings");
    await until(shows("Spotter settings"), "settings to open");
    await shot(bar, "bar-settings.png");
    await click("Close settings");
    await until(`!${shows("Spotter settings")}`, "settings to close");
    console.log("Settings open and close");

    // Type into the bar and send, as the person would.
    const ask = (text) =>
      run(`(() => {
        const el = document.getElementById("prompt");
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
          .set.call(el, ${JSON.stringify(text)});
        el.dispatchEvent(new Event("input", { bubbles: true }));
        setTimeout(() => el.form.requestSubmit(), 50);
      })()`);
    const marked = async (match, what) => {
      for (let i = 0; i < 300; i++) {
        const mark = marks.find(match);
        if (mark) return mark;
        await wait(50);
      }
      throw Error(
        `No ${what} reached the overlay. Bar says: ` +
          (await run("document.body.innerText")),
      );
    };

    // A label request draws on the overlay and never touches the desktop.
    await ask("label Hello");
    await marked((m) => m.action === "label" && /Hello/.test(m.text), "label");
    const overlay = find("/ui/overlay.html");
    assert(overlay, "The overlay window did not open");
    await shot(overlay, "overlay-label.png");
    assert.deepEqual(driverCalls, [], "Show me reached the desktop driver");
    console.log('"label Hello" drew on the overlay, no desktop input');

    // The whole job in Show me: question, picture, ring, Next, answer, guide.
    // The picture is this test window, so the real screen is never captured.
    const target = new BrowserWindow({ width: 900, height: 560, show: false });
    await target.loadURL(
      "data:text/html," +
        encodeURIComponent(
          `<body style="margin:0;height:100vh;display:grid;place-items:center;` +
            `background:#f4f1ea"><button style="font:18px sans-serif;` +
            `padding:14px 26px">Export PDF</button></body>`,
        ),
    );
    target.showInactive();
    session.defaultSession.setDisplayMediaRequestHandler((_, callback) =>
      callback({ video: target.webContents.mainFrame }),
    );
    await new Promise((resolve) => model.listen(0, "127.0.0.1", resolve));
    process.env.SPOTTER_OLLAMA_PORT = String(model.address().port);
    await run(
      `sky.invoke("save", { provider: "ollama", model: "smoke-vision", preferences: "", mode: "show" })`,
    );
    marks.length = 0;
    await ask("How do I save this as a PDF?");
    const ring = await marked((m) => m.action === "ring", "ring");
    const middle = { x: ring.x + ring.w / 2, y: ring.y + ring.h / 2 };
    assert(
      Math.abs(middle.x - 500) < 40 && Math.abs(middle.y - 500) < 40,
      "The ring is not on the target: " + JSON.stringify(ring),
    );
    await until(shows(instruction), "the step in the bar");
    await wait(400);
    await shot(overlay, "overlay-ring.png");
    await shot(bar, "bar-step.png");
    assert(await run(fits), "The step is wider than its window");
    assert.equal(
      await run(
        `document.body.innerText.split(${JSON.stringify(instruction)}).length - 1`,
      ),
      1,
      "The step is written more than once",
    );
    console.log("Asked a question, and the ring landed on the button");

    await click("Next");
    await until(shows(replies[1].answer), "the answer after Next");
    assert.equal(asked.length, 2, "The model was asked twice");
    assert(
      asked[0].messages.at(-1).images?.[0]?.length > 1000,
      "The model got no picture",
    );
    await shot(bar, "bar-answer.png");
    assert.deepEqual(driverCalls, [], "Show me reached the desktop driver");
    console.log("Next moved on, and nothing was clicked for the person");

    // The run can be saved as a guide, as one file without scripts.
    const file = path.join(shots, "guide.html");
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
    await run(
      `sky.invoke("saveGuide", { title: "Save as a PDF", includeTyped: false })`,
    );
    const html = fs.readFileSync(file, "utf8");
    assert(html.includes("Save as a PDF") && html.includes(instruction));
    assert(html.includes("data:image/") && html.includes("<rect"));
    assert(!/<script/i.test(html), "The guide contains a script");
    console.log("The run was saved as a guide");

    console.log("Smoke passed");
    app.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
    app.exit(1);
  });
