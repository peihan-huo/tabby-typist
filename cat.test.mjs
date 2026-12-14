import assert from "node:assert/strict";
import test from "node:test";
import { createClackTabby, deskLayout, setCoat } from "./cat.js";

// Run the real frame loop against a clock and a recording Canvas context.
function setup(t) {
  let time = 0;
  let frame;
  const paints = [];
  const layers = [];
  const gradient = { addColorStop() {} };
  const makeCanvas = () => {
    const canvas = { clientWidth: 440, clientHeight: 392, setAttribute() {} };
    const ctx = new Proxy({
      clearRect() { paints.push({}); },
      translate(x) { paints.at(-1).headX ??= x; },
      drawImage(strip) { paints.at(-1).keyboard = strip; },
      fillText() { canvas.labels = (canvas.labels ?? 0) + 1; },
      createLinearGradient() { return gradient; },
      createRadialGradient() { return gradient; },
    }, { get: (obj, key) => obj[key] ?? (() => {}) });
    canvas.getContext = () => ctx;
    layers.push(canvas);
    return canvas;
  };
  const clock = t.mock.method(performance, "now", () => time);
  globalThis.document = { createElement: makeCanvas };
  globalThis.window = {
    requestAnimationFrame(fn) { frame = fn; return 1; },
    cancelAnimationFrame() { frame = null; },
  };
  const cat = createClackTabby();
  t.after(() => {
    cat.destroy();
    clock.mock.restore();
    delete globalThis.document;
    delete globalThis.window;
  });
  function tick(count = 1) {
    for (let i = 0; i < count; ++i) {
      time += 1000 / 60;
      frame(time);
    }
    return paints.at(-1);
  }
  return { cat, paints, layers, tick };
}

for (const mirrored of [false, true]) {
  test(`petting keeps the mouse lean (mirrored=${mirrored})`, (t) => {
    const { cat, tick } = setup(t);
    cat.setMirrored(mirrored);
    const { hipX } = deskLayout(mirrored);
    const sign = mirrored ? 1 : -1;
    tick();
    cat.chaseCursor(hipX, 104);
    cat.useMouse(0.5, 0.5);
    assert.ok(cat.isPetted());
    const lean = () => (tick().headX - hipX) * sign;
    const start = lean();
    assert.ok(start > 0 && start < 28);
    tick(22);
    assert.ok(cat.isPetted());
    assert.ok(Math.abs(lean() - 28) < 0.2);
    tick(65);
    assert.ok(Math.abs(lean()) < 0.1);
  });
}

test("a move during typing takes over after the keystroke", (t) => {
  const { cat, tick } = setup(t);
  cat.pressKey("a");
  cat.useMouse(0, 0.5);
  const hip = deskLayout().hipX;
  assert.ok(tick(10).headX >= hip - 20);
  assert.ok(Math.abs(tick(27).headX - (hip - 32)) < 0.2);
  cat.setMirrored(true);
  assert.equal(tick().headX, deskLayout(true).hipX);
});

test("idle paints slow down but input, coat changes and waking paint promptly", (t) => {
  const { cat, paints, tick } = setup(t);
  tick(30);
  const start = paints.length;
  tick(60);
  assert.equal(paints.length - start, 15);
  cat.useMouse(0.25, 0.5, "left");
  tick(20);
  assert.equal(paints.length - start, 35);
  cat.nap();
  assert.ok(cat.isNapping());
  tick(100);
  const asleep = paints.length;
  cat.wake();
  tick();
  assert.equal(paints.length, asleep + 1);
  assert.ok(!cat.isNapping());
  setCoat("orange");
  tick(6);
  assert.equal(paints.length, asleep + 7);
  setCoat("grey", false);
});

test("only resting keys are cached and layout changes rebuild the strip", (t) => {
  const { cat, layers, tick } = setup(t);
  const first = tick().keyboard;
  assert.ok(first.labels > 0);
  assert.equal(tick(5).keyboard, first);
  cat.pressKey("b");
  assert.equal(tick().keyboard, undefined);
  assert.ok(cat.el.labels > 0);
  assert.equal(tick(18).keyboard, first);
  cat.setMirrored(true);
  const flipped = tick().keyboard;
  assert.notEqual(flipped, first);
  window.devicePixelRatio = 2;
  assert.equal(tick().keyboard.width, 880);
  assert.equal(layers.length, 4);
});
