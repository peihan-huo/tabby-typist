// Tabby Typist: a cat at a keyboard and mouse, drawn with Canvas 2D.
//
//   const cat = createClackTabby();      // a <canvas> in cat.el
//   cat.pressKey("a");                   // type a key
//   cat.useMouse(0.5, 0.5, "left");      // slide/click the desk mouse (x, y in 0..1)
//   cat.chaseCursor(120, 140);           // follow cursor anywhere on screen with its eyes
//   setCoat("orange");                   // "grey" | "orange" | "black" (confrontation handover)
//   setMirrored(true);                   // false = Standard (default), true = Mirror My Hands
//   setShowKeyLabels(false);             // hide the letters in the key bubbles
//
// The cat's look follows Clack-Clack (github.com/Chingyim/Clack-Clack).

// A procedural Canvas 2D cat companion in the style of Clack-Clack: a sitting
// cat behind a mechanical keyboard and mouse that types the agent's keys,
// reaches for the mouse on clicks, follows its target with its eyes, and
// comes in several coats (grey tabby by default) chosen with `coatPicker`.
/** High-level mode for an agent beat. */
export function petMode(b) {
  if (b.error || b.ok === false) return "error";
  if (b.name === "done") return "done";
  if (b.name !== "computer") return "idle";
  switch (b.input.action) {
    case "type":
    case "key":
      return "type";
    case "left_click":
    case "right_click":
    case "middle_click":
    case "double_click":
    case "triple_click":
    case "left_click_drag":
    case "scroll":
      return "click";
    case "mouse_move":
      return "move";
    default:
      return "idle";
  }
}
/** High-level mode for a live rollout poll row. */
export function livePetMode(r) {
  if (r.status === "failed") return "error";
  if (r.status === "completed") return "done";
  const m = /step \d+ (\S+)/.exec(r.note.trim());
  const action = m?.[1] ?? "";
  if (action === "type" || action === "key") return "type";
  if (action.includes("click") || action === "scroll") return "click";
  if (action === "mouse_move") return "move";
  return "idle";
}
const LOGICAL_W = 440;
const LOGICAL_H = 392;
const DEFAULT_HIP_X = 236;
const BASE_Y = 302;
const MOUSE_BASE_Y = 329;
const KB_TOP_Y = 311;
const KB_BOT_Y = 363;

/** Dual-orientation desk geometry:
 *  - `mirrored = false` ("Standard", default): cat-perspective keyboard on the right, mouse on the left.
 *  - `mirrored = true` ("Mirror My Hands"): human-perspective keyboard on the left (left-hand keys -> left paw,
 *    right-hand keys -> right paw) and wireless mouse on the right. */
export function deskLayout(mirrored = false) {
  if (mirrored) {
    return {
      hipX: 204,
      tailDir: -1,
      mouseBaseX: 368,
      mouseTilt: -0.28,
      leftClickX: -24,
      rightClickX: 0,
      kbTopL: 44,
      kbTopR: 306,
      kbBotL: 28,
      kbBotR: 322,
      restPawL: { x: 181, y: 308 },
      restPawR: { x: 235, y: 308 },
      sleepPawLX: 192,
      sleepPawRX: 226,
      sleepShLX: 190,
      sleepShRX: 230,
      bubbleLX: 128,
      bubbleLSpan: 36,
      bubbleLVX: -18,
      bubbleRX: 246,
      bubbleRSpan: 26,
      bubbleRVX: 10,
      splitX: 165,
    };
  }
  return {
    hipX: DEFAULT_HIP_X,
    tailDir: 1,
    mouseBaseX: 72,
    mouseTilt: 0.28,
    leftClickX: 0,
    rightClickX: -24,
    kbTopL: 134,
    kbTopR: 396,
    kbBotL: 118,
    kbBotR: 412,
    restPawL: { x: 205, y: 308 },
    restPawR: { x: 259, y: 308 },
    sleepPawLX: 214,
    sleepPawRX: 248,
    sleepShLX: 210,
    sleepShRX: 250,
    bubbleLX: 194,
    bubbleLSpan: 26,
    bubbleLVX: -10,
    bubbleRX: 312,
    bubbleRSpan: 36,
    bubbleRVX: 18,
    splitX: 275,
  };
}

function rowSpan(layout, t) {
  const y = KB_TOP_Y + (KB_BOT_Y - KB_TOP_Y) * t;
  const l = layout.kbTopL + (layout.kbBotL - layout.kbTopL) * t;
  const r = layout.kbTopR + (layout.kbBotR - layout.kbTopR) * t;
  return [l, r, y];
}

const RAW_ROWS = [
  // Row 0 (closest to cat): arrows, modifiers + wide spacebar (cat's perspective)
  [
    { id: "left", label: "←", w: 1.1, kind: "mod", hand: "R" },
    { id: "up", label: "↑", w: 1.1, kind: "mod", hand: "R" },
    { id: "right", label: "→", w: 1.1, kind: "mod", hand: "R" },
    { id: "ralt", label: "⌥", w: 1.2, kind: "mod", hand: "R" },
    { id: "rcmd", label: "⌘", w: 1.3, kind: "mod", hand: "R" },
    { id: "space", label: "␣", w: 5.6, kind: "alpha", hand: "space" },
    { id: "cmd", label: "⌘", w: 1.3, kind: "mod", hand: "L" },
    { id: "alt", label: "⌥", w: 1.2, kind: "mod", hand: "L" },
    { id: "ctrl", label: "ctrl", w: 1.3, kind: "mod", hand: "L" },
  ],
  // Row 1: Shift + /..Z
  [
    { id: "rshift", label: "⇧", w: 2.2, kind: "mod", hand: "R" },
    { id: "/", label: "/", w: 1, hand: "R" },
    { id: ".", label: ".", w: 1, hand: "R" },
    { id: ",", label: ",", w: 1, hand: "R" },
    { id: "m", label: "M", w: 1, hand: "R" },
    { id: "n", label: "N", w: 1, hand: "R" },
    { id: "b", label: "B", w: 1, hand: "L" },
    { id: "v", label: "V", w: 1, hand: "L" },
    { id: "c", label: "C", w: 1, hand: "L" },
    { id: "x", label: "X", w: 1, hand: "L" },
    { id: "z", label: "Z", w: 1, hand: "L" },
    { id: "shift", label: "⇧", w: 2.0, kind: "mod", hand: "L" },
  ],
  // Row 2: Amber Enter + home row
  [
    { id: "enter", label: "⏎", w: 2.2, kind: "accent", hand: "R" },
    { id: "'", label: "'", w: 1, hand: "R" },
    { id: ";", label: ";", w: 1, hand: "R" },
    { id: "l", label: "L", w: 1, hand: "R" },
    { id: "k", label: "K", w: 1, hand: "R" },
    { id: "j", label: "J", w: 1, hand: "R" },
    { id: "h", label: "H", w: 1, hand: "R" },
    { id: "g", label: "G", w: 1, hand: "L" },
    { id: "f", label: "F", w: 1, hand: "L" },
    { id: "d", label: "D", w: 1, hand: "L" },
    { id: "s", label: "S", w: 1, hand: "L" },
    { id: "a", label: "A", w: 1, hand: "L" },
    { id: "caps", label: "⇪", w: 1.7, kind: "mod", hand: "L" },
  ],
  // Row 3: QWERTY row
  [
    { id: "\\", label: "\\", w: 1.4, kind: "mod", hand: "R" },
    { id: "]", label: "]", w: 1, hand: "R" },
    { id: "[", label: "[", w: 1, hand: "R" },
    { id: "p", label: "P", w: 1, hand: "R" },
    { id: "o", label: "O", w: 1, hand: "R" },
    { id: "i", label: "I", w: 1, hand: "R" },
    { id: "u", label: "U", w: 1, hand: "R" },
    { id: "y", label: "Y", w: 1, hand: "R" },
    { id: "t", label: "T", w: 1, hand: "L" },
    { id: "r", label: "R", w: 1, hand: "L" },
    { id: "e", label: "E", w: 1, hand: "L" },
    { id: "w", label: "W", w: 1, hand: "L" },
    { id: "q", label: "Q", w: 1, hand: "L" },
    { id: "tab", label: "⇥", w: 1.5, kind: "mod", hand: "L" },
  ],
  // Row 4 (front edge): Backspace + 0..1 + Amber Esc
  [
    { id: "backspace", label: "⌫", w: 1.8, kind: "mod", hand: "R" },
    { id: "=", label: "=", w: 1, hand: "R" },
    { id: "-", label: "-", w: 1, hand: "R" },
    { id: "0", label: "0", w: 1, hand: "R" },
    { id: "9", label: "9", w: 1, hand: "R" },
    { id: "8", label: "8", w: 1, hand: "R" },
    { id: "7", label: "7", w: 1, hand: "R" },
    { id: "6", label: "6", w: 1, hand: "R" },
    { id: "5", label: "5", w: 1, hand: "L" },
    { id: "4", label: "4", w: 1, hand: "L" },
    { id: "3", label: "3", w: 1, hand: "L" },
    { id: "2", label: "2", w: 1, hand: "L" },
    { id: "1", label: "1", w: 1, hand: "L" },
    { id: "esc", label: "esc", w: 1.3, kind: "accent", hand: "L" },
  ],
];

const MIRRORED_ROW_0 = [
  { id: "ctrl", label: "ctrl", w: 1.3, kind: "mod", hand: "L" },
  { id: "alt", label: "⌥", w: 1.2, kind: "mod", hand: "L" },
  { id: "cmd", label: "⌘", w: 1.3, kind: "mod", hand: "L" },
  { id: "space", label: "␣", w: 5.6, kind: "alpha", hand: "space" },
  { id: "rcmd", label: "⌘", w: 1.3, kind: "mod", hand: "R" },
  { id: "ralt", label: "⌥", w: 1.2, kind: "mod", hand: "R" },
  { id: "left", label: "←", w: 1.1, kind: "mod", hand: "R" },
  { id: "up", label: "↑", w: 1.1, kind: "mod", hand: "R" },
  { id: "right", label: "→", w: 1.1, kind: "mod", hand: "R" },
];

function buildKeycaps(mirrored = false) {
  const layout = deskLayout(mirrored);
  const keycaps = [];
  const keyMap = new Map();
  RAW_ROWS.forEach((raw, rIdx) => {
    const row = mirrored
      ? rIdx === 0
        ? MIRRORED_ROW_0
        : [...raw].reverse()
      : raw;
    const total = row.reduce((acc, k) => acc + k.w, 0);
    const tMid = (rIdx + 0.5) / RAW_ROWS.length;
    const [l, r, cy] = rowSpan(layout, tMid);
    let cur = 0;
    for (const k of row) {
      const u0 = cur / total;
      const u1 = (cur + k.w) / total;
      cur += k.w;
      const cx = l + (r - l) * ((u0 + u1) * 0.5);
      const cap = {
        id: k.id,
        label: k.label,
        row: rIdx,
        u0,
        u1,
        kind: k.kind ?? "alpha",
        hand: k.hand,
        cx,
        cy,
      };
      keycaps.push(cap);
      keyMap.set(k.id, cap);
    }
  });
  return { keycaps, keyMap };
}

const STANDARD_KEYS = buildKeycaps(false);
const MIRRORED_KEYS = buildKeycaps(true);
export const KEYCAPS = STANDARD_KEYS.keycaps;

