const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const source = readFileSync(join(__dirname, "portfolio-bridge.js"), "utf8");

function loadBridge({ embedded = true, optedIn = true, ready = true } = {}) {
  const listeners = {};
  const events = [];
  const sent = [];
  const parent = { postMessage: (message, origin) => sent.push({ message, origin }) };
  const window = {
    parent,
    addEventListener: (type, listener) => { listeners[type] = listener; },
  };
  if (!embedded) window.parent = window;
  const document = {
    body: { classList: { add: () => {} } },
    addEventListener: () => {},
    dispatchEvent: (event) => events.push(event),
  };
  class KeyboardEvent { constructor(type, options) { Object.assign(this, options, { type }); } }
  vm.runInNewContext(source, {
    window, document, KeyboardEvent, URL, URLSearchParams, console, setTimeout, clearTimeout,
    location: { search: optedIn ? "?portfolio=1" : "" },
  });
  if (ready) window.portfolioBridge.markReady();
  function message(data, origin = "https://cheriseba.github.io", from = parent) {
    listeners.message?.({ source: from, origin, data: { channel: "wahlkneipe:portfolio:v1", ...data } });
  }
  return { window, listeners, events, sent, message };
}

test("standalone operation and non-opted-in embedding install no remote controls", () => {
  for (const options of [{ embedded: false }, { optedIn: false }]) {
    const bridge = loadBridge(options);
    bridge.message({ type: "connect" });
    assert.equal(bridge.window.portfolioBridge.active, false);
    assert.deepEqual(Object.keys(bridge.listeners), []);
    assert.deepEqual(bridge.events, []);
  }
});

test("only the approved parent can connect; commands preserve press/release without chords", () => {
  const bridge = loadBridge();
  for (const origin of ["null", "https://example.com", "http://localhost.evil.test"]) bridge.message({ type: "connect" }, origin);
  bridge.message({ type: "connect" }, "https://cheriseba.github.io", {});
  assert.equal(bridge.window.portfolioBridge.active, false);
  bridge.message({ type: "connect" });
  assert.equal(bridge.window.portfolioBridge.active, true);
  assert.equal(bridge.sent[0].origin, "https://cheriseba.github.io");
  bridge.message({ type: "input", command: "shutdown", phase: "down" });
  bridge.message({ type: "input", command: "constructor", phase: "down" });
  bridge.message({ type: "input", command: "ja", phase: "down" }, "https://example.com");
  assert.equal(bridge.events.length, 0);
  bridge.message({ type: "input", command: "ja", phase: "down" });
  bridge.message({ type: "input", command: "ja", phase: "down" });
  bridge.message({ type: "input", command: "nein", phase: "down" });
  bridge.message({ type: "release" });
  assert.deepEqual(bridge.events.map(({ type, key }) => [type, key]), [
    ["keydown", "q"], ["keyup", "q"], ["keydown", "Enter"], ["keyup", "Enter"],
  ]);
});

test("blur releases held help and loopback development origins can connect", () => {
  const bridge = loadBridge();
  bridge.message({ type: "connect" }, "http://127.0.0.1:4173");
  bridge.message({ type: "input", command: "help", phase: "down" }, "http://127.0.0.1:4173");
  bridge.listeners.blur();
  assert.deepEqual(bridge.events.map(({ type, key }) => [type, key]), [["keydown", "p"], ["keyup", "p"]]);
});

test("the bridge waits for loaded game data before acknowledging controls", () => {
  const bridge = loadBridge({ ready: false });
  bridge.message({ type: "connect" });
  bridge.message({ type: "input", command: "ja", phase: "down" });
  assert.equal(bridge.window.portfolioBridge.active, false);
  assert.equal(bridge.sent.length, 0);
  assert.equal(bridge.events.length, 0);
  bridge.window.portfolioBridge.markReady();
  assert.equal(bridge.sent[0].message.type, "ready");
});

test("accepted answers notify only a connected opt-in parent", () => {
  const standalone = loadBridge({ embedded: false });
  standalone.window.portfolioBridge.answerAccepted();
  assert.equal(standalone.sent.length, 0);
  const bridge = loadBridge();
  bridge.window.portfolioBridge.answerAccepted();
  assert.equal(bridge.sent.length, 0);
  bridge.message({ type: "connect" });
  bridge.window.portfolioBridge.answerAccepted();
  assert.equal(bridge.sent[1].message.type, "answer");
});
