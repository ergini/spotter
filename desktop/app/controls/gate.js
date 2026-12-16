// Every input Spotter can send to another app passes through the desktop
// driver's methods listed here. The gate fails closed: an input runs only
// while the mode is exactly "ask" or "do". Any other value, including "show"
// and anything unexpected, refuses it before the driver is touched.
const inputMethods = ["move", "click", "scroll", "press", "type", "paste"];
const allowedModes = ["ask", "do"];

// Each dial action that sends input, mapped to the driver method it uses.
const methodFor = {
  click: "click",
  double_click: "click",
  right_click: "click",
  scroll: "scroll",
  press: "press",
  type: "type",
  move: "move",
};

// Returns an object that behaves like the driver for everything except the
// input methods. Those throw unless mode() is "ask" or "do".
function inputGate(driver, mode) {
  const gate = Object.create(driver);
  const refuse = () => {
    if (!allowedModes.includes(mode()))
      throw Error(
        "Show me never sends input to another app. The person does this step.",
      );
  };
  for (const name of inputMethods) {
    if (typeof driver[name] !== "function") continue;
    gate[name] = (...args) => {
      refuse();
      return driver[name](...args);
    };
  }
  // Send one dial action through the gate. Used for every input a step sends.
  gate.send = (action, ...args) => {
    const name = methodFor[action];
    if (!name) throw Error("Not an input action: " + action);
    refuse();
    return gate[name](...args);
  };
  return gate;
}

module.exports = { inputGate, inputMethods, methodFor };