/** The keycap with this id; ids come from RAW_ROWS above. */
function key(id, keyMap = STANDARD_KEYS.keyMap) {
  const cap = keyMap.get(id);
  if (!cap) throw new Error(`no keycap ${id}`);
  return cap;
}
const SHIFTED = {
  "!": "1",
  "@": "2",
  "#": "3",
  $: "4",
  "%": "5",
  "^": "6",
  "&": "7",
  "*": "8",
  "(": "9",
  ")": "0",
  _: "-",
  "+": "=",
  "{": "[",
  "}": "]",
  "|": "\\",
  ":": ";",
  '"': "'",
  "<": ",",
  ">": ".",
  "?": "/",
};
/** Maps a typed character or key combo token to a KeyCap on the keyboard. */
export function keyForToken(token, keyMap = STANDARD_KEYS.keyMap) {
  const t = token.trim().toLowerCase();
  if (!t || t === " " || t === "space") return key("space", keyMap);
  if (t === "return" || t === "enter" || t === "\n") return key("enter", keyMap);
  if (t === "escape" || t === "esc") return key("esc", keyMap);
  if (t === "tab" || t === "\t") return key("tab", keyMap);
  if (t === "backspace" || t === "delete") return key("backspace", keyMap);
  if (t === "caps" || t === "capslock") return key("caps", keyMap);
  if (t === "rshift" || t === "shiftright") return key("rshift", keyMap);
  if (t.includes("shift")) return key("shift", keyMap);
  if (t === "rcmd" || t === "metaright" || t === "osright")
    return key("rcmd", keyMap);
  if (
    t === "ralt" ||
    t === "altright" ||
    t === "rctrl" ||
    t === "controlright"
  )
    return key("ralt", keyMap);
  if (t.includes("ctrl") || t.includes("control")) return key("ctrl", keyMap);
  if (t === "alt" || t === "altleft" || t === "option") return key("alt", keyMap);
  if (
    t.includes("alt") ||
    t.includes("meta") ||
    t.includes("super") ||
    t.includes("cmd")
  )
    return key("cmd", keyMap);
  if (t.includes("left")) return key("left", keyMap);
  if (t.includes("right")) return key("right", keyMap);
  if (t.includes("up") || t.includes("down")) return key("up", keyMap);
  const mapped = SHIFTED[t] ?? t[0];
  return keyMap.get(mapped) ?? key("f", keyMap);
}
/** Sequence of KeyCaps to strike for a typing or key-combo action. */
export function keysForInput(input, keyMap = STANDARD_KEYS.keyMap) {
  const raw = input.text ?? "";
  if (input.action === "key") {
    const parts = raw.split("+").filter(Boolean);
    return parts.length
      ? parts.map((p) => keyForToken(p, keyMap))
      : [key("enter", keyMap)];
  }
  const chars = [...raw.slice(0, 18)];
  return chars.length
    ? chars.map((p) => keyForToken(p, keyMap))
    : [key("f", keyMap), key("j", keyMap)];
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function smoothstep(a, b, v) {
  const u = clamp((v - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
// ------------------------------------------------------------------ Handover & Idle Nap Timelines
/** Total duration (ms) of the Clack-Clack cat confrontation handover sequence. */
export const HANDOVER_MS = 4600;
/** Default idle period (ms) before the cat curls down for a nap. */
export const DEFAULT_NAP_MS = 18_000;
const DROWSY_LEAD_MS = 4500;
const MEET_X = 220;
const FOREHEAD_REACH = 99;
/** Startled piloerection curve: shoots quickly to a ~9.5% poof overshoot, then settles to 1.0. */
function poofWave(t0, t1, t) {
  const u = clamp((t - t0) / (t1 - t0), 0, 1);
  return smoothstep(0, 0.72, u) * 1.1 - smoothstep(0.68, 1, u) * 0.1;
}
/** Pure continuous timeline pose for the coat-switch confrontation at `elapsedMs`. */
export function handoverPose(elapsedMs, hipX = DEFAULT_HIP_X) {
  if (elapsedMs < 0 || elapsedMs >= HANDOVER_MS) return null;
  const t = elapsedMs / 1000;
  const leftStandX = MEET_X - FOREHEAD_REACH;
  const rightStandX = MEET_X + FOREHEAD_REACH;
  // Phase 1 (0.00s..1.05s): New cat strolls in with curious round eyes; seated cat notices & stares.
  if (t < 1.05) {
    const u = t / 1.05;
    const easeOut = 1 - Math.pow(1 - u, 1.45);
    const look = smoothstep(0.38, 0.96, t);
    const pauseAmp = 1 - smoothstep(0.88, 1.05, t) * 0.65;
    return {
      phase: "walk-in",
      arch: 0,
      incoming: {
        visible: true,
        x: lerp(-124, 96, easeOut),
        stand: 1,
        facing: 1,
        headFacing: 1,
        arch: 0,
        fluff: 0,
        tailFluff: 0,
        scowl: 0,
        settleY: 0,
        walkAmp: pauseAmp,
        walkPhase: t * 11.5,
      },
      outgoing: {
        visible: true,
        x: hipX,
        stand: 0,
        facing: -0.14 * look,
        headFacing: -0.58 * look,
        arch: 0,
        fluff: 0,
        tailFluff: 0,
        scowl: 0,
        settleY: 0,
        walkAmp: 0,
        walkPhase: 0,
      },
    };
  }
  // Phase 2 (1.05s..2.95s): Defender rises & backs right; piloerection ripples from scruff to tail.
  if (t < 2.95) {
    const rise = smoothstep(1.05, 1.56, t);
    const outHead = smoothstep(1.05, 1.44, t);
    const inStep = smoothstep(1.08, 1.58, t);
    const arch = smoothstep(1.22, 1.62, t);
    const fluff = poofWave(1.18, 1.58, t);
    const tailFluff = poofWave(1.25, 1.66, t);
    const scowl = smoothstep(1.28, 1.64, t);
    // Asymmetric feline push-and-resist tension during the forehead standoff.
    const standT = Math.max(0, t - 1.62);
    const surge =
      (Math.sin(standT * 4.8) * 2.4 + Math.sin(standT * 11.2) * 0.7) *
      smoothstep(1.62, 1.82, t) *
      (1 - smoothstep(2.75, 2.95, t));
    // Subtle crouch anticipation as the seated cat pushes off to stand.
    const crouchY = Math.sin(clamp((t - 1.05) / 0.24, 0, 1) * Math.PI) * 3.5;
    return {
      phase: "confront",
      arch,
      incoming: {
        visible: true,
        x: lerp(96, leftStandX, inStep) + surge,
        stand: 1,
        facing: 1,
        headFacing: 1,
        arch,
        fluff,
        tailFluff,
        scowl,
        settleY: 0,
        walkAmp: (1 - inStep) * 0.45,
        walkPhase: 1.05 * 11.5 + (t - 1.05) * 9.5,
      },
      outgoing: {
        visible: true,
        x: lerp(hipX, rightStandX, rise) + surge,
        stand: rise,
        facing: lerp(-0.14, -1, rise),
        headFacing: lerp(-0.58, -1, outHead),
        arch,
        fluff,
        tailFluff,
        scowl,
        settleY: crouchY,
        walkAmp: Math.sin(rise * Math.PI) * 0.5,
        walkPhase: (t - 1.05) * 11,
      },
    };
  }
  // Phase 3 (2.95s..4.02s): Defender yields FIRST; piloerected fur & bottlebrush tail smooth down
  // more gradually than the spine un-arching (just like real arrector pili relaxation).
  if (t < 4.02) {
    const outArch = 1 - smoothstep(2.95, 3.24, t);
    const outFluff = 1 - smoothstep(2.98, 3.64, t);
    const outTailFluff = 1 - smoothstep(3.02, 3.78, t);
    const outScowl = 1 - smoothstep(2.95, 3.16, t);
    const outHeadTurn = smoothstep(3.0, 3.34, t);
    const outBodyTurn = smoothstep(3.08, 3.44, t);
    const exitP = smoothstep(3.2, 3.96, t);
    const inArch = 1 - smoothstep(3.32, 3.66, t);
    const inFluff = 1 - smoothstep(3.35, 3.94, t);
    const inTailFluff = 1 - smoothstep(3.38, 4.01, t);
    const inScowl = 1 - smoothstep(3.3, 3.58, t);
    const inWalkP = smoothstep(3.42, 4.02, t);
    return {
      phase: "exit",
      arch: Math.max(inArch, outArch),
      incoming: {
        visible: true,
        x: lerp(leftStandX, hipX, inWalkP),
        stand: 1,
        facing: 1,
        headFacing: 1,
        arch: inArch,
        fluff: inFluff,
        tailFluff: inTailFluff,
        scowl: inScowl,
        settleY: 0,
        walkAmp: Math.sin(inWalkP * Math.PI) * 0.9,
        walkPhase: (t - 3.42) * 11.5,
      },
      outgoing: {
        visible: exitP < 0.999,
        x: lerp(rightStandX, LOGICAL_W + 136, Math.pow(exitP, 1.15)),
        stand: 1,
        facing: lerp(-1, 1, outBodyTurn),
        headFacing: lerp(-1, 1, outHeadTurn),
        arch: outArch,
        fluff: outFluff,
        tailFluff: outTailFluff,
        scowl: outScowl,
        settleY: 0,
        walkAmp: smoothstep(3.16, 3.34, t),
        walkPhase: (t - 3.16) * 13.5,
      },
    };
  }
  // Phase 4 (4.02s..4.60s): Winner rotates frontward and lowers haunches with a soft settle cushion.
  const endS = HANDOVER_MS / 1000;
  const headSit = smoothstep(3.96, 4.42, t);
  const bodySit = smoothstep(4.02, endS - 0.04, t);
  const cushion =
    t > endS - 0.18
      ? Math.sin(((t - (endS - 0.18)) / 0.18) * Math.PI) * 2.2
      : 0;
  return {
    phase: "settle",
    arch: 0,
    incoming: {
      visible: true,
      x: hipX,
      stand: 1 - bodySit,
      facing: 1 - bodySit,
      headFacing: 1 - headSit,
      arch: 0,
      fluff: 0,
      tailFluff: 0,
      scowl: 0,
      settleY: cushion,
      walkAmp: 0,
      walkPhase: 0,
    },
    outgoing: {
      visible: false,
      x: LOGICAL_W + 140,
      stand: 1,
      facing: 1,
      headFacing: 1,
      arch: 0,
      fluff: 0,
      tailFluff: 0,
      scowl: 0,
      settleY: 0,
      walkAmp: 0,
      walkPhase: 0,
    },
  };
}
/** Drowsiness (0..1) and full sleep flag after `idleMs` without input. */
export function idleSleepTarget(idleMs, delayMs = DEFAULT_NAP_MS) {
  const lead = Math.min(DROWSY_LEAD_MS, delayMs * 0.45);
  const start = Math.max(0, delayMs - lead);
  if (idleMs < start) return { drowsy: 0, sleeping: false };
  if (idleMs < delayMs) {
    return {
      drowsy: smoothstep(start, delayMs, idleMs),
      sleeping: false,
    };
  }
  return { drowsy: 1, sleeping: true };
}
const CHASE_CENTER_Y = 184;
/** True when a pointer at `(lx, ly)` in `440x392` logical space is close to the cat
 * (dilates pupils further as the pointer approaches). */
export function isCursorNearCat(
  lx,
  ly,
  currentlyChasing = false,
  hipX = DEFAULT_HIP_X,
) {
  const rx = currentlyChasing ? 312 : 272;
  const ry = currentlyChasing ? 268 : 232;
  const dx = (lx - hipX) / rx;
  const dy = (ly - CHASE_CENTER_Y) / ry;
  return dx * dx + dy * dy <= 1;
}
/** Smooth per-eye 2D binocular gaze offsets tracking a pointer at `(lx, ly)`
 * anywhere on screen without moving the cat's arms or body. */
export function chasePose(lx, ly, headX = DEFAULT_HIP_X, headY = 104) {
  const d = Math.hypot((lx - headX) / 312, (ly - CHASE_CENTER_Y) / 268);
  const dilate = clamp(1.12 - d * 0.34, 0, 1);
  const engage = 1;
  const eyeFor = (s) => {
    const dx = lx - (headX + s * 22);
    const dy = ly - (headY + 1);
    const scale = 1 / Math.hypot(Math.hypot(dx, dy), 64);
    return {
      px: dx * scale * 6.8,
      py: dy * scale * 4.6,
      rx: lerp(5, 6.2, dilate),
      ry: lerp(10, 9.5, dilate),
    };
  };
  return {
    engage,
    leftEye: eyeFor(-1),
    rightEye: eyeFor(1),
  };
}
export const COATS = [
  {
    id: "grey",
    label: "Grey tabby",
    fur: "#a2a4a7",
    furDark: "#5d6066",
    furLight: "#c6c8cb",
    stripe: "rgba(48, 50, 56, 0.6)",
    innerEar: "#d6a8a3",
    iris: ["#e2e690", "#b4c25a", "#6f7f34"],
    pupil: "#141614",
    nose: "#d99393",
    paw: "#f4f2ee",
    pawShade: "#dad6d0",
    outline: "#34312e",
    whisker: "#2e2b28",
  },
  {
    id: "orange",
    label: "Orange tabby",
    fur: "#e39a52",
    furDark: "#a65a25",
    furLight: "#f2c38c",
    stripe: "rgba(138, 62, 18, 0.55)",
    innerEar: "#e6a798",
    iris: ["#d9ec8e", "#9cc65c", "#5c8a38"],
    pupil: "#111513",
    nose: "#e8958a",
    paw: "#fbf3e6",
    pawShade: "#ead8bd",
    outline: "#443020",
    whisker: "#3b281a",
  },
  {
    id: "black",
    label: "Black cat",
    fur: "#2f2e33",
    furDark: "#18171b",
    furLight: "#4b4a52",
    stripe: "rgba(0, 0, 0, 0)",
    innerEar: "#6b4b51",
    iris: ["#f8ec92", "#e8c84a", "#b8962a"],
    pupil: "#0b0b0c",
    nose: "#5e474b",
    paw: "#35343a",
    pawShade: "#232227",
    outline: "#0e0d10",
    whisker: "#c9c9c9",
  },
];
const COAT_KEY = "cu-tabby-coat";
const MIRROR_KEY = "cu-tabby-mirror";
/** The coat with this id, or the grey tabby. */
export function coatById(id) {
  return COATS.find((c) => c.id === id) ?? COATS[0];
}
function loadCoat() {
  try {
    return coatById(globalThis.localStorage?.getItem(COAT_KEY));
  } catch {
    return COATS[0];
  }
}
function loadMirrored() {
  try {
    return globalThis.localStorage?.getItem(MIRROR_KEY) === "1";
  } catch {
    return false;
  }
}
let activeCoat = loadCoat();
let activeMirrored = loadMirrored();
let showKeyLabels = true;
let napDelayMs = DEFAULT_NAP_MS;
const liveAvatars = new Set();
const pickerButtons = new Set();
const orientationButtons = new Set();
const coatListeners = new Set();
const mirrorListeners = new Set();
/** The coat every cat on the page is drawn in. */
export function currentCoat() {
  return activeCoat;
}
/** True when "Mirror My Hands" orientation is active (false = "Standard" default). */
export function isMirrored() {
  return activeMirrored;
}
/** Switches between "Standard" (`false`, default) and "Mirror My Hands" (`true`) orientation. */
export function setMirrored(on) {
  const next = Boolean(on);
  activeMirrored = next;
  try {
    globalThis.localStorage?.setItem(MIRROR_KEY, next ? "1" : "0");
  } catch {
    // Storage may be off; the choice then lasts for this page only.
  }
  for (const b of orientationButtons) {
    if (!b.isConnected) orientationButtons.delete(b);
    b.setAttribute(
      "aria-pressed",
      String((b.dataset.mirror === "1") === activeMirrored),
    );
  }
  for (const fn of mirrorListeners) fn(activeMirrored);
}
/** Shows or hides the typed letters in the key bubbles (the cat still types). */
export function setShowKeyLabels(on) {
  showKeyLabels = on;
}
/** Sets the idle delay (ms) before cats drift off into a nap. */
export function setNapDelay(ms) {
  napDelayMs = Math.max(400, ms);
}
/** Switches every cat on the page to this coat and remembers the choice. */
export function setCoat(id, animate = true) {
  const prev = activeCoat;
  activeCoat = coatById(id);
  try {
    globalThis.localStorage?.setItem(COAT_KEY, activeCoat.id);
  } catch {
    // Storage may be off; the choice then lasts for this page only.
  }
  for (const c of liveAvatars) {
    if (c.isConnected) paintAvatar(c, activeCoat);
    else liveAvatars.delete(c);
  }
  for (const b of pickerButtons) {
    if (!b.isConnected) pickerButtons.delete(b);
    b.setAttribute("aria-pressed", String(b.dataset.coat === activeCoat.id));
  }
  if (animate) {
    for (const fn of coatListeners) fn(prev, activeCoat);
  }
}
// ------------------------------------------------------------------ Cat drawing
/** The head outline in head-local coordinates (origin between the eyes). */
function headPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.bezierCurveTo(38, -46, 59, -23, 61, 10);
  ctx.bezierCurveTo(62, 31, 51, 46, 39, 51);
  ctx.quadraticCurveTo(0, 58, -39, 51);
  ctx.bezierCurveTo(-51, 46, -62, 31, -61, 10);
  ctx.bezierCurveTo(-59, -23, -38, -46, 0, -46);
  ctx.closePath();
}
/** Rounded wide-based ears, drawn behind the head. */
function drawEars(ctx, c, hx, hy, tilt, twitchR, relax = 0) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 35, -31);
    ctx.rotate(side * relax + (side === 1 ? twitchR : 0));
    ctx.beginPath();
    ctx.moveTo(-side * 24, 10);
    ctx.bezierCurveTo(-side * 12, -16, side * 1, -44, side * 11, -47);
    ctx.quadraticCurveTo(side * 17, -48, side * 19, -40);
    ctx.bezierCurveTo(side * 24, -18, side * 24, 6, side * 21, 22);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -47, 0, 20);
    g.addColorStop(0, c.furDark);
    g.addColorStop(1, c.fur);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = c.outline;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-side * 8, 6);
    ctx.quadraticCurveTo(side * 4, -22, side * 12, -35);
    ctx.quadraticCurveTo(side * 17, -14, side * 14, 12);
    ctx.closePath();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = c.innerEar;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
