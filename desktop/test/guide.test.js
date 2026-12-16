const test = require("node:test");
const assert = require("node:assert/strict");
const { guideHtml, escape, ringBox } = require("../app/guide");

// A 1x1 PNG, made up for the tests.
const picture =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const step = (overrides = {}) => ({
  instruction: "Click Save",
  picture,
  target: { x: 100, y: 200, w: 300, h: 50 },
  app: "Notes",
  typed: "",
  ...overrides,
});

test("every string from a run is escaped and no script is emitted", () => {
  const html = guideHtml({
    title: '<img src=x onerror="alert(1)"> & "quotes"',
    date: "2026-12-16",
    steps: [
      step({
        instruction: "<script>alert('x')</script> & Save",
        app: '<b>"app"</b>',
      }),
    ],
  });
  assert.equal(html.includes("<script"), false);
  assert.equal(html.includes("<img src=x"), false);
  assert.ok(
    html.includes(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &quot;quotes&quot;",
    ),
  );
  assert.ok(
    html.includes("&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt; &amp; Save"),
  );
  assert.ok(html.includes("&lt;b&gt;&quot;app&quot;&lt;/b&gt;"));
});

test("typed text stays hidden unless includeTyped is on, also inside the instruction", () => {
  const secret = "hunter2-correct-horse";
  const steps = [
    step({
      instruction: "Type " + secret + " in the search box",
      typed: secret,
    }),
  ];
  const hidden = guideHtml({ title: "t", steps });
  assert.equal(hidden.includes(secret), false);
  assert.ok(hidden.includes("Type your text here"));
  assert.ok(hidden.includes("Type ... in the search box"));
  const shown = guideHtml({ title: "t", steps, includeTyped: true });
  assert.ok(shown.includes(secret));
  assert.equal(shown.includes("Type your text here"), false);
});

test("zero steps produce a page that says so, with no picture", () => {
  const html = guideHtml({ title: "Empty", steps: [] });
  assert.ok(html.includes("No steps in this guide yet."));
  assert.equal(html.includes("<img"), false);
  assert.equal(html.includes("<ol"), false);
  const missing = guideHtml({ title: "Empty", steps: undefined });
  assert.ok(missing.includes("No steps in this guide yet."));
});

test("a step without a usable picture says so instead of breaking the page", () => {
  for (const bad of [
    null,
    undefined,
    "",
    "javascript:alert(1)",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "https://example.com/a.png",
    'data:image/png;base64,AAA" onload="x',
  ]) {
    const html = guideHtml({ title: "t", steps: [step({ picture: bad })] });
    assert.ok(html.includes("No picture for this step."), String(bad));
    assert.equal(html.includes("<img"), false, String(bad));
    assert.equal(html.includes("javascript:"), false);
  }
});

test("the ring is drawn over the picture in thousandths, and a bad target is left out", () => {
  const html = guideHtml({ title: "t", steps: [step()] });
  assert.ok(html.includes('<rect x="100" y="200" width="300" height="50"'));
  assert.ok(html.includes('viewBox="0 0 1000 1000"'));
  for (const target of [
    null,
    { x: 900, y: 0, w: 200, h: 10 },
    { x: -1, y: 0, w: 5, h: 5 },
    { x: 1, y: 1, w: 0, h: 5 },
    { x: "1", y: 1, w: 5, h: 5 },
  ]) {
    const page = guideHtml({ title: "t", steps: [step({ target })] });
    assert.equal(page.includes("<rect"), false, JSON.stringify(target));
    assert.ok(page.includes("<img"), "picture still shown");
  }
  assert.equal(ringBox({ x: 1, y: 1, w: 3, h: 3, extra: true }).w, 3);
});

test("the page is A4, has light and dark styles, and the footer credits Ergini", () => {
  const html = guideHtml({ title: "t", steps: [step()] });
  assert.ok(html.includes("size: A4"));
  assert.ok(html.includes("prefers-color-scheme: dark"));
  assert.ok(html.includes("Made with Spotter, by Ergini"));
  assert.ok(html.includes('href="https://ergini.com/spotter"'));
  assert.equal(
    /<(link|script)\b/.test(html),
    false,
    "no external assets or scripts",
  );
});

test("escape covers the five characters that matter", () => {
  assert.equal(escape(`&<>"'`), "&amp;&lt;&gt;&quot;&#39;");
  assert.equal(escape(undefined), "");
});
