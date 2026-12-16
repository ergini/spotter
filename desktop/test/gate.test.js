const test = require("node:test");
const assert = require("node:assert/strict");
const { inputGate, inputMethods, methodFor } = require("../app/controls/gate");
const { inputActions } = require("../app/controls/dial");

// A driver whose input methods fail the test if the gate ever lets one through.
function tripwire() {
  const calls = [];
  const driver = {
    hypr: false,
    gnome: false,
    active: () => ({ title: "Notes" }),
    cursor: () => ({ x: 1, y: 2 }),
  };
  for (const name of inputMethods)
    driver[name] = (...args) => {
      calls.push([name, args]);
      throw Error("driver." + name + " was called");
    };
  return { driver, calls };
}

test("show mode refuses every input action directly, before the driver is touched", () => {
  const { driver, calls } = tripwire();
  const gate = inputGate(driver, () => "show");
  for (const action of inputActions)
    assert.throws(
      () => gate.send(action, { x: 1, y: 2 }, "left", 1, "text", -200),
      /Show me never sends input/,
      action,
    );
  for (const name of inputMethods)
    assert.throws(
      () => gate[name]({ x: 1 }, "left", 1),
      /Show me never sends input/,
      name,
    );
  assert.deepEqual(calls, []);
});

test("every input action maps to a gated driver method", () => {
  for (const action of inputActions) assert.ok(methodFor[action], action);
  assert.equal(Object.keys(methodFor).length, inputActions.length);
});

test("the gate fails closed on any mode other than ask or do", () => {
  for (const mode of [
    undefined,
    null,
    "",
    "bogus",
    "all",
    "clicks",
    "never",
    "SHOW",
  ]) {
    const { driver, calls } = tripwire();
    const gate = inputGate(driver, () => mode);
    assert.throws(
      () => gate.click({ x: 1 }),
      /Show me never sends input/,
      String(mode),
    );
    assert.throws(
      () => gate.send("type", "x"),
      /Show me never sends input/,
      String(mode),
    );
    assert.deepEqual(calls, []);
  }
});

test("show mode still reads the desktop through the gate", () => {
  const { driver } = tripwire();
  const gate = inputGate(driver, () => "show");
  assert.deepEqual(gate.active(), { title: "Notes" });
  assert.deepEqual(gate.cursor(), { x: 1, y: 2 });
  assert.equal(gate.hypr, false);
});

test("ask and do pass each input through to the driver, once", () => {
  for (const mode of ["ask", "do"]) {
    const seen = [];
    const driver = {};
    for (const name of inputMethods)
      driver[name] = (...args) => {
        seen.push([name, args]);
        return name;
      };
    const gate = inputGate(driver, () => mode);
    for (const name of inputMethods)
      assert.equal(gate[name](1), name, mode + " " + name);
    assert.equal(seen.length, inputMethods.length, mode);
    assert.equal(gate.send("double_click", 7), "click");
  }
});

test("the gate reads the mode at each call, so a change to show takes effect at once", () => {
  let mode = "do";
  const driver = { click: () => "clicked" };
  const gate = inputGate(driver, () => mode);
  assert.equal(gate.click(), "clicked");
  mode = "show";
  assert.throws(() => gate.click(), /Show me never sends input/);
});