/** Face markings, eyes, nose and whiskers, inside a head already filled with fur. */
function drawFace(
  ctx,
  c,
  hx,
  hy,
  tilt,
  pupilX,
  pupilY,
  blink,
  happy,
  gaze = null,
  gazeAmt = 0,
  yawn = 0,
) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  ctx.save();
  headPath(ctx);
  ctx.clip();
  // Subtle whisker-puff highlight strictly above the mouth (never tinting the chin).
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = c.furLight;
  ctx.beginPath();
  ctx.ellipse(-8.5, 21.2, 7.5, 3.8, 0, 0, Math.PI * 2);
  ctx.ellipse(8.5, 21.2, 7.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Tabby "M" on the forehead, crown lines and cheek stripes.
  ctx.fillStyle = c.stripe;
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.quadraticCurveTo(4, -31, 0, -16);
  ctx.quadraticCurveTo(-4, -31, 0, -46);
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 11, -45);
    ctx.quadraticCurveTo(s * 15, -30, s * 9, -17);
    ctx.quadraticCurveTo(s * 16, -22, s * 21, -15);
    ctx.quadraticCurveTo(s * 21, -31, s * 15, -45);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 24, -42);
    ctx.quadraticCurveTo(s * 30, -28, s * 28, -17);
    ctx.quadraticCurveTo(s * 23, -28, s * 21, -41);
    ctx.closePath();
    ctx.fill();
    for (const y of [4, 14]) {
      ctx.beginPath();
      ctx.moveTo(s * 42, y - 1);
      ctx.quadraticCurveTo(s * 52, y, s * 62, y + 5);
      ctx.quadraticCurveTo(s * 51, y + 4.5, s * 41, y + 2.5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  // Eyes: round iris with a thin outline, a soft lid shadow at the top, and a
  // vertical pupil that follows the target.
  const shut = happy ? 1 : blink;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 22, 1);
    if (shut > 0.88) {
      ctx.beginPath();
      if (happy) {
        ctx.moveTo(-12, 3);
        ctx.quadraticCurveTo(0, -7, 12, 3);
      } else {
        ctx.moveTo(-13, 1);
        ctx.quadraticCurveTo(0, 5, 13, 1);
      }
      ctx.lineWidth = 2.3;
      ctx.lineCap = "round";
      ctx.strokeStyle = c.outline;
      ctx.stroke();
    } else {
      ctx.scale(1, 1 - shut * 0.88);
      const eye = () => {
        ctx.beginPath();
        ctx.ellipse(0, 0, 14.5, 14, 0, 0, Math.PI * 2);
      };
      eye();
      const ig = ctx.createRadialGradient(0, 4, 2, 0, 0, 14.5);
      ig.addColorStop(0, c.iris[0]);
      ig.addColorStop(0.7, c.iris[1]);
      ig.addColorStop(1, c.iris[2]);
      ctx.fillStyle = ig;
      ctx.fill();
      ctx.save();
      eye();
      ctx.clip();
      const basePX = clamp(pupilX * 5, -5.5, 5.5);
      const basePY = clamp(pupilY * 3.5, -3.5, 3.5);
      const eyeGaze =
        gaze && gazeAmt > 0 ? (s === -1 ? gaze.leftEye : gaze.rightEye) : null;
      const px = eyeGaze ? lerp(basePX, eyeGaze.px, gazeAmt) : basePX;
      const py = eyeGaze ? lerp(basePY, eyeGaze.py, gazeAmt) : basePY;
      const prx = eyeGaze ? lerp(5, eyeGaze.rx, gazeAmt) : 5;
      const pry = eyeGaze ? lerp(10, eyeGaze.ry, gazeAmt) : 10;
      ctx.fillStyle = c.pupil;
      ctx.beginPath();
      ctx.ellipse(px, py, prx, pry, 0, 0, Math.PI * 2);
      ctx.fill();
      const lid = ctx.createLinearGradient(0, -14, 0, -4);
      lid.addColorStop(0, "rgba(0, 0, 0, 0.32)");
      lid.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = lid;
      ctx.fillRect(-15, -15, 30, 12);
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.arc(px - 2.6, py - 4.6, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 2.4, py + 3.2, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      eye();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = c.outline;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(-3.6, 15.5);
  ctx.quadraticCurveTo(0, 14.3, 3.6, 15.5);
  ctx.quadraticCurveTo(2.2, 19.2, 0, 20);
  ctx.quadraticCurveTo(-2.2, 19.2, -3.6, 15.5);
  ctx.closePath();
  ctx.fillStyle = c.nose;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(0, 23.5);
  ctx.moveTo(-7, 25);
  ctx.quadraticCurveTo(-3, 27.5, 0, 23.5);
  ctx.quadraticCurveTo(3, 27.5, 7, 25);
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  ctx.lineWidth = 1.45;
  ctx.lineCap = "round";
  ctx.strokeStyle = c.whisker;
  for (const s of [-1, 1]) {
    for (const [x1, y1, x2, y2] of [
      [27, 21, 52, 20.5],
      [28, 26.5, 53, 28.5],
      [26, 32, 50, 38],
    ]) {
      ctx.beginPath();
      ctx.moveTo(s * x1, y1);
      ctx.lineTo(s * x2, y2);
      ctx.stroke();
    }
  }
  if (yawn > 0.02) {
    // A yawn: the mouth opens into a small oval with a pink tongue.
    const rx = 1.5 + 6.5 * yawn;
    const ry = 1 + 10 * yawn;
    const my = 23.5 + ry;
    ctx.beginPath();
    ctx.ellipse(0, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#5b2a33";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = c.outline;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, my + ry * 0.55, rx * 0.7, ry * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#e98a9a";
    ctx.fill();
  }
  ctx.restore();
}
/** Head, neck and sitting body as one outline (no seam at the neck), in fur
 * with tabby stripes along the flanks. */
function drawBody(ctx, c, hx, hy, tilt, hipX = DEFAULT_HIP_X) {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const hp = (lx, ly) => [hx + lx * cos - ly * sin, hy + lx * sin + ly * cos];
  const [topX, topY] = hp(0, -46);
  const [c1RX, c1RY] = hp(38, -46);
  const [c2RX, c2RY] = hp(59, -23);
  const [chRX, chRY] = hp(61, 10);
  const [j1RX, j1RY] = hp(62, 31);
  const [j2RX, j2RY] = hp(52, 43);
  const [nRX, nRY] = hp(42, 49);
  const [nLX, nLY] = hp(-42, 49);
  const [j2LX, j2LY] = hp(-52, 43);
  const [j1LX, j1LY] = hp(-62, 31);
  const [chLX, chLY] = hp(-61, 10);
  const [c2LX, c2LY] = hp(-59, -23);
  const [c1LX, c1LY] = hp(-38, -46);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.bezierCurveTo(c1RX, c1RY, c2RX, c2RY, chRX, chRY);
    ctx.bezierCurveTo(j1RX, j1RY, j2RX, j2RY, nRX, nRY);
    ctx.bezierCurveTo(
      lerp(nRX, hipX + 78, 0.45),
      nRY + 52,
      hipX + 86,
      250,
      hipX + 58,
      BASE_Y - 3,
    );
    ctx.quadraticCurveTo(hipX, BASE_Y + 3, hipX - 58, BASE_Y - 3);
    ctx.bezierCurveTo(
      hipX - 86,
      250,
      lerp(nLX, hipX - 78, 0.45),
      nLY + 52,
      nLX,
      nLY,
    );
    ctx.bezierCurveTo(j2LX, j2LY, j1LX, j1LY, chLX, chLY);
    ctx.bezierCurveTo(c2LX, c2LY, c1LX, c1LY, topX, topY);
    ctx.closePath();
  };
  path();
  ctx.fillStyle = c.fur;
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  // Soft grounding shade along the lower body only (starts at alpha 0 well below
  // the chin/neck so there is never a horizontal shadow cutoff across the throat).
  const shade = ctx.createLinearGradient(0, 185, 0, BASE_Y);
  shade.addColorStop(0, "rgba(0, 0, 0, 0)");
  shade.addColorStop(1, "rgba(0, 0, 0, 0.15)");
  ctx.fillStyle = shade;
  ctx.fillRect(hipX - 120, 185, 240, BASE_Y - 180);
  // Mackerel stripes along each flank.
  ctx.fillStyle = c.stripe;
  for (const s of [-1, 1]) {
    for (const [yy, len] of [
      [198, 24],
      [222, 30],
      [248, 30],
      [272, 24],
    ]) {
      const edge = hipX + s * 84;
      ctx.beginPath();
      ctx.moveTo(edge, yy - 5);
      ctx.quadraticCurveTo(
        edge - s * len,
        yy + 2,
        edge - s * (len + 7),
        yy + 7,
      );
      ctx.quadraticCurveTo(edge - s * len, yy + 9, edge, yy + 5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  path();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = c.outline;
  ctx.stroke();
}
/** A point and unit tangent on a quadratic curve at t. */
function quadAt(sx, sy, cx, cy, px, py, t) {
  const u = 1 - t;
  const x = u * u * sx + 2 * u * t * cx + t * t * px;
  const y = u * u * sy + 2 * u * t * cy + t * t * py;
  const tx = 2 * u * (cx - sx) + 2 * t * (px - cx);
  const ty = 2 * u * (cy - sy) + 2 * t * (py - cy);
  const l = Math.hypot(tx, ty) || 1;
  return [x, y, tx / l, ty / l];
}
/** A round sock paw at (x, y) pointing along (ux, uy), with toe creases.
 * `curl` (0..1) tucks the toes under: the tip draws back, a knuckle line
 * shows where they fold and the toe creases shorten. */
function drawPaw(ctx, c, x, y, ux, uy, curl = 0) {
  curl = clamp(curl, 0, 1);
  const rx = 12 - 2.6 * curl;
  const ry = 13.6 - 0.8 * curl;
  const ox = -1.6 * curl;
  const tip = ox + rx;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(uy, ux));
  ctx.beginPath();
  ctx.ellipse(ox, 0, rx, ry, 0, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(ox - 3, -3, 2, ox, 0, 15);
  g.addColorStop(0, c.paw);
  g.addColorStop(1, c.pawShade);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  ctx.lineCap = "round";
  ctx.lineWidth = 1.2;
  const base = ctx.globalAlpha;
  if (curl > 0.01) {
    const kx = tip - 4.6;
    ctx.beginPath();
    ctx.moveTo(kx - 1.2, -ry * 0.6);
    ctx.quadraticCurveTo(kx + 2.4, 0, kx - 1.2, ry * 0.6);
    ctx.globalAlpha = base * 0.55 * curl;
    ctx.stroke();
  }
  const crease = lerp(5, 3.4, curl);
  ctx.beginPath();
  ctx.moveTo(tip - 0.5, -4.4);
  ctx.lineTo(tip - 0.5 - crease, -3.2);
  ctx.moveTo(tip - 0.5, 4.4);
  ctx.lineTo(tip - 0.5 - crease, 3.2);
  ctx.globalAlpha = base * 0.7;
  ctx.stroke();
  ctx.restore();
}
/** Strokes an even-width limb in the coat's fur along `path`. The outline
 * fades in from the shoulder so the leg grows out of the body. */
function strokeLimb(ctx, c, path, sx, sy, ex, ey, width) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  path();
  ctx.lineWidth = width + 3;
  ctx.strokeStyle = fadeIn(ctx, c.outline, sx, sy, ex, ey);
  ctx.stroke();
  path();
  ctx.lineWidth = width;
  ctx.strokeStyle = c.fur;
  ctx.stroke();
  // A soft highlight down the top of the leg gives it some roundness.
  ctx.save();
  ctx.translate(-2.2, -1.6);
  path();
  ctx.lineWidth = width * 0.38;
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = fadeIn(ctx, c.furLight, sx, sy, ex, ey);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
/** A gradient in `color` that is transparent at the shoulder end. */
function fadeIn(ctx, color, sx, sy, ex, ey) {
  const g = ctx.createLinearGradient(sx, sy, ex, ey);
  g.addColorStop(0, withAlpha(color, 0));
  g.addColorStop(0.2, withAlpha(color, 0));
  g.addColorStop(0.38, withAlpha(color, 1));
  g.addColorStop(1, withAlpha(color, 1));
  return g;
}
/** "#rrggbb" with an alpha, as rgba(). */
function withAlpha(hex, a) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
/** A foreleg reaching from the shoulder to the paw at (px, py). */
function drawForeleg(ctx, c, sx, sy, px, py, side, W = 24, curl = 0) {
  const away = side === "L" ? -1 : 1;
  const dx = px - sx;
  const dy = py - sy;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  if (nx * away < 0) {
    nx = -nx;
    ny = -ny;
  }
  const bend = clamp(len * 0.07, 3, 11);
  const cx = (sx + px) / 2 + nx * bend;
  const cy = (sy + py) / 2 + ny * bend;
  strokeLimb(
    ctx,
    c,
    () => {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx, cy, px, py);
    },
    sx,
    sy,
    px,
    py,
    W,
  );
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = c.stripe;
  for (const t of [0.5, 0.64, 0.78]) {
    const [bx, by, ux, uy] = quadAt(sx, sy, cx, cy, px, py, t);
    const hw = W * 0.42;
    ctx.beginPath();
    ctx.moveTo(bx + uy * hw, by - ux * hw);
    ctx.quadraticCurveTo(bx + ux * 3, by + uy * 3, bx - uy * hw, by + ux * hw);
    ctx.stroke();
  }
  ctx.restore();
  const [, , ux, uy] = quadAt(sx, sy, cx, cy, px, py, 1);
  drawPaw(ctx, c, px + ux * 3, py + uy * 3, ux, uy, curl);
}
/** The striped tail curling out behind the outer hip (tucks low when napping). */
function drawTail(ctx, c, layout, now, sleepAmt = 0, breath = 0, flick = 0) {
  const calm = 1 - sleepAmt * 0.86;
  const sway = Math.sin(now * 0.003) * 10 * calm;
  // A flick lifts and curls the tip for a moment.
  const tip = Math.sin(now * 0.003 - 0.9) * 13 * calm - flick * 20;
  const d = layout.tailDir;
  const x0 = layout.hipX + d * lerp(58, 60, sleepAmt);
  const y0 = lerp(277, 286, sleepAmt);
  const x3 = layout.hipX + d * lerp(154, 144, sleepAmt);
  const y3 = lerp(222 + tip, 281 + breath * 1.4, sleepAmt);
  const c1x = layout.hipX + d * lerp(102, 92, sleepAmt);
  const c1y = lerp(286 + sway * 0.3, 296, sleepAmt);
  const c2x = layout.hipX + d * lerp(104 - flick * 10, 120, sleepAmt);
  const c2y = lerp(214 + sway - flick * 6, 294 + breath, sleepAmt);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3);
  };
  ctx.save();
  ctx.lineCap = "round";
  path();
  ctx.lineWidth = 22;
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  path();
  ctx.lineWidth = 19;
  const g = ctx.createLinearGradient(x0, y0, x3, y3);
  g.addColorStop(0, c.fur);
  g.addColorStop(1, c.furDark);
  ctx.strokeStyle = g;
  ctx.stroke();
  // Rings across the tail.
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = c.stripe;
  for (const t of [0.42, 0.6, 0.76, 0.9]) {
    const u = 1 - t;
    const x =
      u * u * u * x0 +
      3 * u * u * t * c1x +
      3 * u * t * t * c2x +
      t * t * t * x3;
    const y =
      u * u * u * y0 +
      3 * u * u * t * c1y +
      3 * u * t * t * c2y +
      t * t * t * y3;
    const tx =
      3 * u * u * (c1x - x0) + 6 * u * t * (c2x - c1x) + 3 * t * t * (x3 - c2x);
    const ty =
      3 * u * u * (c1y - y0) + 6 * u * t * (c2y - c1y) + 3 * t * t * (y3 - c2y);
    const l = Math.hypot(tx, ty) || 1;
    ctx.beginPath();
    ctx.moveTo(x + (ty / l) * 8.5, y - (tx / l) * 8.5);
    ctx.lineTo(x - (ty / l) * 8.5, y + (tx / l) * 8.5);
    ctx.stroke();
  }
  ctx.restore();
}
/** Rounded sleeping loaf back behind the lowered head as `sleepAmt` goes 0 -> 1.
 * Uses smooth cubic shoulders so `sleepAmt -> 0` matches `drawBody` with zero corner pop. */
function drawSleepingTorso(ctx, c, hipX, hx, hy, tilt, sleepAmt, breath) {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const nRX = hx + 42 * cos - 49 * sin;
  const nRY = hy + 42 * sin + 49 * cos;
  const nLX = hx - 42 * cos - 49 * sin;
  const nLY = hy - 42 * sin + 49 * cos;
  const topLX = lerp(nLX, hipX - 66, sleepAmt);
  const topLY = lerp(nLY, 214 + breath * 2, sleepAmt);
  const topRX = lerp(nRX, hipX + 68, sleepAmt);
  const topRY = lerp(nRY, 214 + breath * 2, sleepAmt);
  const domeY = lerp(hy + 12, 174 + breath * 2.4, sleepAmt);
  const flankW = lerp(86, 94 + breath * 1.6, sleepAmt);
  const baseW = lerp(58, 65, sleepAmt);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(topLX, topLY);
    ctx.bezierCurveTo(
      lerp(topLX, hipX - 42, sleepAmt),
      domeY,
      lerp(topRX, hipX + 46, sleepAmt),
      domeY,
      topRX,
      topRY,
    );
    ctx.bezierCurveTo(
      lerp(topRX, hipX + flankW - 6, 0.45),
      lerp(topRY + 52, 238, sleepAmt),
      hipX + flankW,
      lerp(250, 258, sleepAmt),
      hipX + baseW,
      BASE_Y - 3,
    );
    ctx.quadraticCurveTo(hipX, BASE_Y + 3, hipX - baseW, BASE_Y - 3);
    ctx.bezierCurveTo(
      hipX - flankW,
      lerp(250, 258, sleepAmt),
      lerp(topLX, hipX - flankW + 6, 0.45),
      lerp(topLY + 52, 238, sleepAmt),
      topLX,
      topLY,
    );
    ctx.closePath();
  };
  path();
  ctx.fillStyle = c.fur;
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  const shadeTop = lerp(185, 198, sleepAmt);
  const shade = ctx.createLinearGradient(0, shadeTop, 0, BASE_Y);
  shade.addColorStop(0, "rgba(0, 0, 0, 0)");
  shade.addColorStop(1, "rgba(0, 0, 0, 0.15)");
  ctx.fillStyle = shade;
  ctx.fillRect(hipX - 125, shadeTop, 250, BASE_Y - shadeTop + 10);
  ctx.fillStyle = c.stripe;
  for (const s of [-1, 1]) {
    for (const [yy, len] of [
      [lerp(198, 204, sleepAmt), 24],
      [lerp(222, 226, sleepAmt), 30],
      [lerp(248, 250, sleepAmt), 30],
      [lerp(272, 274, sleepAmt), 24],
    ]) {
      const edge = hipX + s * (flankW - 2);
      ctx.beginPath();
      ctx.moveTo(edge, yy - 5);
      ctx.quadraticCurveTo(
        edge - s * len,
        yy + 2,
        edge - s * (len + 7),
        yy + 7,
      );
      ctx.quadraticCurveTo(edge - s * len, yy + 9, edge, yy + 5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  path();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = c.outline;
  ctx.stroke();
}
/** Fills and outlines the lowered head during a nap; chin outline fades in smoothly. */
function drawDetachedHead(ctx, c, hx, hy, tilt, sleepAmt) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  headPath(ctx);
  ctx.fillStyle = c.fur;
  ctx.fill();
  // Upper skull & cheeks always outlined; chin contour fades in as head bows.
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = c.outline;
  ctx.beginPath();
  ctx.moveTo(-42, 49);
  ctx.bezierCurveTo(-52, 43, -62, 31, -61, 10);
  ctx.bezierCurveTo(-59, -23, -38, -46, 0, -46);
  ctx.bezierCurveTo(38, -46, 59, -23, 61, 10);
  ctx.bezierCurveTo(62, 31, 52, 43, 42, 49);
  ctx.stroke();
  const chinAlpha = clamp((sleepAmt - 0.14) / 0.34, 0, 1);
  if (chinAlpha > 0.01) {
    ctx.globalAlpha = chinAlpha;
    ctx.beginPath();
    ctx.moveTo(42, 49);
    ctx.quadraticCurveTo(40, 50.5, 39, 51);
    ctx.quadraticCurveTo(0, 58, -39, 51);
    ctx.quadraticCurveTo(-40, 50.5, -42, 49);
    ctx.stroke();
  }
  ctx.restore();
}
/** Soft floating "z" / "Z" sleep bubbles drifting above a napping cat. */
function drawSleepZs(ctx, c, zs) {
  for (const z of zs) {
    const t = z.age / z.life;
    const alpha =
      t < 0.2 ? t / 0.2 : 1 - Math.pow(clamp((t - 0.2) / 0.8, 0, 1), 1.4);
    const scale = 0.66 + 0.42 * Math.min(1, t * 1.35);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1) * 0.92;
    ctx.translate(z.x, z.y);
    ctx.rotate(-0.12 + Math.sin(z.age * 2.2 + z.phase) * 0.08);
    ctx.scale(scale, scale);
    ctx.font = `800 ${z.big ? 19 : 14.5}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = "#fbfaf6";
    const glyph = z.big ? "Z" : "z";
    ctx.strokeText(glyph, 0, 0);
    ctx.fillStyle = c.outline;
    ctx.fillText(glyph, 0, 0);
    ctx.restore();
  }
}
// ------------------------------------------------------------------ Continuous 3D-Turn Cat Rig (Handover)
/** Asymmetric 4-beat feline foot stride: ~60% grounded stance glide, ~40% lifted swing arc with paw flexion. */
function catStride(phase, amp, facing) {
  if (amp <= 0.001) return { swing: 0, lift: 0, kneeFlex: 0, pawTilt: 0 };
  const twoPi = Math.PI * 2;
  const u = ((phase % twoPi) + twoPi) % twoPi;
  const swingFrac = 0.42 * twoPi;
  if (u < swingFrac) {
    // Foot is airborne, swinging smoothly from back (-1) to front (+1).
    const p = u / swingFrac;
    const ease = p * p * (3 - 2 * p);
    const arc = Math.sin(p * Math.PI);
    return {
      swing: lerp(-1, 1, ease) * 19 * amp,
      lift: Math.pow(arc, 1.15) * 12.5 * amp,
      kneeFlex: arc * 7.2 * amp,
      pawTilt: facing * Math.sin(p * Math.PI) * 0.28 * amp,
    };
  }
  // Foot is planted on the desk, gliding linearly from front (+1) to back (-1).
  const p = (u - swingFrac) / (twoPi - swingFrac);
  return {
    swing: lerp(1, -1, p) * 19 * amp,
    lift: 0,
    kneeFlex: 0,
    pawTilt: 0,
  };
}
function drawGroundPaw(ctx, c, x, y, facing, stand, pawTilt, far) {
  const af = Math.abs(facing) * stand;
  const dir = facing >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pawTilt);
  const rx = lerp(13.2, 14.2, af);
  const ry = lerp(11.2, 8.2, af);
  ctx.beginPath();
  if (af > 0.35) {
    // Flared flat-bottomed feline side paw pad.
    ctx.moveTo(-dir * rx * 0.88, ry * 0.45);
    ctx.bezierCurveTo(
      -dir * rx * 0.96,
      -ry * 0.85,
      -dir * rx * 0.15,
      -ry * 1.08,
      dir * rx * 0.42,
      -ry * 0.95,
    );
    ctx.bezierCurveTo(
      dir * rx * 1.06,
      -ry * 0.78,
      dir * rx * 1.14,
      ry * 0.28,
      dir * rx * 0.9,
      ry * 0.62,
    );
    ctx.quadraticCurveTo(0, ry * 0.78, -dir * rx * 0.88, ry * 0.45);
  } else {
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-2, -2, 1.5, 0, 0, rx * 1.2);
  g.addColorStop(0, far ? c.pawShade : c.paw);
  g.addColorStop(1, c.pawShade);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  ctx.beginPath();
  if (af > 0.45) {
    ctx.moveTo(dir * (rx * 0.98), -1.4);
    ctx.lineTo(dir * (rx * 0.6), -0.9);
    ctx.moveTo(dir * (rx * 0.92), 1.9);
    ctx.lineTo(dir * (rx * 0.56), 1.4);
  } else {
    ctx.moveTo(-3.4, ry - 0.5);
    ctx.lineTo(-2.6, ry - 4.2);
    ctx.moveTo(3.4, ry - 0.5);
    ctx.lineTo(2.6, ry - 4.2);
  }
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.65;
  ctx.stroke();
  ctx.restore();
}
/** Tapered anatomical cat limb (wide muscular haunch/shoulder tapering to a slim ankle/wrist,
 * with faded upper outlines so near limbs grow seamlessly out of the body without circular pegs). */
function drawTaperedLeg(
  ctx,
  c,
  sx,
  sy,
  px,
  py,
  bendX,
  topW,
  botW,
  facing,
  stand,
  pawTilt,
  far,
) {
  const cx = (sx + px) * 0.5 + bendX;
  const cy = (sy + py) * 0.5;
  const [, , tx0, ty0] = quadAt(sx, sy, cx, cy, px, py, 0);
  const [, , txM, tyM] = quadAt(sx, sy, cx, cy, px, py, 0.5);
  const [, , tx1, ty1] = quadAt(sx, sy, cx, cy, px, py, 1);
  const nx0 = -ty0;
  const ny0 = tx0;
  const nxM = -tyM;
  const nyM = txM;
  const nx1 = -ty1;
  const ny1 = tx1;
  const hw0 = topW * 0.5;
  const hwM = lerp(topW, botW, 0.56) * 0.5;
  const hw1 = botW * 0.5;
  const l0x = sx + nx0 * hw0;
  const l0y = sy + ny0 * hw0;
  const lCx = cx + nxM * hwM;
  const lCy = cy + nyM * hwM;
  const l1x = px + nx1 * hw1;
  const l1y = py + ny1 * hw1;
  const r0x = sx - nx0 * hw0;
  const r0y = sy - ny0 * hw0;
  const rCx = cx - nxM * hwM;
  const rCy = cy - nyM * hwM;
  const r1x = px - nx1 * hw1;
  const r1y = py - ny1 * hw1;
  const poly = () => {
    ctx.beginPath();
    ctx.moveTo(l0x, l0y);
    ctx.quadraticCurveTo(lCx, lCy, l1x, l1y);
    ctx.lineTo(r1x, r1y);
    ctx.quadraticCurveTo(rCx, rCy, r0x, r0y);
    // Rounded upper dome so the limb root never forms a square trapezoid corner.
    ctx.quadraticCurveTo(
      sx - tx0 * hw0 * 0.85,
      sy - ty0 * hw0 * 0.85,
      l0x,
      l0y,
    );
    ctx.closePath();
  };
  ctx.save();
  poly();
  if (far) {
    ctx.fillStyle = c.furDark;
    ctx.fill();
    ctx.globalAlpha = 0.44;
    ctx.fillStyle = c.fur;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    // Ramp fur fill from 0 at (sx, sy) to 1.0 by t=0.18 (just inside the torso edge
    // at t≈0.23) so the torso outline across the hip/shoulder is cleanly covered
    // while the upper root inside the body has zero hard edge.
    const fg = ctx.createLinearGradient(sx, sy, px, py);
    fg.addColorStop(0, withAlpha(c.fur, 0));
    fg.addColorStop(0.18, withAlpha(c.fur, 1));
    fg.addColorStop(1, withAlpha(c.fur, 1));
    ctx.fillStyle = fg;
    ctx.fill();
  }
  if (Math.hypot(px - sx, py - sy) > 26) {
    ctx.save();
    poly();
    ctx.clip();
    ctx.lineCap = "round";
    ctx.lineWidth = 3.0;
    ctx.strokeStyle = c.stripe;
    for (const t of [0.58, 0.78]) {
      const [bx, by, ux, uy] = quadAt(sx, sy, cx, cy, px, py, t);
      const hw = lerp(topW, botW, t) * 0.52;
      ctx.beginPath();
      ctx.moveTo(bx + uy * hw, by - ux * hw);
      ctx.quadraticCurveTo(
        bx + ux * 2.2,
        by + uy * 2.2,
        bx - uy * hw,
        by + ux * hw,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(l0x, l0y);
  ctx.quadraticCurveTo(lCx, lCy, l1x, l1y);
  ctx.moveTo(r0x, r0y);
  ctx.quadraticCurveTo(rCx, rCy, r1x, r1y);
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  ctx.strokeStyle = far ? c.outline : fadeIn(ctx, c.outline, sx, sy, px, py);
  ctx.stroke();
  ctx.restore();
  drawGroundPaw(
    ctx,
    c,
    px + facing * stand * 2.2,
    py + 2,
    facing,
    stand,
    pawTilt,
    far,
  );
}
/** Traces the lower-rear cheek contour between temple `(side * wSide, hB * 0.12)`
 * and neck junction `(nX, nY)`, flaring into 2 soft downward-swept cheek-ruff locks
 * when `ruff > 0.02`. `topToBottom` controls traversal direction so fill & open-neck
 * outline share the exact same geometry. */
function traceRearCheekRuff(ctx, side, wSide, hB, nX, nY, ruff, topToBottom) {
  const topX = side * wSide;
  const topY = hB * 0.12;
  const absNX = Math.abs(nX);
  const rMid = wSide - 1.5;
  const rLow = lerp(rMid, absNX, 0.42);
  const v0x = side * rMid;
  const v0y = lerp(topY, nY, 0.52);
  const c0x = side * (wSide + 0.4 + 3.0 * ruff);
  const c0y = lerp(topY, v0y, 0.52);
  const k0x = side * (rMid + 3.5 * ruff);
  const k0y = v0y + 1.4 * ruff;
  const cu0x = side * (rMid + 2.5 * ruff);
  const cu0y = v0y + 2.3 * ruff;
  const c1x = side * (rLow + 1.0 + 3.0 * ruff);
  const c1y = lerp(v0y, nY, 0.52);
  const k1x = side * (lerp(rMid, absNX, 0.72) + 3.7 * ruff);
  const k1y = nY + 1.1 * ruff;
  const cu1x = side * (absNX + 2.6 * ruff);
  const cu1y = nY + 2.0 * ruff;
  if (topToBottom) {
    ctx.quadraticCurveTo(c0x, c0y, k0x, k0y);
    ctx.quadraticCurveTo(cu0x, cu0y, v0x, v0y);
    ctx.quadraticCurveTo(c1x, c1y, k1x, k1y);
    ctx.quadraticCurveTo(cu1x, cu1y, nX, nY);
  } else {
    ctx.quadraticCurveTo(cu1x, cu1y, k1x, k1y);
    ctx.quadraticCurveTo(c1x, c1y, v0x, v0y);
    ctx.quadraticCurveTo(cu0x, cu0y, k0x, k0y);
    ctx.quadraticCurveTo(c0x, c0y, topX, topY);
  }
}
/** Shared open-neck head & chin contour across front (`hf=0`) <-> profile (`|hf|=1`).
 * Used identically by `morphHeadPath` (fill/clip) and the stroked head outline so
 * zero chin fur ever protrudes outside the jaw outline. */
function traceOpenHeadOutline(ctx, hf, ruff = 0) {
  const ahf = Math.abs(hf);
  const wR = lerp(61, hf >= 0 ? 54 : 52, ahf);
  const wL = lerp(61, hf <= 0 ? 54 : 52, ahf);
  const hT = lerp(46, 45, ahf);
  const hB = lerp(55, 47, ahf);
  const rRuff = hf < -0.25 ? ruff : 0;
  const lRuff = hf > 0.25 ? ruff : 0;
  const chinTurn = smoothstep(0.28, 0.92, ahf);
  const nLx = -wL * lerp(0.688, hf <= 0 ? 0 : 0.72, chinTurn);
  const nLy = hB * lerp(0.89, hf <= 0 ? 0.945 : 0.62, chinTurn);
  const nRx = wR * lerp(0.688, hf >= 0 ? 0 : 0.72, chinTurn);
  const nRy = hB * lerp(0.89, hf >= 0 ? 0.945 : 0.62, chinTurn);
  ctx.beginPath();
  ctx.moveTo(nLx, nLy);
  if (lRuff > 0.02) {
    traceRearCheekRuff(ctx, -1, wL, hB, nLx, nLy, lRuff, false);
  } else {
    ctx.bezierCurveTo(
      lerp(-wL * 0.85, Math.min(nLx - 16, -wL * 0.62), ahf),
      hB * lerp(0.82, 0.96, ahf),
      -wL * 1.01,
      hB * lerp(0.56, 0.58, ahf),
      -wL,
      hB * 0.12,
    );
  }
  ctx.bezierCurveTo(-wL * 0.98, -hT * 0.52, -wL * 0.62, -hT, 0, -hT);
  ctx.bezierCurveTo(wR * 0.62, -hT, wR * 0.98, -hT * 0.52, wR, hB * 0.12);
  if (rRuff > 0.02) {
    traceRearCheekRuff(ctx, 1, wR, hB, nRx, nRy, rRuff, true);
  } else {
    ctx.bezierCurveTo(
      wR * 1.01,
      hB * lerp(0.56, 0.58, ahf),
      lerp(wR * 0.85, Math.max(nRx + 16, wR * 0.62), ahf),
      hB * lerp(0.82, 0.96, ahf),
      nRx,
      nRy,
    );
  }
  return { nLx, nLy, nRx, nRy };
}
/** Closed cranium + chin fill path matching `traceOpenHeadOutline` pixel-for-pixel. */
function morphHeadPath(ctx, hf, ruff = 0) {
  const { nLx, nLy, nRx, nRy } = traceOpenHeadOutline(ctx, hf, ruff);
  ctx.quadraticCurveTo((nLx + nRx) * 0.5, Math.max(nLy, nRy) + 2.5, nLx, nLy);
  ctx.closePath();
}
/** Draws a cat continuously interpolated across sitting (`stand=0`) <-> 4-legged (`stand=1`),
 * facing left (`-1`) <-> front (`0`) <-> right (`+1`), with per-cat `arch` and `scowl`.
 * Returns an optional foreleg overlay callback when `stand < 0.35` so sitting paws overhang the keyboard. */
function drawMorphCat(ctx, c, layout, pose, now, blink, twitch) {
  if (!pose.visible) return null;
  const cx = pose.x;
  const stand = clamp(pose.stand, 0, 1);
  const f = clamp(pose.facing, -1, 1);
  const af = Math.abs(f);
  const hf = clamp(pose.headFacing, -1, 1);
  const ahf = Math.abs(hf);
  const arch = clamp(pose.arch, 0, 1);
  const fluff = clamp(pose.fluff, 0, 1.15) * af * stand;
  const headFluff = clamp(pose.fluff, 0, 1.15) * ahf * stand;
  const tailFluff = clamp(pose.tailFluff, 0, 1.15) * stand;
  const scowl = clamp(pose.scowl, 0, 1);
  const rFront = Math.max(0, f);
  const lFront = Math.max(0, -f);
  const rBack = lFront;
  const lBack = rFront;
  // Ground shadow.
  ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
  ctx.beginPath();
  ctx.ellipse(
    cx,
    BASE_Y + 3,
    lerp(74, 78, stand),
    lerp(9, 8.5, stand),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  // Subtle double-step feline shoulder/hip bob during walking.
  const bodyBob =
    Math.sin(pose.walkPhase * 2) * 2.2 * pose.walkAmp * stand + pose.settleY;
  const headBob =
    Math.sin(pose.walkPhase * 2 - 0.55) * 1.5 * pose.walkAmp * stand;
  const tremor = arch > 0.7 ? Math.sin(now * 0.044) * 0.6 * arch * f : 0;
  const hx = cx + lerp(hf * 15, f * lerp(54, 46, arch), stand) + tremor;
  const hy =
    lerp(
      104 + Math.sin(now * 0.0028) * 1.8,
      BASE_Y + lerp(-154, -126, arch),
      stand,
    ) +
    headBob +
    pose.settleY * 0.85;
  const headRot = lerp(
    hf * 0.05,
    f *
      (lerp(-0.02, 0.2, arch) +
        Math.sin(pose.walkPhase) * 0.015 * pose.walkAmp),
    stand,
  );
  // 1. Tail (dips low behind the lower hips during any turn/sit transition so it never pokes behind the head).
  const sway = Math.sin(now * 0.003) * 10 * (1 - stand);
  const tipSway = Math.sin(now * 0.003 - 0.9) * 13 * (1 - stand);
  const walkTailWave = Math.sin(pose.walkPhase - 0.9) * 6.5 * pose.walkAmp;
  const standTwitch =
    (Math.sin(now * (0.005 + arch * 0.015)) * (2.4 + arch * 4.5) +
      walkTailWave) *
    stand;
  const turnDip =
    (Math.sin(stand * Math.PI) * 96 + (1 - af) * stand * 62) * (1 - arch * 0.7);
  const td = layout.tailDir;
  const tx0 = cx + lerp(58 * td, -f * lerp(48, 42, arch), stand);
  const ty0 = BASE_Y + lerp(-25, lerp(-106, -122, arch), stand) + bodyBob;
  const tc1x = cx + lerp(102 * td, -f * lerp(82, 72, arch), stand);
  const tc1y =
    BASE_Y +
    lerp(-16 + sway * 0.3, lerp(-154, -182, arch), stand) +
    turnDip * 0.45;
  const tc2x =
    cx +
    lerp(
      104 * td,
      -f * (lerp(84, 75, arch) + clamp(tailFluff, 0, 1) * 2),
      stand,
    );
  const tc2y =
    BASE_Y + lerp(-88 + sway, lerp(-216, -248, arch), stand) + turnDip * 0.88;
  const bristleTremor =
    tailFluff > 0.2 ? Math.sin(now * 0.048) * 0.85 * clamp(tailFluff, 0, 1) : 0;
  const tx3 =
    cx +
    lerp(
      154 * td,
      -f * (lerp(58, 52, arch) + clamp(tailFluff, 0, 1) * 7) +
        standTwitch +
        bristleTremor,
      stand,
    );
  const ty3 =
    BASE_Y +
    lerp(
      -80 + tipSway,
      lerp(-228, -258, arch) - clamp(tailFluff, 0, 1) * 5,
      stand,
    ) +
    turnDip;
  const tailSample = (t) => {
    const om = 1 - t;
    const x =
      om * om * om * tx0 +
      3 * om * om * t * tc1x +
      3 * om * t * t * tc2x +
      t * t * t * tx3;
    const y =
      om * om * om * ty0 +
      3 * om * om * t * tc1y +
      3 * om * t * t * tc2y +
      t * t * t * ty3;
    const dx =
      3 * om * om * (tc1x - tx0) +
      6 * om * t * (tc2x - tc1x) +
      3 * t * t * (tx3 - tc2x);
    const dy =
      3 * om * om * (tc1y - ty0) +
      6 * om * t * (tc2y - tc1y) +
      3 * t * t * (ty3 - tc2y);
    const l = Math.hypot(dx, dy) || 1;
    const ux = dx / l;
    const uy = dy / l;
    return { x, y, ux, uy, nx: -uy, ny: ux };
  };
  ctx.save();
  if (tailFluff > 0.015) {
    // Piloerected bottlebrush tail: tucked deep inside the rump pelvis, tapering out
    // into a plush club/plume with staggered, soft-tipped fur locks.
    const tf = tailFluff;
    const tf01 = clamp(tf, 0, 1);
    const baseHW = 9.6;
    const coreHW = (t) => {
      const u = clamp((t - 0.1) / 0.9, 0, 1);
      const bell = Math.pow(Math.sin(Math.pow(u, 0.8) * Math.PI * 0.89), 0.7);
      return baseHW + tf * 7.8 * bell;
    };
    const buildTailLocks = (side, slots) =>
      slots.map(([t0, t1, wScale], idx) => {
        const tm = lerp(t0, t1, 0.58);
        const s0 = tailSample(t0);
        const sm = tailSample(tm);
        const s1 = tailSample(t1);
        const hw0 = coreHW(t0);
        const hwm = coreHW(tm);
        const hw1 = coreHW(t1);
        const shimmer = Math.sin(now * 0.05 + idx * 1.7 + side) * 0.22 * tf01;
        const lift = (3.45 * wScale + shimmer) * tf;
        const sweep = 3.8 * wScale * clamp(tf, 0, 1.1);
        return {
          ax: s0.x + side * s0.nx * hw0,
          ay: s0.y + side * s0.ny * hw0,
          cox: sm.x + side * sm.nx * (hwm + lift * 0.78),
          coy: sm.y + side * sm.ny * (hwm + lift * 0.78),
          kx: s1.x + side * s1.nx * (hw1 + lift) + s1.ux * (sweep * 0.62),
          ky: s1.y + side * s1.ny * (hw1 + lift) + s1.uy * (sweep * 0.62),
          cux:
            s1.x + side * s1.nx * (hw1 + lift * 0.68) + s1.ux * (sweep * 1.06),
          cuy:
            s1.y + side * s1.ny * (hw1 + lift * 0.68) + s1.uy * (sweep * 1.06),
          vx: s1.x + side * s1.nx * hw1,
          vy: s1.y + side * s1.ny * hw1,
          tuckX:
            s1.x + side * s1.nx * (hw1 - 1.0 * tf01) - s1.ux * (2.8 * tf01),
          tuckY:
            s1.y + side * s1.ny * (hw1 - 1.0 * tf01) - s1.uy * (2.8 * tf01),
        };
      });
    const plusLocks = buildTailLocks(1, [
      [0.16, 0.31, 0.78],
      [0.31, 0.46, 0.96],
      [0.46, 0.61, 1.04],
      [0.61, 0.76, 0.98],
      [0.76, 0.91, 0.82],
    ]);
    const minusLocks = buildTailLocks(-1, [
      [0.19, 0.34, 0.82],
      [0.34, 0.49, 0.98],
      [0.49, 0.64, 1.04],
      [0.64, 0.78, 0.94],
      [0.78, 0.91, 0.8],
    ]);
    const sRoot = tailSample(0);
    const sIn = tailSample(0.08);
    const sOut = tailSample(0.095);
    const sTip = tailSample(0.975);
    const hwRoot = coreHW(0);
    const rTip = coreHW(0.91);
    const plumePath = () => {
      ctx.beginPath();
      ctx.moveTo(sRoot.x + sRoot.nx * hwRoot, sRoot.y + sRoot.ny * hwRoot);
      ctx.quadraticCurveTo(
        sIn.x + sIn.nx * coreHW(0.08),
        sIn.y + sIn.ny * coreHW(0.08),
        plusLocks[0].ax,
        plusLocks[0].ay,
      );
      for (const lk of plusLocks) {
        ctx.quadraticCurveTo(lk.cox, lk.coy, lk.kx, lk.ky);
        ctx.quadraticCurveTo(lk.cux, lk.cuy, lk.vx, lk.vy);
      }
      // Soft rounded 2-tuft plume crown around the tail tip.
      const crownX = sTip.x + sTip.ux * (rTip + 1.2 * tf);
      const crownY = sTip.y + sTip.uy * (rTip + 1.2 * tf);
      const tipK1X =
        sTip.x + (sTip.nx * 0.32 + sTip.ux * 0.95) * (rTip + 2.0 * tf);
      const tipK1Y =
        sTip.y + (sTip.ny * 0.32 + sTip.uy * 0.95) * (rTip + 2.0 * tf);
      ctx.quadraticCurveTo(
        sTip.x + (sTip.nx * 0.72 + sTip.ux * 0.76) * (rTip + 2.1 * tf),
        sTip.y + (sTip.ny * 0.72 + sTip.uy * 0.76) * (rTip + 2.1 * tf),
        tipK1X,
        tipK1Y,
      );
      ctx.quadraticCurveTo(
        sTip.x + (sTip.nx * 0.14 + sTip.ux * 1.02) * (rTip + 1.7 * tf),
        sTip.y + (sTip.ny * 0.14 + sTip.uy * 1.02) * (rTip + 1.7 * tf),
        crownX,
        crownY,
      );
      const lastMinus = minusLocks[minusLocks.length - 1];
      ctx.quadraticCurveTo(
        sTip.x + (-sTip.nx * 0.6 + sTip.ux * 0.88) * (rTip + 2.2 * tf),
        sTip.y + (-sTip.ny * 0.6 + sTip.uy * 0.88) * (rTip + 2.2 * tf),
        lastMinus.vx,
        lastMinus.vy,
      );
      for (let i = minusLocks.length - 1; i >= 0; i--) {
        const lk = minusLocks[i];
        ctx.quadraticCurveTo(lk.cux, lk.cuy, lk.kx, lk.ky);
        ctx.quadraticCurveTo(lk.cox, lk.coy, lk.ax, lk.ay);
      }
      ctx.quadraticCurveTo(
        sOut.x - sOut.nx * coreHW(0.095),
        sOut.y - sOut.ny * coreHW(0.095),
        sRoot.x - sRoot.nx * hwRoot,
        sRoot.y - sRoot.ny * hwRoot,
      );
      // Rounded root cap (tucked deep inside rump) so no flat corner ever exists.
      ctx.quadraticCurveTo(
        sRoot.x - sRoot.ux * hwRoot,
        sRoot.y - sRoot.uy * hwRoot,
        sRoot.x + sRoot.nx * hwRoot,
        sRoot.y + sRoot.ny * hwRoot,
      );
      ctx.closePath();
    };
    plumePath();
    const tg = ctx.createLinearGradient(tx0, ty0, tx3, ty3);
    tg.addColorStop(0, c.fur);
    tg.addColorStop(1, c.furDark);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.save();
    plumePath();
    ctx.clip();
    // Soft central cylindrical sheen so the puffed bottlebrush reads round on every coat.
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const st = tailSample(0.12 + (i / 10) * 0.76);
      if (i === 0) ctx.moveTo(st.x, st.y);
      else ctx.lineTo(st.x, st.y);
    }
    ctx.globalAlpha = 0.2 * tf01;
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = c.furLight;
    ctx.stroke();
    // Feathered chevron tabby bands fanning wider across the puffed tail.
    ctx.globalAlpha = 1;
    ctx.lineWidth = lerp(4.2, 6.2, tf01);
    ctx.lineCap = "round";
    ctx.strokeStyle = c.stripe;
    for (const t of [0.36, 0.54, 0.72, 0.87]) {
      const st = tailSample(t);
      const rh = coreHW(t) + 2;
      const bow = 3.6 * tf01;
      ctx.beginPath();
      ctx.moveTo(st.x + st.nx * rh, st.y + st.ny * rh);
      ctx.quadraticCurveTo(
        st.x + st.ux * bow,
        st.y + st.uy * bow,
        st.x - st.nx * rh,
        st.y - st.ny * rh,
      );
      ctx.stroke();
    }
    ctx.restore();
    plumePath();
    ctx.lineWidth = 1.38;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = c.outline;
    ctx.stroke();
    // Subtle overlapping lock-root tuck strokes so tufts layer over one another.
    if (tf01 > 0.12) {
      ctx.globalAlpha = 0.52 * tf01;
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      ctx.strokeStyle = c.outline;
      for (const locks of [plusLocks, minusLocks]) {
        for (let i = 0; i < locks.length - 1; i++) {
          const lk = locks[i];
          ctx.beginPath();
          ctx.moveTo(lk.vx, lk.vy);
          ctx.lineTo(lk.tuckX, lk.tuckY);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  } else {
    const tailPath = () => {
      ctx.beginPath();
      ctx.moveTo(tx0, ty0);
      ctx.bezierCurveTo(tc1x, tc1y, tc2x, tc2y, tx3, ty3);
    };
    ctx.lineCap = "round";
    tailPath();
    ctx.lineWidth = 22;
    ctx.strokeStyle = c.outline;
    ctx.stroke();
    tailPath();
    ctx.lineWidth = 19;
    const tg = ctx.createLinearGradient(tx0, ty0, tx3, ty3);
    tg.addColorStop(0, c.fur);
    tg.addColorStop(1, c.furDark);
    ctx.strokeStyle = tg;
    ctx.stroke();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = c.stripe;
    const ringHalf = 8.5;
    for (const t of [0.4, 0.58, 0.75, 0.9]) {
      const st = tailSample(t);
      ctx.beginPath();
      ctx.moveTo(st.x + st.nx * ringHalf, st.y + st.ny * ringHalf);
      ctx.lineTo(st.x - st.nx * ringHalf, st.y - st.ny * ringHalf);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Compute 4-beat lateral cat walk legs (nearHind: φ, nearFore: φ - 1.3, farHind: φ + π, farFore: φ + π - 1.3).
  const stepLift = -14 * Math.sin(clamp(stand / 0.5, 0, 1) * Math.PI);
  const hindLegs = [-1, 1].map((s) => {
    const isFar = s * f > 0.12;
    const sideSpread = s * (1 - af);
    const legPhase = pose.walkPhase + (isFar ? Math.PI : 0);
    const g = catStride(legPhase, pose.walkAmp * stand, f);
    const sx =
      cx +
      lerp(
        s * 44,
        -f * (isFar ? lerp(34, 29, arch) : lerp(39, 34, arch)) +
          sideSpread * 29,
        stand,
      );
    const sy =
      BASE_Y +
      lerp(-14, isFar ? lerp(-94, -108, arch) : lerp(-96, -110, arch), stand) +
      bodyBob;
    const px =
      cx +
      lerp(
        s * 49,
        -f * (isFar ? lerp(35, 36, arch) : lerp(53, 51, arch)) +
          sideSpread * 30 +
          f * g.swing,
        stand,
      );
    const py = BASE_Y + lerp(-4, (isFar ? -10 : -7) - g.lift, stand);
    return {
      s,
      isFar,
      sx,
      sy,
      px,
      py,
      bend: -f * (6.5 + g.kneeFlex) * stand,
      topW: lerp(24, 34, stand),
      botW: 21,
      pawTilt: g.pawTilt,
    };
  });
  const foreLegs = [-1, 1].map((s) => {
    const isFar = s * f > 0.12;
    const sideSpread = s * (1 - af);
    const sitRest = s === -1 ? layout.restPawL : layout.restPawR;
    const legPhase = pose.walkPhase - 1.3 + (isFar ? Math.PI : 0);
    const g = catStride(legPhase, pose.walkAmp * stand, f);
    const sx = lerp(
      hx + s * 24,
      cx +
        f * (isFar ? lerp(34, 28, arch) : lerp(27, 22, arch)) +
        sideSpread * 24,
      stand,
    );
    const sy =
      lerp(
        hy + 100,
        BASE_Y + (isFar ? lerp(-88, -106, arch) : lerp(-90, -110, arch)),
        stand,
      ) +
      bodyBob * stand;
    const px = lerp(
      sitRest.x - layout.hipX + cx,
      cx +
        f * (isFar ? lerp(46, 48, arch) : lerp(33, 38, arch)) +
        sideSpread * 24 +
        f * g.swing,
      stand,
    );
    const py =
      lerp(sitRest.y - 2, BASE_Y + (isFar ? -10 : -7) - g.lift, stand) +
      stepLift;
    return {
      s,
      isFar,
      sx,
      sy,
      px,
      py,
      bend: lerp(s * 5, f * (4.5 - g.kneeFlex * 0.7), stand),
      topW: lerp(24, 31, stand),
      botW: lerp(23, 21, stand),
      pawTilt: g.pawTilt,
    };
  });
  // 2. Far legs (behind torso when turned).
  if (stand > 0.08) {
    for (const h of hindLegs) {
      if (h.isFar) {
        drawTaperedLeg(
          ctx,
          c,
          h.sx,
          h.sy,
          h.px,
          h.py,
          h.bend,
          h.topW,
          h.botW,
          f,
          stand,
          h.pawTilt,
          true,
        );
      }
    }
    if (stand >= 0.35) {
      for (const fl of foreLegs) {
        if (fl.isFar) {
          drawTaperedLeg(
            ctx,
            c,
            fl.sx,
            fl.sy,
            fl.px,
            fl.py,
            fl.bend,
            fl.topW,
            fl.botW,
            f,
            stand,
            fl.pawTilt,
            true,
          );
        }
      }
    }
  }
  // 3. Plump, full-scale feline torso matching the main sitting cat's 1:1 volume.
  const headWR = lerp(61, hf >= 0 ? 54 : 52, ahf);
  const headWL = lerp(61, hf <= 0 ? 54 : 52, ahf);
  const sitNeckLX = hx - headWL * 0.615;
  const sitNeckLY = hy + 40;
  const sitNeckRX = hx + headWR * 0.615;
  const sitNeckRY = hy + 40;
  const standFrontSpan = lerp(56, 48, arch);
  const standBackSpan = lerp(24, 20, arch);
  const standTopRX =
    cx + 40 + (standFrontSpan - 40) * rFront - (40 - standBackSpan) * rBack;
  const standTopRY =
    BASE_Y -
    133 -
    7 * rFront +
    (lerp(-10, -54, arch) - 3.0 * fluff) * rBack +
    bodyBob;
  const standTopLX =
    cx - (40 + (standFrontSpan - 40) * lFront - (40 - standBackSpan) * lBack);
  const standTopLY =
    BASE_Y -
    133 -
    7 * lFront +
    (lerp(-10, -54, arch) - 3.0 * fluff) * lBack +
    bodyBob;
  const neckStand = smoothstep(0.24, 0.92, stand);
  const topRX = lerp(sitNeckRX, standTopRX, neckStand);
  const topRY = lerp(sitNeckRY, standTopRY, neckStand);
  const topLX = lerp(sitNeckLX, standTopLX, neckStand);
  const topLY = lerp(sitNeckLY, standTopLY, neckStand);
  const crestX = lerp(hx, cx - f * lerp(14, 10, arch), stand);
  const crestY =
    lerp(hy + 18, BASE_Y + lerp(-154, -208, arch) - 5.5 * fluff, stand) +
    bodyBob;
  const spineDir = f >= 0 ? 1 : -1;
  const spineSample = (s) => {
    const u = spineDir > 0 ? 1 - s : s;
    const om = 1 - u;
    const x = om * om * topLX + 2 * om * u * crestX + u * u * topRX;
    const y = om * om * topLY + 2 * om * u * crestY + u * u * topRY;
    const dx = 2 * om * (crestX - topLX) + 2 * u * (topRX - crestX);
    const dy = 2 * om * (crestY - topLY) + 2 * u * (topRY - crestY);
    const l = Math.hypot(dx, dy) || 1;
    return {
      x,
      y,
      nx: dy / l,
      ny: -dx / l,
      fx: (-spineDir * dx) / l,
      fy: (-spineDir * dy) / l,
    };
  };
  // 4 wider, soft-tipped dorsal hackle locks across nape -> withers -> arched crest,
  // plus 2 downward-swept upper-rump / croup locks flowing right into the puffed tail.
  const fluff01 = clamp(fluff, 0, 1);
  const dorsalLocks =
    fluff > 0.02
      ? [
          [0.26, 0.41, 0, 1.1, 3.5, 3.1],
          [0.41, 0.57, 1.1, 1.4, 4.7, 3.8],
          [0.57, 0.74, 1.4, 1.35, 5.5, 4.3],
          [0.74, 0.92, 1.35, 0, 4.4, 3.6],
        ].map(([s0, s1, val0, val1, peak, sw], idx) => {
          const sm = lerp(s0, s1, 0.58);
          const p0 = spineSample(s0);
          const pm = spineSample(sm);
          const p1 = spineSample(s1);
          const shimmer = Math.sin(now * 0.052 + idx * 1.6) * 0.2 * fluff01;
          const v0 = val0 * fluff;
          const v1 = val1 * fluff;
          const lift = (peak + shimmer) * fluff;
          const sweep = sw * clamp(fluff, 0, 1.1);
          return {
            ax: p0.x + p0.nx * v0,
            ay: p0.y + p0.ny * v0,
            cox: pm.x + pm.nx * (lift * 0.78),
            coy: pm.y + pm.ny * (lift * 0.78),
            kx: p1.x + p1.nx * lift + p1.fx * (sweep * 0.62),
            ky: p1.y + p1.ny * lift + p1.fy * (sweep * 0.62),
            cux: p1.x + p1.nx * ((lift + v1) * 0.62) + p1.fx * (sweep * 1.05),
            cuy: p1.y + p1.ny * ((lift + v1) * 0.62) + p1.fy * (sweep * 1.05),
            vx: p1.x + p1.nx * v1,
            vy: p1.y + p1.ny * v1,
            tuckX:
              p1.x + p1.nx * (v1 - 1.15 * fluff01) - p1.fx * (3.8 * fluff01),
            tuckY:
              p1.y + p1.ny * (v1 - 1.15 * fluff01) - p1.fy * (3.8 * fluff01),
          };
        })
      : null;
  const midFrontSpan = lerp(58, 49, arch);
  const midBackSpan = lerp(68, 58, arch);
  const midRX = lerp(
    cx + 86,
    cx + 55 + (midFrontSpan - 55) * rFront + (midBackSpan - 55) * rBack,
    stand,
  );
  const midRY =
    lerp(250, BASE_Y - 100 + 4 * rFront - lerp(14, 46, arch) * rBack, stand) +
    bodyBob * stand;
  const midLX = lerp(
    cx - 86,
    cx - (55 + (midFrontSpan - 55) * lFront + (midBackSpan - 55) * lBack),
    stand,
  );
  const midLY =
    lerp(250, BASE_Y - 100 + 4 * lFront - lerp(14, 46, arch) * lBack, stand) +
    bodyBob * stand;
  const botFrontSpan = lerp(44, 38, arch);
  const botBackSpan = lerp(57, 53, arch);
  const botRX = lerp(
    cx + 58,
    cx + 44 + (botFrontSpan - 44) * rFront + (botBackSpan - 44) * rBack,
    stand,
  );
  const botRY =
    lerp(BASE_Y - 3, BASE_Y - lerp(62, 68, arch) - 10 * rBack, stand) +
    bodyBob * stand;
  const botLX = lerp(
    cx - 58,
    cx - (44 + (botFrontSpan - 44) * lFront + (botBackSpan - 44) * lBack),
    stand,
  );
  const botLY =
    lerp(BASE_Y - 3, BASE_Y - lerp(62, 68, arch) - 10 * lBack, stand) +
    bodyBob * stand;
  // Natural feline belly: slopes gently from higher hind groin down to fuller chest sternum.
  const bellyRY =
    lerp(BASE_Y + 3, BASE_Y + lerp(-65, -98, arch) - 9 * rBack, stand) +
    bodyBob * stand;
  const bellyLY =
    lerp(BASE_Y + 3, BASE_Y + lerp(-65, -98, arch) - 9 * lBack, stand) +
    bodyBob * stand;
  const rCtrl1X = lerp(topRX, midRX - 6, 0.45);
  const rCtrl1Y = lerp(topRY + 52 * (1 - stand), midRY - 18, stand);
  const lCtrl1X = lerp(topLX, midLX + 6, 0.45);
  const lCtrl1Y = lerp(topLY + 52 * (1 - stand), midLY - 18, stand);
  const rumpSide = spineDir < 0 ? 1 : -1;
  const rumpP0X = rumpSide > 0 ? topRX : topLX;
  const rumpP0Y = rumpSide > 0 ? topRY : topLY;
  const rumpP1X = rumpSide > 0 ? rCtrl1X : lCtrl1X;
  const rumpP1Y = rumpSide > 0 ? rCtrl1Y : lCtrl1Y;
  const rumpP2X = rumpSide > 0 ? midRX : midLX;
  const rumpP2Y = rumpSide > 0 ? midRY : midLY;
  const rumpP3X = rumpSide > 0 ? botRX : botLX;
  const rumpP3Y = rumpSide > 0 ? botRY : botLY;
  const rumpSample = (w) => {
    const om = 1 - w;
    const x =
      om * om * om * rumpP0X +
      3 * om * om * w * rumpP1X +
      3 * om * w * w * rumpP2X +
      w * w * w * rumpP3X;
    const y =
      om * om * om * rumpP0Y +
      3 * om * om * w * rumpP1Y +
      3 * om * w * w * rumpP2Y +
      w * w * w * rumpP3Y;
    const dx =
      3 * om * om * (rumpP1X - rumpP0X) +
      6 * om * w * (rumpP2X - rumpP1X) +
      3 * w * w * (rumpP3X - rumpP2X);
    const dy =
      3 * om * om * (rumpP1Y - rumpP0Y) +
      6 * om * w * (rumpP2Y - rumpP1Y) +
      3 * w * w * (rumpP3Y - rumpP2Y);
    const l = Math.hypot(dx, dy) || 1;
    return {
      x,
      y,
      nx: (rumpSide * dy) / l,
      ny: (-rumpSide * dx) / l,
      fx: dx / l,
      fy: dy / l,
    };
  };
  const croupSplitW = 0.4;
  const croupLocks =
    fluff > 0.02
      ? [
          [0.05, 0.22, 0, 0.95, 3.5, 3.1],
          [0.22, croupSplitW, 0.95, 0, 2.9, 2.7],
        ].map(([w0, w1, val0, val1, peak, sw], idx) => {
          const wm = lerp(w0, w1, 0.58);
          const p0 = rumpSample(w0);
          const pm = rumpSample(wm);
          const p1 = rumpSample(w1);
          const shimmer = Math.sin(now * 0.05 + idx * 1.9 + 3) * 0.14 * fluff01;
          const v0 = val0 * fluff;
          const v1 = val1 * fluff;
          const lift = (peak + shimmer) * fluff;
          const sweep = sw * clamp(fluff, 0, 1.1);
          return {
            ax: p0.x + p0.nx * v0,
            ay: p0.y + p0.ny * v0,
            cox: pm.x + pm.nx * (lift * 0.78),
            coy: pm.y + pm.ny * (lift * 0.78),
            kx: p1.x + p1.nx * lift + p1.fx * (sweep * 0.62),
            ky: p1.y + p1.ny * lift + p1.fy * (sweep * 0.62),
            cux: p1.x + p1.nx * ((lift + v1) * 0.62) + p1.fx * (sweep * 1.05),
            cuy: p1.y + p1.ny * ((lift + v1) * 0.62) + p1.fy * (sweep * 1.05),
            vx: p1.x + p1.nx * v1,
            vy: p1.y + p1.ny * v1,
            tuckX:
              p1.x + p1.nx * (v1 - 0.85 * fluff01) - p1.fx * (2.6 * fluff01),
            tuckY:
              p1.y + p1.ny * (v1 - 0.85 * fluff01) - p1.fy * (2.6 * fluff01),
          };
        })
      : null;
  // Exact de Casteljau remainder of the lower haunch cubic on `[croupSplitW, 1]`.
  const dcA0X = lerp(rumpP0X, rumpP1X, croupSplitW);
  const dcA0Y = lerp(rumpP0Y, rumpP1Y, croupSplitW);
  const dcA1X = lerp(rumpP1X, rumpP2X, croupSplitW);
  const dcA1Y = lerp(rumpP1Y, rumpP2Y, croupSplitW);
  const dcA2X = lerp(rumpP2X, rumpP3X, croupSplitW);
  const dcA2Y = lerp(rumpP2Y, rumpP3Y, croupSplitW);
  const dcB1X = lerp(dcA1X, dcA2X, croupSplitW);
  const dcB1Y = lerp(dcA1Y, dcA2Y, croupSplitW);
  const torsoPath = () => {
    ctx.beginPath();
    ctx.moveTo(topLX, topLY);
    if (dorsalLocks) {
      if (spineDir < 0) {
        const uA = 0.26;
        const uB = 0.92;
        ctx.quadraticCurveTo(
          lerp(topLX, crestX, uA),
          lerp(topLY, crestY, uA),
          dorsalLocks[0].ax,
          dorsalLocks[0].ay,
        );
        for (const lk of dorsalLocks) {
          ctx.quadraticCurveTo(lk.cox, lk.coy, lk.kx, lk.ky);
          ctx.quadraticCurveTo(lk.cux, lk.cuy, lk.vx, lk.vy);
        }
        ctx.quadraticCurveTo(
          lerp(crestX, topRX, uB),
          lerp(crestY, topRY, uB),
          topRX,
          topRY,
        );
      } else {
        const uA = 1 - 0.92;
        const uB = 1 - 0.26;
        const last = dorsalLocks[dorsalLocks.length - 1];
        ctx.quadraticCurveTo(
          lerp(topLX, crestX, uA),
          lerp(topLY, crestY, uA),
          last.vx,
          last.vy,
        );
        for (let i = dorsalLocks.length - 1; i >= 0; i--) {
          const lk = dorsalLocks[i];
          ctx.quadraticCurveTo(lk.cux, lk.cuy, lk.kx, lk.ky);
          ctx.quadraticCurveTo(lk.cox, lk.coy, lk.ax, lk.ay);
        }
        ctx.quadraticCurveTo(
          lerp(crestX, topRX, uB),
          lerp(crestY, topRY, uB),
          topRX,
          topRY,
        );
      }
    } else {
      ctx.quadraticCurveTo(crestX, crestY, topRX, topRY);
    }
    if (croupLocks && rumpSide > 0) {
      ctx.quadraticCurveTo(
        lerp(rumpP0X, dcA0X, 0.12),
        lerp(rumpP0Y, dcA0Y, 0.12),
        croupLocks[0].ax,
        croupLocks[0].ay,
      );
      for (const lk of croupLocks) {
        ctx.quadraticCurveTo(lk.cox, lk.coy, lk.kx, lk.ky);
        ctx.quadraticCurveTo(lk.cux, lk.cuy, lk.vx, lk.vy);
      }
      ctx.bezierCurveTo(dcB1X, dcB1Y, dcA2X, dcA2Y, botRX, botRY);
    } else {
      ctx.bezierCurveTo(rCtrl1X, rCtrl1Y, midRX, midRY, botRX, botRY);
    }
    ctx.bezierCurveTo(
      lerp(botRX, cx + 12, 0.55),
      bellyRY,
      lerp(botLX, cx - 12, 0.55),
      bellyLY,
      botLX,
      botLY,
    );
    if (croupLocks && rumpSide < 0) {
      const lastCroup = croupLocks[croupLocks.length - 1];
      ctx.bezierCurveTo(dcA2X, dcA2Y, dcB1X, dcB1Y, lastCroup.vx, lastCroup.vy);
      for (let i = croupLocks.length - 1; i >= 0; i--) {
        const lk = croupLocks[i];
        ctx.quadraticCurveTo(lk.cux, lk.cuy, lk.kx, lk.ky);
        ctx.quadraticCurveTo(lk.cox, lk.coy, lk.ax, lk.ay);
      }
      ctx.quadraticCurveTo(
        lerp(rumpP0X, dcA0X, 0.12),
        lerp(rumpP0Y, dcA0Y, 0.12),
        topLX,
        topLY,
      );
    } else {
      ctx.bezierCurveTo(midLX, midLY, lCtrl1X, lCtrl1Y, topLX, topLY);
    }
    ctx.closePath();
  };
  torsoPath();
  ctx.fillStyle = c.fur;
  ctx.fill();
  ctx.save();
  torsoPath();
  ctx.clip();
  const shadeTop = Math.max(crestY + 34, hy + 56);
  const bellyShade = ctx.createLinearGradient(cx, shadeTop, cx, BASE_Y);
  bellyShade.addColorStop(0, "rgba(0, 0, 0, 0)");
  bellyShade.addColorStop(1, "rgba(0, 0, 0, 0.15)");
  ctx.fillStyle = bellyShade;
  ctx.fillRect(cx - 110, shadeTop, 220, Math.max(10, BASE_Y - shadeTop + 10));
  // Flank stripes taper out above the haunch/shoulder roots so near limbs never stamp over stripes.
  ctx.fillStyle = c.stripe;
  if (stand < 0.85) {
    ctx.globalAlpha = 1 - smoothstep(0.35, 0.85, stand);
    for (const s of [-1, 1]) {
      for (const [yy, len] of [
        [198, 24],
        [222, 30],
        [248, 30],
        [272, 24],
      ]) {
        const edge = cx + s * 84;
        ctx.beginPath();
        ctx.moveTo(edge, yy - 5);
        ctx.quadraticCurveTo(
          edge - s * len,
          yy + 2,
          edge - s * (len + 7),
          yy + 7,
        );
        ctx.quadraticCurveTo(edge - s * len, yy + 9, edge, yy + 5);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  if (stand > 0.25 && af > 0.3) {
    ctx.globalAlpha = smoothstep(0.25, 0.75, stand) * smoothstep(0.3, 0.82, af);
    for (const [offX, topOff, len] of [
      [-35, 14, 38],
      [-16, 4, 46],
      [3, 4, 46],
      [21, 12, 36],
    ]) {
      const sx = crestX + offX;
      const sy = crestY + topOff * (0.4 + 0.6 * arch);
      ctx.beginPath();
      ctx.moveTo(sx - 4.8, sy - 4);
      ctx.quadraticCurveTo(sx - 6, sy + len * 0.55, sx - 0.5, sy + len);
      ctx.quadraticCurveTo(sx + 4.8, sy + len * 0.55, sx + 4.8, sy - 4);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (fluff01 > 0.08) {
    // Soft dorsal crest rim sheen so fluffed fur catches light on dark & tabby coats alike.
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const sp = spineSample(0.28 + (i / 8) * 0.6);
      const lx = sp.x - sp.nx * 2.2;
      const ly = sp.y - sp.ny * 2.2;
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    ctx.globalAlpha = 0.2 * fluff01;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.strokeStyle = c.furLight;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  torsoPath();
  ctx.lineWidth = 1.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  if (dorsalLocks && fluff01 > 0.12) {
    ctx.save();
    ctx.globalAlpha = 0.56 * fluff01;
    ctx.lineWidth = 1.12;
    ctx.lineCap = "round";
    ctx.strokeStyle = c.outline;
    for (let i = 0; i < dorsalLocks.length - 1; i++) {
      const lk = dorsalLocks[i];
      ctx.beginPath();
      ctx.moveTo(lk.vx, lk.vy);
      ctx.lineTo(lk.tuckX, lk.tuckY);
      ctx.stroke();
    }
    if (croupLocks) {
      for (let i = 0; i < croupLocks.length - 1; i++) {
        const lk = croupLocks[i];
        ctx.beginPath();
        ctx.moveTo(lk.vx, lk.vy);
        ctx.lineTo(lk.tuckX, lk.tuckY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  // 4. Near hind legs (or sitting hind paws when stand <= 0.08), and near forelegs if stand >= 0.35.
  if (stand <= 0.08) {
    for (const px of [cx - 49, cx + 49]) {
      ctx.beginPath();
      ctx.ellipse(px, BASE_Y - 2, 13.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = c.paw;
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = c.outline;
      ctx.stroke();
    }
  } else {
    for (const h of hindLegs) {
      if (!h.isFar) {
        drawTaperedLeg(
          ctx,
          c,
          h.sx,
          h.sy,
          h.px,
          h.py,
          h.bend,
          h.topW,
          h.botW,
          f,
          stand,
          h.pawTilt,
          false,
        );
      }
    }
  }
  const drawNearForelegs = () => {
    if (stand < 0.16) {
      drawForeleg(
        ctx,
        c,
        foreLegs[0].sx,
        foreLegs[0].sy,
        foreLegs[0].px,
        foreLegs[0].py + 2,
        "L",
      );
      drawForeleg(
        ctx,
        c,
        foreLegs[1].sx,
        foreLegs[1].sy,
        foreLegs[1].px,
        foreLegs[1].py + 2,
        "R",
      );
      return;
    }
    for (const fl of foreLegs) {
      if (!fl.isFar || stand < 0.35) {
        drawTaperedLeg(
          ctx,
          c,
          fl.sx,
          fl.sy,
          fl.px,
          fl.py,
          fl.bend,
          fl.topW,
          fl.botW,
          f,
          stand,
          fl.pawTilt,
          false,
        );
      }
    }
  };
  if (stand >= 0.35) {
    drawNearForelegs();
  }
  // 5. Continuous 3D-turning head, ears, orbiting eyes, nose, mouth, and whiskers (1:1 main-cat scale).
  const drawOneEar = (s, onTop) => {
    const earX = -5 * hf + s * lerp(35, 14, ahf);
    const isFarEar = s * hf > 0.15;
    const earY = lerp(-31, isFarEar ? -37 : -33, ahf);
    const sc = lerp(1, isFarEar ? 0.91 : 0.98, ahf);
    const pinBack = isFarEar ? -hf * 0.1 * arch : -hf * 0.24 * arch;
    ctx.save();
    ctx.translate(earX, earY);
    ctx.rotate(pinBack + (s === 1 ? twitch * (1 - ahf) : 0));
    ctx.scale(sc, sc);
    const eOutline = () => {
      ctx.beginPath();
      ctx.moveTo(-s * 24, 10);
      ctx.bezierCurveTo(-s * 12, -16, s * 1, -44, s * 11, -47);
      ctx.quadraticCurveTo(s * 17, -48, s * 19, -40);
      ctx.bezierCurveTo(s * 24, -18, s * 24, 6, s * 21, onTop ? 14 : 22);
    };
    eOutline();
    ctx.closePath();
    const eg = ctx.createLinearGradient(0, -47, 0, 20);
    eg.addColorStop(0, c.furDark);
    eg.addColorStop(1, c.fur);
    ctx.fillStyle = eg;
    ctx.fill();
    if (!isFarEar || ahf < 0.72) {
      ctx.beginPath();
      ctx.moveTo(-s * 8, 6);
      ctx.quadraticCurveTo(s * 4, -22, s * 12, -35);
      ctx.quadraticCurveTo(s * 17, -14, s * 14, 12);
      ctx.closePath();
      ctx.globalAlpha = 0.55 * (isFarEar ? 1 - ahf : 1);
      ctx.fillStyle = c.innerEar;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    eOutline();
    if (!onTop) ctx.closePath();
    ctx.lineWidth = 1.4 / sc;
    ctx.lineCap = "round";
    ctx.strokeStyle = c.outline;
    ctx.stroke();
    ctx.restore();
  };
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(headRot);
  // Ears behind head (both when front-facing; far ear only when turned in profile).
  for (const s of [-1, 1]) {
    const isNearTurned = ahf >= 0.35 && s * hf <= 0;
    if (!isNearTurned) drawOneEar(s, false);
  }
  morphHeadPath(ctx, hf, headFluff);
  ctx.fillStyle = c.fur;
  ctx.fill();
  ctx.save();
  morphHeadPath(ctx, hf, headFluff);
  ctx.clip();
  // Forehead & cheek tabby markings shifting with `hf` (no pale chin blotch).
  ctx.fillStyle = c.stripe;
  const crownShift = hf * 18;
  const hTop = lerp(46, 45, ahf);
  ctx.beginPath();
  ctx.moveTo(crownShift, -hTop);
  ctx.quadraticCurveTo(crownShift + 4.5, -hTop + 18, crownShift, -hTop + 34);
  ctx.quadraticCurveTo(crownShift - 4.5, -hTop + 18, crownShift, -hTop);
  ctx.fill();
  for (const s of [-1, 1]) {
    const sx = crownShift + s * lerp(13, 12.5, ahf);
    ctx.beginPath();
    ctx.moveTo(sx, -hTop + 1);
    ctx.quadraticCurveTo(sx + s * 5, -hTop + 17, sx, -hTop + 31);
    ctx.quadraticCurveTo(sx + s * 8.5, -hTop + 18, sx + s * 5, -hTop + 1);
    ctx.closePath();
    ctx.fill();
    const cheekVis = clamp(1 - Math.max(0, s * hf) * 1.3, 0, 1);
    if (cheekVis > 0.04) {
      ctx.globalAlpha = cheekVis;
      const edgeX = s * lerp(61, 52, ahf);
      for (const cyOff of [lerp(4, 7, ahf), lerp(14, 19, ahf)]) {
        ctx.beginPath();
        ctx.moveTo(edgeX, cyOff + 3.5);
        ctx.quadraticCurveTo(
          edgeX - s * 17,
          cyOff + 1,
          edgeX - s * 28,
          cyOff - 1.2,
        );
        ctx.quadraticCurveTo(edgeX - s * 16, cyOff + 5.2, edgeX, cyOff + 7.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  // Orbiting 3D eyes (`s = -1` left, `s = +1` right), keeping full 1:1 vertical eye height.
  for (const s of [-1, 1]) {
    const ex = 29.5 * hf + s * lerp(22, 14.2, ahf);
    const ey = lerp(1, 2.4 - s * hf * 0.6, ahf);
    const rx = lerp(14.5, 10.9, ahf) - s * hf * 3.3;
    const ry = lerp(14, 14, ahf) - s * hf * 0.6;
    ctx.save();
    ctx.translate(ex, ey);
    if (blink > 0.88 && scowl < 0.1) {
      ctx.beginPath();
      ctx.moveTo(-rx * 0.88, 1);
      ctx.quadraticCurveTo(0, 4.5, rx * 0.88, 1);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.strokeStyle = c.outline;
      ctx.stroke();
    } else {
      ctx.scale(1, 1 - (scowl < 0.1 ? blink * 0.88 : 0));
      const ePath = () => {
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      };
      const outerY = lerp(-ry - 2.5, -ry * 0.62, scowl);
      const innerY = lerp(-ry - 2.5, ry * 0.36, scowl);
      const leftY = s === -1 ? outerY : innerY;
      const rightY = s === -1 ? innerY : outerY;
      // Clip the entire eye below the diagonal scowl brow so no round eyelid arc
      // appears above the angry brow line (crisp Clack-Clack D-wedge glare).
      ctx.save();
      if (scowl > 0.02) {
        ctx.beginPath();
        ctx.moveTo(-rx - 4, leftY);
        ctx.lineTo(rx + 4, rightY);
        ctx.lineTo(rx + 4, ry + 4);
        ctx.lineTo(-rx - 4, ry + 4);
        ctx.closePath();
        ctx.clip();
      }
      ePath();
      const ig = ctx.createRadialGradient(0, 3, 1.5, 0, 0, ry);
      ig.addColorStop(0, c.iris[0]);
      ig.addColorStop(0.7, c.iris[1]);
      ig.addColorStop(1, c.iris[2]);
      ctx.fillStyle = ig;
      ctx.fill();
      ctx.save();
      ePath();
      ctx.clip();
      const pOffX = clamp(hf * rx * 0.36, -rx * 0.44, rx * 0.44);
      const pOffY = lerp(0.8, 0.6 + scowl * 1.1, ahf);
      ctx.fillStyle = c.pupil;
      ctx.beginPath();
      ctx.ellipse(
        pOffX,
        pOffY,
        Math.max(2.3, rx * 0.35),
        ry * 0.72,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      const lid = ctx.createLinearGradient(0, -ry, 0, -ry * 0.25);
      lid.addColorStop(0, "rgba(0, 0, 0, 0.28)");
      lid.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = lid;
      ctx.fillRect(-rx - 1, -ry - 1, rx * 2 + 2, ry * 0.85);
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.arc(
        pOffX - rx * 0.19,
        pOffY - ry * 0.3 + scowl * 1.4,
        Math.max(1.3, rx * 0.17),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
      ePath();
      ctx.lineWidth = 1.45;
      ctx.strokeStyle = c.outline;
      ctx.stroke();
      ctx.restore();
      if (scowl > 0.02) {
        ctx.save();
        ePath();
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(-rx - 2, leftY);
        ctx.lineTo(rx + 2, rightY);
        ctx.lineWidth = 1.85;
        ctx.lineCap = "round";
        ctx.strokeStyle = c.outline;
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.restore();
  // Head outline (open across the internal neck join, matching `morphHeadPath` identically).
  traceOpenHeadOutline(ctx, hf, headFluff);
  ctx.lineWidth = 1.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  // Near ear drawn seamlessly on top of skull once turned (`ahf >= 0.35`).
  for (const s of [-1, 1]) {
    if (ahf >= 0.35 && s * hf <= 0) drawOneEar(s, true);
  }
  // Nose, `:3` smile, and whiskers orbiting cleanly inside the full-scale muzzle/chin outline.
  const nx = hf * 43.2;
  const ny = lerp(17.5, 21.0, ahf);
  ctx.beginPath();
  ctx.moveTo(nx - lerp(3.6, 2.8, ahf), ny - 2.1);
  ctx.quadraticCurveTo(nx, ny - 3.4, nx + lerp(3.6, 2.9, ahf), ny - 1.9);
  ctx.quadraticCurveTo(nx + 2.1, ny + 2.0, nx, ny + 2.7);
  ctx.quadraticCurveTo(nx - 2.1, ny + 2.0, nx - lerp(3.6, 2.8, ahf), ny - 2.1);
  ctx.closePath();
  ctx.fillStyle = c.nose;
  ctx.fill();
  const mouthY = ny + lerp(6, 5.6, ahf);
  const mSpanL = lerp(7, hf >= 0 ? 13 : 4.4, ahf);
  const mSpanR = lerp(7, hf <= 0 ? 13 : 4.4, ahf);
  const mMidX = nx - hf * 4.4;
  ctx.beginPath();
  if (ahf < 0.65) {
    ctx.moveTo(nx, ny + 2.6);
    ctx.lineTo(mMidX, mouthY);
  }
  ctx.moveTo(mMidX - mSpanL, mouthY + 1.4);
  ctx.quadraticCurveTo(mMidX - mSpanL * 0.45, mouthY + 4.8, mMidX, mouthY);
  ctx.quadraticCurveTo(
    mMidX + mSpanR * 0.45,
    mouthY + 4.8,
    mMidX + mSpanR,
    mouthY + 1.4,
  );
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  ctx.lineWidth = 1.45;
  ctx.lineCap = "round";
  ctx.strokeStyle = c.whisker;
  for (const s of [-1, 1]) {
    const farAmt = Math.max(0, s * hf);
    const nearAmt = Math.max(0, -s * hf);
    const vis = clamp(1 - (farAmt - 0.46) / 0.24, 0, 1);
    if (vis <= 0.03) continue;
    ctx.globalAlpha = vis;
    const wx0 = mMidX + s * (27 - 14 * nearAmt - 22 * farAmt);
    const wx1 = mMidX + s * (52 - 9 * nearAmt - 40 * farAmt);
    for (const [dy0, dy1] of [
      [-2.8, -4],
      [2.8, 4.5],
      [8.2, 13],
    ]) {
      ctx.beginPath();
      ctx.moveTo(wx0, mouthY + dy0);
      ctx.lineTo(wx1, mouthY + dy1);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  return stand < 0.35 ? drawNearForelegs : null;
}
/** Hind paws tucked at the base of the body. */
function drawHindPaws(ctx, c, hipX = DEFAULT_HIP_X) {
  for (const x of [hipX - 49, hipX + 49]) {
    ctx.beginPath();
    ctx.ellipse(x, BASE_Y - 2, 13.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = c.paw;
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = c.outline;
    ctx.stroke();
  }
}
/** Draws the 3D perspective mechanical keyboard with depressing keycaps. */
function drawKeyboard(ctx, layout, keycaps, pressed, now) {
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.beginPath();
  ctx.ellipse(
    (layout.kbBotL + layout.kbBotR) * 0.5,
    373,
    154,
    9,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  const padT = 5;
  const padB = 7;
  const tlX = layout.kbTopL - 7;
  const trX = layout.kbTopR + 7;
  const blX = layout.kbBotL - 9;
  const brX = layout.kbBotR + 9;
  const topY = KB_TOP_Y - padT;
  const deckBotY = KB_BOT_Y + padB;
  const lipBotY = deckBotY + 7;
  ctx.fillStyle = "#1b1d20";
  ctx.beginPath();
  ctx.moveTo(blX, deckBotY - 2);
  ctx.lineTo(brX, deckBotY - 2);
  ctx.lineTo(brX, lipBotY - 2);
  ctx.quadraticCurveTo(brX, lipBotY, brX - 4, lipBotY);
  ctx.lineTo(blX + 4, lipBotY);
  ctx.quadraticCurveTo(blX, lipBotY, blX, lipBotY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2d3035";
  ctx.beginPath();
  ctx.moveTo(tlX + 3, topY);
  ctx.lineTo(trX - 3, topY);
  ctx.quadraticCurveTo(trX, topY, trX + 1, topY + 3);
  ctx.lineTo(brX, deckBotY - 2);
  ctx.quadraticCurveTo(brX, deckBotY, brX - 4, deckBotY);
  ctx.lineTo(blX + 4, deckBotY);
  ctx.quadraticCurveTo(blX, deckBotY, blX, deckBotY - 2);
  ctx.lineTo(tlX - 1, topY + 3);
  ctx.quadraticCurveTo(tlX, topY, tlX + 3, topY);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "#16181b";
  ctx.stroke();
  const rows = RAW_ROWS.length;
  for (const k of keycaps) {
    const exp = pressed.get(k.id) ?? 0;
    const active = exp > now ? clamp((exp - now) / 170, 0, 1) : 0;
    const pressDy = active * 1.9;
    const t0 = (k.row + 0.09) / rows;
    const t1 = (k.row + 0.91) / rows;
    const [l0, r0, y0] = rowSpan(layout, t0);
    const [l1, r1, y1] = rowSpan(layout, t1);
    const gap = 1.1;
    const x00 = l0 + (r0 - l0) * k.u0 + gap;
    const x01 = l0 + (r0 - l0) * k.u1 - gap;
    const x10 = l1 + (r1 - l1) * k.u0 + gap;
    const x11 = l1 + (r1 - l1) * k.u1 - gap;
    const skirtH = Math.max(0.6, 2.2 - pressDy);
    ctx.fillStyle =
      k.kind === "accent"
        ? "#a87930"
        : k.kind === "mod"
          ? "#a9a59c"
          : "#bcb8ae";
    ctx.beginPath();
    ctx.moveTo(x10, y1 + pressDy);
    ctx.lineTo(x11, y1 + pressDy);
    ctx.lineTo(x11, y1 + pressDy + skirtH);
    ctx.lineTo(x10, y1 + pressDy + skirtH);
    ctx.closePath();
    ctx.fill();
    if (k.kind === "accent") {
      ctx.fillStyle = active > 0.1 ? "#c68f38" : "#dfb05c";
    } else if (k.kind === "mod") {
      ctx.fillStyle = active > 0.1 ? "#c4bfb4" : "#e3e0d7";
    } else {
      ctx.fillStyle = active > 0.1 ? "#d4cfc2" : "#f6f4ee";
    }
    ctx.beginPath();
    ctx.moveTo(x00, y0 + pressDy);
    ctx.lineTo(x01, y0 + pressDy);
    ctx.lineTo(x11, y1 + pressDy);
    ctx.lineTo(x10, y1 + pressDy);
    ctx.closePath();
    ctx.fill();
    if (k.label.length <= 2) {
      ctx.fillStyle = k.kind === "accent" ? "#5a3d14" : "#78746c";
      ctx.font = "600 6.2px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(k.label, k.cx, (y0 + y1) * 0.5 + pressDy + 0.3);
    }
  }
  ctx.restore();
}
/** Draws the angled ergonomic wireless mouse at (mx, my). */
function drawMouse(ctx, layout, mx, my, clickKind, clickPulse) {
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(layout.mouseTilt);
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.beginPath();
  ctx.ellipse(layout.tailDir, 5, 22, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  const bodyShape = (dy) => {
    ctx.beginPath();
    ctx.moveTo(0, -28 + dy);
    ctx.bezierCurveTo(18, -28 + dy, 22, -10 + dy, 20, 12 + dy);
    ctx.bezierCurveTo(19, 25 + dy, 10, 30 + dy, 0, 30 + dy);
    ctx.bezierCurveTo(-10, 30 + dy, -19, 25 + dy, -20, 12 + dy);
    ctx.bezierCurveTo(-22, -10 + dy, -18, -28 + dy, 0, -28 + dy);
    ctx.closePath();
  };
  bodyShape(3);
  ctx.fillStyle = "#b7b1a6";
  ctx.fill();
  bodyShape(0);
  const mg = ctx.createLinearGradient(-14, -26, 14, 28);
  mg.addColorStop(0, "#fcfbf7");
  mg.addColorStop(1, "#e5e1d7");
  ctx.fillStyle = mg;
  ctx.fill();
  if (clickPulse > 0.05 && clickKind && clickKind !== "scroll") {
    ctx.save();
    bodyShape(0);
    ctx.clip();
    ctx.fillStyle = `rgba(223, 166, 78, ${0.55 * clickPulse})`;
    ctx.fillRect(
      clickKind === "left" ? layout.leftClickX : layout.rightClickX,
      0,
      24,
      32,
    );
    ctx.restore();
  }
  bodyShape(0);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "#5c4e41";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-20, 2);
  ctx.quadraticCurveTo(0, -1, 20, 2);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 29);
  ctx.lineWidth = 1.0;
  ctx.strokeStyle = "#9c9589";
  ctx.stroke();
  ctx.fillStyle =
    clickKind === "scroll" && clickPulse > 0 ? "#e8590c" : "#d9a24b";
  ctx.beginPath();
  ctx.roundRect(-2.8, 7, 5.6, 11, 2.8);
  ctx.fill();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = "#6e4c1b";
  ctx.stroke();
  ctx.restore();
}
/** Draws floating 3D keycap bubbles (like L, K, C, A in Clack-Clack). */
function drawBubbles(ctx, bubbles) {
  for (const b of bubbles) {
    const t = b.age / b.life;
    const alpha = t < 0.15 ? t / 0.15 : 1 - Math.pow((t - 0.15) / 0.85, 1.6);
    const scale = t < 0.12 ? 0.7 + 0.3 * (t / 0.12) : 1;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(b.x, b.y);
    ctx.scale(scale, scale);
    const w = b.label.length > 2 ? 42 : 33;
    const h = 32;
    ctx.fillStyle = "#8d8a82";
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2 + 3, w, h, 8);
    ctx.fill();
    ctx.fillStyle = "#fbfaf6";
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "#6b675f";
    ctx.stroke();
    ctx.fillStyle = "#26282b";
    ctx.font = "700 13.5px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.label, 0, 1);
    ctx.restore();
  }
}
const HEART_LIFE = 1.5;
const BLINK_MS = 145;
const SLOW_BLINK_MS = 720;
const TWITCH_MS = 210;
const FLICK_MS = 520;
const YAWN_MS = 1500;
const PET_HOLD_MS = 650;
/** Small pink hearts floating up from the cat's head while it is being petted. */
function drawHearts(ctx, hearts) {
  for (const h of hearts) {
    const t = clamp(h.age / HEART_LIFE, 0, 1);
    const alpha = smoothstep(0, 0.12, t) * (1 - smoothstep(0.55, 1, t));
    const size = 0.75 + 0.25 * smoothstep(0, 0.2, t);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(h.x + Math.sin(h.age * 3.2 + h.phase) * 4, h.y);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-14, -2, -7, -13, 0, -5);
    ctx.bezierCurveTo(7, -13, 14, -2, 0, 7);
    ctx.closePath();
    ctx.fillStyle = "#f27c97";
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "#b8485f";
    ctx.stroke();
    ctx.restore();
  }
}
/** Creates a live 60fps procedural Clack-Clack cat `<canvas>` companion, drawn
 * in the page's current coat (see `setCoat`). */
export function createClackTabby(className = "clack-pet") {
  const canvas = document.createElement("canvas");
  canvas.className = className;
  canvas.setAttribute("aria-hidden", "true");
  let mirrored = activeMirrored;
  let activeSet = mirrored ? MIRRORED_KEYS : STANDARD_KEYS;
  let layout = deskLayout(mirrored);
  let leanX = 0;
  let targetLeanX = 0;
  let headTilt = 0;
  let targetTilt = 0;
  let pupilX = 0;
  let pupilY = 0.22;
  let targetPupilX = 0;
  let targetPupilY = 0.22;
  let mouseX = layout.mouseBaseX;
  let mouseY = MOUSE_BASE_Y;
  let targetMouseX = layout.mouseBaseX;
  let targetMouseY = MOUSE_BASE_Y;
  let mousingUntil = 0;
  let reach = 0;
  let keyboard = null;
  let lastPaint = -Infinity;
  let clickKind = null;
  let clickUntil = 0;
  let pawLX = layout.restPawL.x;
  let pawLY = layout.restPawL.y;
  let pawRX = layout.restPawR.x;
  let pawRY = layout.restPawR.y;
  // How far (0..1) each paw's toes are tucked: the paw that is not striking
  // curls slightly while the other types.
  let curlL = 0;
  let curlR = 0;
  let strikeSide = null;
  let strikeTarget = { x: layout.restPawL.x, y: layout.restPawL.y };
  let strikeUntil = 0;
  let nextHand = "L";
  let happyUntil = 0;
  let errorUntil = 0;
  let nextBlinkAt = performance.now() + 2200;
  let blinkMs = BLINK_MS;
  let nextTwitchAt = performance.now() + 3400;
  let nextFlickAt = performance.now() + 5200;
  let yawnAt = null;
  let yawned = false;
  let petUntil = 0;
  let petAmt = 0;
  let nextHeartAt = 0;
  let headAt = { x: layout.hipX, y: 104 };
  let lastActivityAt = performance.now();
  let sleepAmt = 0;
  let nextZAt = 0;
  let zBigToggle = false;
  let handover = null;
  let cursorLX = layout.hipX;
  let cursorLY = 140;
  let smoothCursorX = layout.hipX;
  let smoothCursorY = 140;
  let cursorActiveUntil = 0;
  let hasCursorPos = false;
  let chaseAmt = 0;
  const pressedKeys = new Map();
  const bubbles = [];
  const hearts = [];
  const sleepZs = [];
  const clickRings = [];
  const keyTimers = [];
  const markActive = (now) => {
    lastActivityAt = now;
  };
  const applyMirrored = (on) => {
    const next = Boolean(on);
    if (mirrored === next) return;
    mirrored = next;
    activeSet = mirrored ? MIRRORED_KEYS : STANDARD_KEYS;
    layout = deskLayout(mirrored);
    keyboard = null;
    lastPaint = -Infinity;
    reach = leanX = targetLeanX = headTilt = targetTilt = 0;
    clearKeyQueue();
    pressedKeys.clear();
    strikeSide = null;
    strikeUntil = 0;
    mousingUntil = 0;
    headAt = { x: layout.hipX, y: 104 };
    strikeTarget = { x: layout.restPawL.x, y: layout.restPawL.y };
    pawLX = layout.restPawL.x;
    pawLY = layout.restPawL.y;
    pawRX = layout.restPawR.x;
    pawRY = layout.restPawR.y;
    mouseX = layout.mouseBaseX;
    mouseY = MOUSE_BASE_Y;
    targetMouseX = layout.mouseBaseX;
    targetMouseY = MOUSE_BASE_Y;
    clickRings.length = 0;
    bubbles.length = 0;
  };
  mirrorListeners.add(applyMirrored);
  const onCoatChange = (prev, next) => {
    const now = performance.now();
    const defender = handover
      ? now - handover.start < 1050
        ? handover.from
        : handover.to
      : prev;
    markActive(now);
    sleepAmt = 0;
    sleepZs.length = 0;
    if (defender.id === next.id) {
      handover = null;
      return;
    }
    clearKeyQueue();
    strikeUntil = 0;
    mousingUntil = 0;
    cursorActiveUntil = 0;
    bubbles.length = 0;
    handover = { from: defender, to: next, start: now };
  };
  coatListeners.add(onCoatChange);
  const clearKeyQueue = () => {
    while (keyTimers.length) {
      const id = keyTimers.pop();
      if (id !== undefined) window.clearTimeout(id);
    }
  };
  const strikeKey = (cap) => {
    const now = performance.now();
    markActive(now);
    pressedKeys.set(cap.id, now + 185);
    if (handover && now - handover.start < HANDOVER_MS) return;
    mousingUntil = 0;
    const side =
      cap.hand === "space"
        ? nextHand
        : mirrored
          ? cap.hand
          : cap.hand === "L"
            ? "R"
            : "L";
    nextHand = side === "L" ? "R" : "L";
    strikeSide = side;
    strikeTarget = { x: cap.cx, y: cap.cy - 3 };
    strikeUntil = now + 260;
    targetLeanX = clamp((cap.cx - layout.hipX) * 0.25, -20, 24);
    targetTilt = clamp((cap.cx - layout.hipX) * 0.0011, -0.055, 0.055);
    targetPupilX = clamp((cap.cx - (layout.hipX + targetLeanX)) / 92, -1, 1);
    targetPupilY = 0.62;
    if (bubbles.length < 7) {
      bubbles.push({
        label: showKeyLabels ? cap.label.toUpperCase() : "•",
        x:
          side === "L"
            ? layout.bubbleLX + (Math.random() - 0.5) * layout.bubbleLSpan
            : layout.bubbleRX + (Math.random() - 0.5) * layout.bubbleRSpan,
        y: 248 + (Math.random() - 0.5) * 24,
        vx:
          (side === "L" ? layout.bubbleLVX : layout.bubbleRVX) +
          (Math.random() - 0.5) * 14,
        vy: -54 - Math.random() * 18,
        age: 0,
        life: 0.94,
      });
    }
  };
  const chaseCursor = (lx, ly) => {
    const now = performance.now();
    const currentlyActive = now < cursorActiveUntil;
    if (
      (handover && now - handover.start < HANDOVER_MS) ||
      !Number.isFinite(lx) ||
      !Number.isFinite(ly)
    ) {
      cursorActiveUntil = 0;
      return false;
    }
    const moveDist = hasCursorPos
      ? Math.hypot(lx - cursorLX, ly - cursorLY)
      : 14;
    if (moveDist < 0.6) return currentlyActive;
    if (!hasCursorPos || !currentlyActive) {
      smoothCursorX = lx;
      smoothCursorY = ly;
    }
    cursorLX = lx;
    cursorLY = ly;
    hasCursorPos = true;
    markActive(now);
    cursorActiveUntil = now + 1450;
    const dx = lx - headAt.x;
    const dy = ly - headAt.y;
    if (Math.abs(dx) < 50 && dy >= -72 && dy < 36) {
      petUntil = now + PET_HOLD_MS;
    }
    return true;
  };
  const leaveCursor = () => {
    cursorActiveUntil = 0;
  };
  const onWindowPointerMove = (e) => {
    if (!canvas.isConnected) return;
    const target = e.target;
    if (target?.closest?.(".coat-btn, .orient-btn")) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const s = Math.min(rect.width / LOGICAL_W, rect.height / LOGICAL_H);
    const ox = rect.left + (rect.width - LOGICAL_W * s) * 0.5;
    const oy = rect.top + (rect.height - LOGICAL_H * s);
    chaseCursor((e.clientX - ox) / s, (e.clientY - oy) / s);
  };
  window.addEventListener?.("pointermove", onWindowPointerMove, {
    passive: true,
  });
  const useMouse = (nx, ny, click = null) => {
    const now = performance.now();
    markActive(now);
    const cx = clamp(nx, 0, 1);
    const cy = clamp(ny, 0, 1);
    targetMouseX = layout.mouseBaseX + (cx - 0.5) * 16;
    targetMouseY = MOUSE_BASE_Y + (cy - 0.5) * 14;
    if (click) {
      clickKind = click;
      clickUntil = now + 260;
      clickRings.push({ x: targetMouseX, y: targetMouseY, age: 0 });
    }
    if (handover && now - handover.start < HANDOVER_MS) return;
    // A stroke on the head can overlap a reach for the mouse.
    mousingUntil = now + 900;
    if (now >= cursorActiveUntil) {
      chaseCursor(cx * LOGICAL_W, cy * LOGICAL_H);
    }
  };
  const playBeat = (b, screenW = 1024, screenH = 768) => {
    clearKeyQueue();
    const mode = petMode(b);
    const now = performance.now();
    if (mode !== "idle") markActive(now);
    if (mode === "done") {
      happyUntil = now + 2400;
      mousingUntil = 0;
      strikeUntil = 0;
      return;
    }
    if (mode === "error") {
      errorUntil = now + 1600;
      targetTilt = -0.1;
      targetPupilX = 0;
      targetPupilY = 0;
      return;
    }
    if (mode === "type") {
      keysForInput(b.input, activeSet.keyMap).forEach((cap, i) => {
        keyTimers.push(window.setTimeout(() => strikeKey(cap), i * 92));
      });
      return;
    }
    if (mode === "click" || mode === "move") {
      const p = b.input.coordinate ?? [screenW * 0.5, screenH * 0.5];
      const nx = p[0] / (screenW || 1024);
      const ny = p[1] / (screenH || 768);
      if (mode === "move") {
        useMouse(nx, ny, null);
        return;
      }
      const kind =
        b.input.action === "right_click"
          ? "right"
          : b.input.action === "scroll"
            ? "scroll"
            : "left";
      useMouse(nx, ny, kind);
      if (
        b.input.action === "double_click" ||
        b.input.action === "triple_click"
      ) {
        keyTimers.push(window.setTimeout(() => useMouse(nx, ny, "left"), 150));
      }
      return;
    }
    strikeUntil = 0;
  };
  let lastLive = "";
  const playLive = (r) => {
    const keyName = `${r.status}:${r.note}`;
    if (keyName === lastLive) return;
    lastLive = keyName;
    const mode = livePetMode(r);
    const now = performance.now();
    if (mode !== "idle") markActive(now);
    if (mode === "done") {
      happyUntil = now + 2600;
    } else if (mode === "type") {
      clearKeyQueue();
      ["c", "l", "a", "c", "k"]
        .map((t) => keyForToken(t, activeSet.keyMap))
        .forEach((cap, i) => {
          keyTimers.push(window.setTimeout(() => strikeKey(cap), i * 95));
        });
    } else if (mode === "click") {
      useMouse(0.35 + Math.random() * 0.3, 0.35 + Math.random() * 0.3, "left");
    } else if (mode === "move") {
      useMouse(0.25 + Math.random() * 0.5, 0.25 + Math.random() * 0.5, null);
    }
  };
  let raf = 0;
  let lastT = performance.now();
  let destroyed = false;
  const frame = (now) => {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    const c = activeCoat;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = canvas.clientWidth || 200;
    const ch = canvas.clientHeight || Math.round((cw * LOGICAL_H) / LOGICAL_W);
    const pw = Math.round(cw * dpr);
    const ph = Math.round(ch * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      keyboard = null;
      lastPaint = -Infinity;
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      raf = window.requestAnimationFrame(frame);
      return;
    }
    const hp = handover
      ? handoverPose(now - handover.start, layout.hipX)
      : null;
    if (handover && !hp) {
      handover = null;
      markActive(now);
      pawLX = layout.restPawL.x;
      pawLY = layout.restPawL.y;
      pawRX = layout.restPawR.x;
      pawRY = layout.restPawR.y;
    }
    const isTyping = !hp && now < strikeUntil;
    const isPetted = !hp && !isTyping && now < petUntil;
    const isChasing = !hp && !isTyping && now < cursorActiveUntil;
    const isMousing = !hp && !isTyping && now < mousingUntil;
    const mouseOnLeft = layout.mouseBaseX < layout.hipX;
    const kCursor = 1 - Math.exp(-22 * dt);
    smoothCursorX = lerp(smoothCursorX, cursorLX, kCursor);
    smoothCursorY = lerp(smoothCursorY, cursorLY, kCursor);
    if (!isTyping && now >= errorUntil) {
      // Resolve this per frame so a move during a keystroke takes effect
      // as soon as the paw is free, even without another pointer event.
      const direction = mouseOnLeft ? -1 : 1;
      targetLeanX = isMousing
        ? direction * 28 + (targetMouseX - layout.mouseBaseX) / 2
        : 0;
      targetTilt = isMousing ? direction * 0.055 : 0;
      if (isPetted) {
        targetTilt +=
          clamp((smoothCursorX - headAt.x) * 0.0016, -0.08, 0.08) +
          Math.sin(now * 0.004) * 0.02;
      } else if (!isMousing && now < happyUntil) {
        targetTilt = Math.sin(now * 0.01) * 0.04;
      }
      targetPupilX = Math.sin(now * 0.0009) * 0.16;
      targetPupilY = 0.22;
      if (!hp && !isChasing && !isMousing) {
        targetMouseX = layout.mouseBaseX;
        targetMouseY = MOUSE_BASE_Y;
      }
    }
    const idleState = hp
      ? { drowsy: 0, sleeping: false }
      : idleSleepTarget(Math.max(0, now - lastActivityAt), napDelayMs);
    const kSleep = 1 - Math.exp(-(idleState.sleeping ? 3.2 : 12) * dt);
    sleepAmt = hp ? 0 : lerp(sleepAmt, idleState.sleeping ? 1 : 0, kSleep);
    if (sleepAmt < 0.003 && !idleState.sleeping) sleepAmt = 0;
    // One yawn as the cat gets drowsy, before it curls up into a nap.
    if (idleState.drowsy === 0 && sleepAmt === 0) {
      yawned = false;
      yawnAt = null;
    } else if (!yawned && idleState.drowsy > 0.2 && !isTyping && !hp) {
      yawned = true;
      yawnAt = now;
    }
    const yawn =
      yawnAt !== null && now - yawnAt < YAWN_MS
        ? smoothstep(0, 0.3, (now - yawnAt) / YAWN_MS) *
          (1 - smoothstep(0.7, 1, (now - yawnAt) / YAWN_MS)) *
          (1 - sleepAmt)
        : 0;
    const kSpring = 1 - Math.exp(-16 * dt);
    const kPaw = 1 - Math.exp(-26 * dt);
    reach = lerp(reach, isMousing ? 10 : 0, kSpring);
    leanX = lerp(leanX, targetLeanX, kSpring);
    headTilt = lerp(headTilt, targetTilt, kSpring);
    pupilX = lerp(pupilX, targetPupilX, kSpring);
    pupilY = lerp(pupilY, targetPupilY, kSpring);
    mouseX = lerp(mouseX, targetMouseX, kSpring);
    mouseY = lerp(mouseY, targetMouseY, kSpring);
    let blink = 0;
    if (now >= nextBlinkAt) {
      const e = now - nextBlinkAt;
      if (e < blinkMs) {
        blink =
          blinkMs > BLINK_MS
            ? smoothstep(0, 180, e) * (1 - smoothstep(420, blinkMs, e))
            : Math.sin((e / BLINK_MS) * Math.PI);
      } else {
        nextBlinkAt = now + 2400 + Math.random() * 2600;
        blinkMs = Math.random() < 0.22 ? SLOW_BLINK_MS : BLINK_MS;
      }
    }
    let flick = 0;
    if (now >= nextFlickAt) {
      const e = now - nextFlickAt;
      if (e < FLICK_MS) {
        flick = Math.pow(Math.sin((e / FLICK_MS) * Math.PI), 2);
      } else {
        nextFlickAt = now + 6000 + Math.random() * 6000;
      }
    }
    flick *= 1 - sleepAmt;
    let twitch = 0;
    if (now >= nextTwitchAt) {
      const e = now - nextTwitchAt;
      if (e < TWITCH_MS) twitch = Math.sin((e / TWITCH_MS) * Math.PI * 2) * 0.13;
      else nextTwitchAt = now + 3800 + Math.random() * 3400;
    }
    const breath = Math.sin(now * 0.0018);
    const drowsyNod = idleState.drowsy * (1 - sleepAmt);
    const awakeHeadX = layout.hipX + leanX;
    const bounce = now < happyUntil ? Math.abs(Math.sin(now * 0.009)) * -4 : 0;
    const awakeHeadY = 104 + Math.sin(now * 0.0028) * 1.8 + bounce - yawn * 5;
    const headX = lerp(
      awakeHeadX,
      layout.hipX - 4 * layout.tailDir,
      sleepAmt,
    );
    const headY = lerp(
      awakeHeadY + drowsyNod * 11,
      230 + breath * 2.2,
      sleepAmt,
    );
    const usedTilt = lerp(
      headTilt + drowsyNod * 0.045 * layout.tailDir,
      0.13 * layout.tailDir,
      sleepAmt,
    );
    const drowsyLid = drowsyNod * (0.56 + 0.22 * Math.sin(now * 0.0024));
    const usedBlink = Math.max(blink, drowsyLid, sleepAmt, yawn);
    const usedTwitch = twitch * (1 - sleepAmt * 0.65);
    const cp =
      isChasing || chaseAmt > 0.002
        ? chasePose(smoothCursorX, smoothCursorY, headX, headY)
        : null;
    chaseAmt = lerp(
      chaseAmt,
      isChasing && !isPetted && cp ? cp.engage * (1 - sleepAmt) : 0,
      kSpring,
    );
    if (chaseAmt < 0.002 && !isChasing) chaseAmt = 0;
    petAmt = lerp(petAmt, isPetted ? 1 : 0, kSpring);
    if (petAmt < 0.01 && !isPetted) petAmt = 0;
    headAt = { x: headX, y: headY };
    const earRelax = petAmt * 0.16 + yawn * 0.12;
    const content = now < happyUntil || petAmt > 0.5;
    if (isPetted && petAmt > 0.5) {
      if (now >= nextHeartAt && hearts.length < 3) {
        hearts.push({
          x: headX + (Math.random() - 0.5) * 56,
          y: headY - 56,
          age: 0,
          phase: Math.random() * Math.PI * 2,
        });
        nextHeartAt = now + 800 + Math.random() * 400;
      }
    } else {
      nextHeartAt = now + 200;
    }
    for (let i = hearts.length - 1; i >= 0; i--) {
      hearts[i].age += dt;
      hearts[i].y -= 22 * dt;
      if (hearts[i].age >= HEART_LIFE) hearts.splice(i, 1);
    }
    const tap =
      now < clickUntil
        ? Math.sin(((clickUntil - now) / 260) * Math.PI) * 3.5
        : 0;
    let awakeLX = layout.restPawL.x;
    let awakeLY = layout.restPawL.y;
    let awakeRX = layout.restPawR.x;
    let awakeRY = layout.restPawR.y;
    if (isTyping && strikeSide) {
      // The striking paw goes to its key; the other lifts a little off the
      // keyboard, ready for the next one.
      if (strikeSide === "L") {
        awakeLX = strikeTarget.x;
        awakeLY = strikeTarget.y;
        awakeRY = layout.restPawR.y - 12;
      } else {
        awakeRX = strikeTarget.x;
        awakeRY = strikeTarget.y;
        awakeLY = layout.restPawL.y - 12;
      }
    } else if (isMousing) {
      if (mouseOnLeft) {
        awakeLX = mouseX + 4;
        awakeLY = mouseY - 4 + tap;
      } else {
        awakeRX = mouseX - 4;
        awakeRY = mouseY - 4 + tap;
      }
    }
    const desLX = lerp(awakeLX, layout.sleepPawLX, sleepAmt);
    const desLY = lerp(awakeLY, 302, sleepAmt);
    const desRX = lerp(awakeRX, layout.sleepPawRX, sleepAmt);
    const desRY = lerp(awakeRY, 302, sleepAmt);
    pawLX = lerp(pawLX, desLX, kPaw);
    pawLY = lerp(pawLY, desLY, kPaw);
    pawRX = lerp(pawRX, desRX, kPaw);
    pawRY = lerp(pawRY, desRY, kPaw);
    // The paw that is not striking tucks its toes a little, easing in and
    // out slowly so quick hand changes never flicker.
    {
      const kCurl = 1 - Math.exp(-10 * dt);
      const awake = 1 - sleepAmt;
      const wantL = isTyping && strikeSide === "R" ? awake : 0;
      const wantR = isTyping && strikeSide === "L" ? awake : 0;
      curlL = lerp(curlL, wantL, kCurl);
      curlR = lerp(curlR, wantR, kCurl);
      if (wantL === 0 && curlL < 0.01) curlL = 0;
      if (wantR === 0 && curlR < 0.01) curlR = 0;
    }
    if (sleepAmt > 0.78 && !hp) {
      if (now >= nextZAt && sleepZs.length < 4) {
        zBigToggle = !zBigToggle;
        sleepZs.push({
          x: headX + 34 + (Math.random() - 0.5) * 6,
          y: headY - 48,
          age: 0,
          life: 2.35,
          phase: Math.random() * Math.PI * 2,
          big: zBigToggle,
        });
        nextZAt = now + 1320;
      }
    } else {
      nextZAt = 0;
    }
    for (let i = sleepZs.length - 1; i >= 0; i--) {
      const z = sleepZs[i];
      z.age += dt * (idleState.sleeping ? 1 : 3.2);
      z.y -= 21 * dt;
      z.x += Math.sin(z.age * 2.5 + z.phase) * 11 * dt;
      if (z.age >= z.life) sleepZs.splice(i, 1);
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.age >= b.life) bubbles.splice(i, 1);
    }
    for (let i = clickRings.length - 1; i >= 0; i--) {
      clickRings[i].age += dt;
      if (clickRings[i].age > 0.38) clickRings.splice(i, 1);
    }
    // Keep input and physics on the display clock, but paint slow breathing
    // and tail sways at 15 fps. A new interaction paints on the next frame.
    const active =
      hp || isTyping || isMousing || isPetted || isChasing ||
      now < Math.max(strikeUntil + 300, mousingUntil + 300, happyUntil, errorUntil) ||
      chaseAmt > 0.002 || petAmt > 0 || curlL > 0 || curlR > 0 ||
      bubbles.length || clickRings.length ||
      hearts.length || blink || twitch || flick || yawn ||
      (sleepAmt > 0 && sleepAmt < 0.995) || now - lastActivityAt < 300;
    if (!active && now - lastPaint < 1000 / 15 - 0.5) {
      raf = window.requestAnimationFrame(frame);
      return;
    }
    lastPaint = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    const scale = Math.min(pw / LOGICAL_W, ph / LOGICAL_H);
    ctx.setTransform(
      scale,
      0,
      0,
      scale,
      (pw - LOGICAL_W * scale) * 0.5,
      ph - LOGICAL_H * scale,
    );
    const pulse = now < clickUntil ? clamp((clickUntil - now) / 260, 0, 1) : 0;
    const drawDeskAndRings = () => {
      // Cache only the unpressed keyboard strip, at the exact device-pixel
      // resolution and offset used on the main canvas. Keys animate live.
      for (const [key, expires] of pressedKeys) {
        if (expires <= now) pressedKeys.delete(key);
      }
      if (!pressedKeys.size && !keyboard) {
        const strip = document.createElement("canvas");
        strip.width = pw;
        const height = Math.ceil((LOGICAL_H - KB_TOP_Y + 8) * scale) + 1;
        strip.height = Math.min(ph, height);
        const layer = strip.getContext("2d");
        if (layer) {
          layer.setTransform(
            scale, 0, 0, scale,
            (pw - LOGICAL_W * scale) / 2,
            strip.height - LOGICAL_H * scale,
          );
          drawKeyboard(layer, layout, activeSet.keycaps, pressedKeys, now);
          keyboard = strip;
        }
      }
      if (pressedKeys.size || !keyboard) {
        drawKeyboard(ctx, layout, activeSet.keycaps, pressedKeys, now);
      } else {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(keyboard, 0, ph - keyboard.height);
        ctx.restore();
      }
      drawMouse(ctx, layout, mouseX, mouseY, clickKind, pulse);
      for (const r of clickRings) {
        const p = r.age / 0.38;
        ctx.save();
        ctx.strokeStyle = `rgba(232, 137, 44, ${(1 - p) * 0.75})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(
          r.x,
          r.y,
          18 + p * 22,
          24 + p * 22,
          layout.mouseTilt,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        ctx.restore();
      }
    };
    if (hp && handover) {
      // Coat-switch confrontation scene with continuous 3D sitting <-> standing turns.
      const outFrontPaws = drawMorphCat(
        ctx,
        handover.from,
        layout,
        hp.outgoing,
        now,
        blink,
        twitch,
      );
      const inFrontPaws = drawMorphCat(
        ctx,
        handover.to,
        layout,
        hp.incoming,
        now,
        blink,
        twitch,
      );
      drawDeskAndRings();
      if (outFrontPaws) outFrontPaws();
      if (inFrontPaws) inFrontPaws();
    } else if (sleepAmt === 0) {
      // Standard alert sitting pose (eyes smoothly track cursor across the screen; paws stay natural on the keyboard).
      ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
      ctx.beginPath();
      ctx.ellipse(layout.hipX, BASE_Y + 3, 74, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      drawTail(ctx, c, layout, now, 0, 0, flick);
      drawEars(ctx, c, headX, headY, usedTilt, usedTwitch, earRelax);
      drawBody(ctx, c, headX, headY, usedTilt, layout.hipX);
      drawHindPaws(ctx, c, layout.hipX);
      drawFace(
        ctx,
        c,
        headX,
        headY,
        usedTilt,
        pupilX,
        pupilY,
        usedBlink,
        content,
        cp,
        chaseAmt,
        yawn,
      );
      drawDeskAndRings();
    } else {
      // Continuous sleeping loaf curl: zero Z-order swaps as head lowers to paws.
      ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
      ctx.beginPath();
      ctx.ellipse(
        layout.hipX,
        BASE_Y + 3,
        lerp(74, 82, sleepAmt),
        9,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      drawTail(ctx, c, layout, now, sleepAmt, breath, flick);
      drawSleepingTorso(
        ctx,
        c,
        layout.hipX,
        headX,
        headY,
        usedTilt,
        sleepAmt,
        breath,
      );
      drawHindPaws(ctx, c, layout.hipX);
      drawEars(
        ctx,
        c,
        headX,
        headY,
        usedTilt,
        usedTwitch,
        Math.max(sleepAmt * 0.15, earRelax),
      );
      drawDetachedHead(ctx, c, headX, headY, usedTilt, sleepAmt);
      drawFace(
        ctx,
        c,
        headX,
        headY,
        usedTilt,
        pupilX,
        pupilY,
        usedBlink,
        false,
        cp,
        chaseAmt * (1 - sleepAmt),
        yawn,
      );
      drawDeskAndRings();
    }
    if (!hp) {
      // Ease the shoulder out and up with the torso, including the return
      // to the keyboard and the transition between sitting and sleeping.
      const left = mouseOnLeft ? reach : 0;
      const right = mouseOnLeft ? 0 : reach;
      const sLX = lerp(awakeHeadX - 24 - left, layout.sleepShLX, sleepAmt);
      const sLY = lerp(awakeHeadY + 100 - left, 289, sleepAmt);
      const sRX = lerp(awakeHeadX + 24 + right, layout.sleepShRX, sleepAmt);
      const sRY = lerp(awakeHeadY + 100 - right, 289, sleepAmt);
      const armW = lerp(24, 18.5, sleepAmt);
      drawForeleg(ctx, c, sLX, sLY, pawLX, pawLY, "L", armW, curlL);
      drawForeleg(ctx, c, sRX, sRY, pawRX, pawRY, "R", armW, curlR);
    }
    drawSleepZs(ctx, c, sleepZs);
    drawBubbles(ctx, bubbles);
    drawHearts(ctx, hearts);
    raf = window.requestAnimationFrame(frame);
  };
  raf = window.requestAnimationFrame(frame);
  return {
    el: canvas,
    playBeat,
    playLive,
    pressKey: (token) => strikeKey(keyForToken(token, activeSet.keyMap)),
    useMouse,
    chaseCursor,
    leaveCursor,
    mirrored: () => mirrored,
    setMirrored: applyMirrored,
    isChasing: () =>
      !handover &&
      performance.now() >= strikeUntil &&
      performance.now() < cursorActiveUntil,
    isPetted: () =>
      !handover &&
      performance.now() >= strikeUntil &&
      performance.now() < petUntil,
    nap: () => {
      handover = null;
      clearKeyQueue();
      strikeUntil = 0;
      mousingUntil = 0;
      cursorActiveUntil = 0;
      lastActivityAt = performance.now() - napDelayMs - 100;
    },
    wake: () => {
      markActive(performance.now());
    },
    isNapping: () =>
      !handover &&
      idleSleepTarget(
        Math.max(0, performance.now() - lastActivityAt),
        napDelayMs,
      ).sleeping,
    destroy: () => {
      destroyed = true;
      keyboard = null;
      coatListeners.delete(onCoatChange);
      mirrorListeners.delete(applyMirrored);
      window.removeEventListener?.("pointermove", onWindowPointerMove);
      clearKeyQueue();
      window.cancelAnimationFrame(raf);
    },
  };
}
function paintAvatar(canvas, c) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const s = canvas.width / 156;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.clearRect(0, 0, 156, 156);
  ctx.fillStyle = "#e6e6e0";
  ctx.fillRect(0, 0, 156, 156);
  drawEars(ctx, c, 78, 92, 0, 0);
  ctx.save();
  ctx.translate(78, 92);
  headPath(ctx);
  ctx.fillStyle = c.fur;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  ctx.restore();
  drawFace(ctx, c, 78, 92, 0, 0, 0.1, 0, false);
}
/** A round portrait of the cat's head. With no `coatId` it follows the page's
 * current coat and repaints when it changes. */
export function tabbyAvatar(className = "avatar", sizePx = 32, coatId) {
  const canvas = document.createElement("canvas");
  canvas.className = className;
  canvas.setAttribute("aria-hidden", "true");
  const dpr = Math.min(globalThis.devicePixelRatio || 2, 2.5);
  canvas.width = canvas.height = Math.round(sizePx * dpr);
  paintAvatar(canvas, coatId ? coatById(coatId) : activeCoat);
  if (!coatId) liveAvatars.add(canvas);
  return canvas;
}
/** A row of buttons, one per coat, that switches every cat on the page. */
export function coatPicker() {
  const wrap = document.createElement("div");
  wrap.className = "coat-picker";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "Agent avatar");
  for (const coat of COATS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "coat-btn";
    b.title = coat.label;
    b.setAttribute("aria-label", coat.label);
    b.dataset.coat = coat.id;
    b.setAttribute("aria-pressed", String(coat.id === activeCoat.id));
    b.append(tabbyAvatar("", 22, coat.id));
    b.addEventListener("click", () => setCoat(coat.id));
    pickerButtons.add(b);
    wrap.append(b);
  }
  return wrap;
}
/** A segmented picker ("Standard" | "Mirror My Hands") that switches hand/desk orientation. */
export function orientationPicker() {
  const wrap = document.createElement("div");
  wrap.className = "orient-picker";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "Cat orientation");
  for (const [mirror, label] of [
    [false, "Standard"],
    [true, "Mirror My Hands"],
  ]) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "orient-btn";
    b.textContent = label;
    b.title = mirror
      ? "Mirror your left/right hands and right-side mouse"
      : "Standard cat-perspective orientation";
    b.dataset.mirror = mirror ? "1" : "0";
    b.setAttribute("aria-pressed", String(mirror === activeMirrored));
    b.addEventListener("click", () => setMirrored(mirror));
    orientationButtons.add(b);
    wrap.append(b);
  }
  return wrap;
}
