// Tabby Typist: a cat at a keyboard and mouse, drawn with Canvas 2D at 60 fps.
//
//   const cat = createClackTabby();      // a <canvas> in cat.el
//   cat.pressKey("a");                   // type a key
//   cat.useMouse(0.5, 0.5, "left");      // reach for the mouse (x, y in 0..1)
//   setCoat("orange");                   // "grey" | "orange" | "black"
//   setShowKeyLabels(false);             // hide the letters in the key bubbles
//
// The cat's look follows Clack-Clack (github.com/Chingyim/Clack-Clack).

export function petMode(b){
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
export function livePetMode(r){
  if (r.status === "failed") return "error";
  if (r.status === "completed") return "done";
  const m = /step \d+ (\S+)/.exec(r.note.trim());
  const action = m?.[1] ?? "";
  if (action === "type" || action === "key") return "type";
  if (action.includes("click") || action === "scroll") return "click";
  if (action === "mouse_move") return "move";
  return "idle";
}

// ------------------------------------------------------------------ 3D Perspective Keyboard Layout

const KB_TOP_Y = 311;
const KB_BOT_Y = 363;
const KB_TOP_L = 126;
const KB_TOP_R = 388;
const KB_BOT_L = 110;
const KB_BOT_R = 404;

function rowSpan(t){
  const y = KB_TOP_Y + (KB_BOT_Y - KB_TOP_Y) * t;
  const l = KB_TOP_L + (KB_BOT_L - KB_TOP_L) * t;
  const r = KB_TOP_R + (KB_BOT_R - KB_TOP_R) * t;
  return [l, r, y];
}

const RAW_ROWS = [
  // Row 0 (closest to cat): modifiers + wide spacebar
  [
    { id: "left", label: "←", w: 1.1, kind: "mod" },
    { id: "up", label: "↑", w: 1.1, kind: "mod" },
    { id: "right", label: "→", w: 1.1, kind: "mod" },
    { id: "ctrl", label: "ctrl", w: 1.3, kind: "mod" },
    { id: "alt", label: "⌥", w: 1.2, kind: "mod" },
    { id: "cmd", label: "⌘", w: 1.3, kind: "mod" },
    { id: "space", label: "␣", w: 5.6, kind: "alpha" },
    { id: "rcmd", label: "⌘", w: 1.3, kind: "mod" },
    { id: "ralt", label: "⌥", w: 1.2, kind: "mod" },
  ],
  // Row 1: Shift + /..Z
  [
    { id: "rshift", label: "⇧", w: 2.2, kind: "mod" },
    { id: "/", label: "/", w: 1 },
    { id: ".", label: ".", w: 1 },
    { id: ",", label: ",", w: 1 },
    { id: "m", label: "M", w: 1 },
    { id: "n", label: "N", w: 1 },
    { id: "b", label: "B", w: 1 },
    { id: "v", label: "V", w: 1 },
    { id: "c", label: "C", w: 1 },
    { id: "x", label: "X", w: 1 },
    { id: "z", label: "Z", w: 1 },
    { id: "shift", label: "⇧", w: 2.0, kind: "mod" },
  ],
  // Row 2: Amber Enter + home row
  [
    { id: "enter", label: "⏎", w: 2.2, kind: "accent" },
    { id: "'", label: "'", w: 1 },
    { id: ";", label: ";", w: 1 },
    { id: "l", label: "L", w: 1 },
    { id: "k", label: "K", w: 1 },
    { id: "j", label: "J", w: 1 },
    { id: "h", label: "H", w: 1 },
    { id: "g", label: "G", w: 1 },
    { id: "f", label: "F", w: 1 },
    { id: "d", label: "D", w: 1 },
    { id: "s", label: "S", w: 1 },
    { id: "a", label: "A", w: 1 },
    { id: "caps", label: "⇪", w: 1.7, kind: "mod" },
  ],
  // Row 3: QWERTY row
  [
    { id: "\\", label: "\\", w: 1.4, kind: "mod" },
    { id: "]", label: "]", w: 1 },
    { id: "[", label: "[", w: 1 },
    { id: "p", label: "P", w: 1 },
    { id: "o", label: "O", w: 1 },
    { id: "i", label: "I", w: 1 },
    { id: "u", label: "U", w: 1 },
    { id: "y", label: "Y", w: 1 },
    { id: "t", label: "T", w: 1 },
    { id: "r", label: "R", w: 1 },
    { id: "e", label: "E", w: 1 },
    { id: "w", label: "W", w: 1 },
    { id: "q", label: "Q", w: 1 },
    { id: "tab", label: "⇥", w: 1.5, kind: "mod" },
  ],
  // Row 4 (front edge): Backspace + 0..1 + Amber Esc
  [
    { id: "backspace", label: "⌫", w: 1.8, kind: "mod" },
    { id: "=", label: "=", w: 1 },
    { id: "-", label: "-", w: 1 },
    { id: "0", label: "0", w: 1 },
    { id: "9", label: "9", w: 1 },
    { id: "8", label: "8", w: 1 },
    { id: "7", label: "7", w: 1 },
    { id: "6", label: "6", w: 1 },
    { id: "5", label: "5", w: 1 },
    { id: "4", label: "4", w: 1 },
    { id: "3", label: "3", w: 1 },
    { id: "2", label: "2", w: 1 },
    { id: "1", label: "1", w: 1 },
    { id: "esc", label: "esc", w: 1.3, kind: "accent" },
  ],
];

export const KEYCAPS = [];
const KEY_MAP = new Map();

RAW_ROWS.forEach((row, rIdx) => {
  const total = row.reduce((acc, k) => acc + k.w, 0);
  const tMid = (rIdx + 0.5) / RAW_ROWS.length;
  const [l, r, cy] = rowSpan(tMid);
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
      cx,
      cy,
    };
    KEYCAPS.push(cap);
    KEY_MAP.set(k.id, cap);
  }
});

/** The keycap with this id; ids come from RAW_ROWS above. */
function key(id){
  const cap = KEY_MAP.get(id);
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
export function keyForToken(token){
  const t = token.trim().toLowerCase();
  if (!t || t === " ") return key("space");
  if (t === "return" || t === "enter" || t === "\n") return key("enter");
  if (t === "escape" || t === "esc") return key("esc");
  if (t === "tab" || t === "\t") return key("tab");
  if (t === "backspace" || t === "delete") return key("backspace");
  if (t.includes("ctrl") || t.includes("control")) return key("ctrl");
  if (
    t.includes("alt") ||
    t.includes("meta") ||
    t.includes("super") ||
    t.includes("cmd")
  )
    return key("cmd");
  if (t.includes("shift")) return key("shift");
  if (t.includes("left")) return key("left");
  if (t.includes("right")) return key("right");
  if (t.includes("up") || t.includes("down")) return key("up");
  const mapped = SHIFTED[t] ?? t[0];
  return KEY_MAP.get(mapped) ?? key("f");
}

/** Sequence of KeyCaps to strike for a typing or key-combo action. */
export function keysForInput(input){
  const raw = input.text ?? "";
  if (input.action === "key") {
    const parts = raw.split("+").filter(Boolean);
    return parts.length ? parts.map(keyForToken) : [key("enter")];
  }
  const chars = [...raw.slice(0, 18)];
  return chars.length ? chars.map(keyForToken) : [key("f"), key("j")];
}

// ------------------------------------------------------------------ Canvas 2D Tabby Renderer

const LOGICAL_W = 440;
const LOGICAL_H = 392;

const HIP_X = 236;
const BASE_Y = 302;
const MOUSE_BASE_X = 86;
const MOUSE_BASE_Y = 329;
const REST_PAW_L = { x: 205, y: 308 };
const REST_PAW_R = { x: 259, y: 308 };

function lerp(a, b, t){
  return a + (b - a) * t;
}

function clamp(v, lo, hi){
  return Math.max(lo, Math.min(hi, v));
}

// ------------------------------------------------------------------ Coats (selectable avatars)

/** The colours of one cat. Every part of the drawing reads from the active coat. */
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

/** The coat with this id, or the grey tabby. */
export function coatById(id){
  return COATS.find((c) => c.id === id) ?? COATS[0];
}

function loadCoat(){
  try {
    return coatById(globalThis.localStorage?.getItem(COAT_KEY));
  } catch {
    return COATS[0];
  }
}

let activeCoat = loadCoat();
let showKeyLabels = true;

/** Shows or hides the typed letters in the key bubbles (the cat still types). */
export function setShowKeyLabels(on) {
  showKeyLabels = on;
}
const liveAvatars = new Set();
const pickerButtons = new Set();

/** The coat every cat on the page is drawn in. */
export function currentCoat(){
  return activeCoat;
}

/** Switches every cat on the page to this coat and remembers the choice. */
export function setCoat(id){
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
}

// ------------------------------------------------------------------ Cat drawing

/** The head outline in head-local coordinates (origin between the eyes). */
function headPath(ctx){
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
function drawEars(
  ctx,
  c,
  hx,
  hy,
  tilt,
  twitchR,
){
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 35, -31);
    ctx.rotate(side === 1 ? twitchR : 0);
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
){
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt);

  ctx.save();
  headPath(ctx);
  ctx.clip();
  // Soft whisker pads either side of the nose.
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = c.furLight;
  ctx.beginPath();
  ctx.ellipse(-8, 24, 10, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(8, 24, 10, 7, 0, 0, Math.PI * 2);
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
      const eye = ()=> {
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
      const px = clamp(pupilX * 5, -5.5, 5.5);
      const py = clamp(pupilY * 3.5, -3.5, 3.5);
      ctx.fillStyle = c.pupil;
      ctx.beginPath();
      ctx.ellipse(px, py, 5, 10, 0, 0, Math.PI * 2);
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
  ctx.restore();
}

/** Head, neck and sitting body as one outline (no seam at the neck), in fur
 * with tabby stripes along the flanks. */
function drawBody(
  ctx,
  c,
  hx,
  hy,
  tilt,
){
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const hp = (lx, ly)=> [
    hx + lx * cos - ly * sin,
    hy + lx * sin + ly * cos,
  ];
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

  const path = ()=> {
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.bezierCurveTo(c1RX, c1RY, c2RX, c2RY, chRX, chRY);
    ctx.bezierCurveTo(j1RX, j1RY, j2RX, j2RY, nRX, nRY);
    ctx.bezierCurveTo(
      lerp(nRX, HIP_X + 78, 0.45),
      nRY + 52,
      HIP_X + 86,
      250,
      HIP_X + 58,
      BASE_Y - 3,
    );
    ctx.quadraticCurveTo(HIP_X, BASE_Y + 3, HIP_X - 58, BASE_Y - 3);
    ctx.bezierCurveTo(
      HIP_X - 86,
      250,
      lerp(nLX, HIP_X - 78, 0.45),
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
  // Soft shading towards the flanks.
  const shade = ctx.createRadialGradient(hx, 215, 30, HIP_X, 230, 105);
  shade.addColorStop(0, "rgba(0, 0, 0, 0)");
  shade.addColorStop(1, "rgba(0, 0, 0, 0.16)");
  ctx.fillStyle = shade;
  ctx.fillRect(HIP_X - 120, hy + 40, 240, 220);
  // Mackerel stripes along each flank.
  ctx.fillStyle = c.stripe;
  for (const s of [-1, 1]) {
    for (const [yy, len] of [
      [198, 24],
      [222, 30],
      [248, 30],
      [272, 24],
    ]) {
      const edge = HIP_X + s * 84;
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
function quadAt(
  sx,
  sy,
  cx,
  cy,
  px,
  py,
  t,
){
  const u = 1 - t;
  const x = u * u * sx + 2 * u * t * cx + t * t * px;
  const y = u * u * sy + 2 * u * t * cy + t * t * py;
  const tx = 2 * u * (cx - sx) + 2 * t * (px - cx);
  const ty = 2 * u * (cy - sy) + 2 * t * (py - cy);
  const l = Math.hypot(tx, ty) || 1;
  return [x, y, tx / l, ty / l];
}

/** A round sock paw at (x, y) pointing along (ux, uy), with toe creases. */
function drawPaw(
  ctx,
  c,
  x,
  y,
  ux,
  uy,
){
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(uy, ux));
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 13.6, 0, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(-3, -3, 2, 0, 0, 15);
  g.addColorStop(0, c.paw);
  g.addColorStop(1, c.pawShade);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = c.outline;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(11.5, -4.4);
  ctx.lineTo(6.5, -3.2);
  ctx.moveTo(11.5, 4.4);
  ctx.lineTo(6.5, 3.2);
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.7;
  ctx.stroke();
  ctx.restore();
}

/** Strokes an even-width limb in the coat's fur along `path`. The outline
 * fades in from the shoulder so the leg grows out of the body. */
function strokeLimb(
  ctx,
  c,
  path,
  sx,
  sy,
  ex,
  ey,
  width,
){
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
  ctx.strokeStyle = c.furLight;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** A gradient in `color` that is transparent at the shoulder end. */
function fadeIn(
  ctx,
  color,
  sx,
  sy,
  ex,
  ey,
){
  const g = ctx.createLinearGradient(sx, sy, ex, ey);
  g.addColorStop(0, withAlpha(color, 0));
  g.addColorStop(0.2, withAlpha(color, 0));
  g.addColorStop(0.38, withAlpha(color, 1));
  g.addColorStop(1, withAlpha(color, 1));
  return g;
}

/** "#rrggbb" with an alpha, as rgba(). */
function withAlpha(hex, a){
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** A foreleg reaching from the shoulder to the paw at (px, py). */
function drawForeleg(
  ctx,
  c,
  sx,
  sy,
  px,
  py,
  side,
){
  const W = 24;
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
  drawPaw(ctx, c, px + ux * 3, py + uy * 3, ux, uy);
}

/** The striped tail curling out behind the right hip. */
function drawTail(ctx, c, now){
  const sway = Math.sin(now * 0.003) * 10;
  const tip = Math.sin(now * 0.003 - 0.9) * 13;
  const x0 = HIP_X + 58;
  const y0 = 277;
  const x3 = HIP_X + 154;
  const y3 = 222 + tip;
  const c1x = HIP_X + 102;
  const c1y = 286 + sway * 0.3;
  const c2x = HIP_X + 104;
  const c2y = 214 + sway;
  const path = ()=> {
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

/** Hind paws tucked at the base of the body. */
function drawHindPaws(ctx, c){
  for (const x of [HIP_X - 49, HIP_X + 49]) {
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
function drawKeyboard(
  ctx,
  pressed,
  now,
){
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.beginPath();
  ctx.ellipse(257, 373, 154, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const padT = 5;
  const padB = 7;
  const tlX = KB_TOP_L - 7;
  const trX = KB_TOP_R + 7;
  const blX = KB_BOT_L - 9;
  const brX = KB_BOT_R + 9;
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
  for (const k of KEYCAPS) {
    const exp = pressed.get(k.id) ?? 0;
    const active = exp > now ? clamp((exp - now) / 170, 0, 1) : 0;
    const pressDy = active * 1.9;

    const t0 = (k.row + 0.09) / rows;
    const t1 = (k.row + 0.91) / rows;
    const [l0, r0, y0] = rowSpan(t0);
    const [l1, r1, y1] = rowSpan(t1);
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
function drawMouse(
  ctx,
  mx,
  my,
  clickKind,
  clickPulse,
){
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(0.28);

  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.beginPath();
  ctx.ellipse(1, 5, 22, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyShape = (dy)=> {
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
    ctx.fillRect(clickKind === "left" ? 0 : -24, 0, 24, 32);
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
function drawBubbles(ctx, bubbles){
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

/** Creates a live 60fps procedural Clack-Clack cat `<canvas>` companion, drawn
 * in the page's current coat (see `setCoat`). */
export function createClackTabby(
  className = "clack-pet",
){
  const canvas = document.createElement("canvas");
  canvas.className = className;
  canvas.setAttribute("aria-hidden", "true");

  let leanX = 0;
  let targetLeanX = 0;
  let headTilt = 0;
  let targetTilt = 0;
  let pupilX = 0;
  let pupilY = 0.22;
  let targetPupilX = 0;
  let targetPupilY = 0.22;

  let mouseX = MOUSE_BASE_X;
  let mouseY = MOUSE_BASE_Y;
  let targetMouseX = MOUSE_BASE_X;
  let targetMouseY = MOUSE_BASE_Y;
  let usingMouseUntil = 0;
  let clickKind = null;
  let clickUntil = 0;

  let pawLX = REST_PAW_L.x;
  let pawLY = REST_PAW_L.y;
  let pawRX = REST_PAW_R.x;
  let pawRY = REST_PAW_R.y;
  let strikeSide = null;
  let strikeTarget = { x: REST_PAW_L.x, y: REST_PAW_L.y };
  let strikeUntil = 0;
  let nextHand = "L";

  let happyUntil = 0;
  let errorUntil = 0;
  let nextBlinkAt = performance.now() + 2200;
  let nextTwitchAt = performance.now() + 3400;

  const pressedKeys = new Map();
  const bubbles = [];
  const clickRings = [];
  const keyTimers = [];

  const clearKeyQueue = ()=> {
    while (keyTimers.length) {
      const id = keyTimers.pop();
      if (id !== undefined) window.clearTimeout(id);
    }
  };

  const strikeKey = (cap)=> {
    const now = performance.now();
    pressedKeys.set(cap.id, now + 185);
    usingMouseUntil = 0;
    const side = cap.cx < 235 ? "L" : cap.cx > 275 ? "R" : nextHand;
    nextHand = side === "L" ? "R" : "L";
    strikeSide = side;
    strikeTarget = { x: cap.cx, y: cap.cy - 3 };
    strikeUntil = now + 260;
    targetLeanX = clamp((cap.cx - HIP_X) * 0.25, -20, 24);
    targetTilt = clamp((cap.cx - HIP_X) * 0.0011, -0.055, 0.055);
    targetPupilX = clamp((cap.cx - (HIP_X + targetLeanX)) / 92, -1, 1);
    targetPupilY = 0.62;
    if (bubbles.length < 7) {
      bubbles.push({
        label: showKeyLabels ? cap.label.toUpperCase() : "•",
        x:
          side === "L"
            ? 194 + (Math.random() - 0.5) * 26
            : 312 + (Math.random() - 0.5) * 36,
        y: 248 + (Math.random() - 0.5) * 24,
        vx: (side === "L" ? -10 : 18) + (Math.random() - 0.5) * 14,
        vy: -54 - Math.random() * 18,
        age: 0,
        life: 0.94,
      });
    }
  };

  const useMouse = (
    nx,
    ny,
    click = null,
  )=> {
    const now = performance.now();
    clearKeyQueue();
    strikeUntil = 0;
    usingMouseUntil = now + 1150;
    targetMouseX = MOUSE_BASE_X + (clamp(nx, 0, 1) - 0.5) * 26;
    targetMouseY = MOUSE_BASE_Y + (clamp(ny, 0, 1) - 0.5) * 20;
    targetLeanX = -34 + (clamp(nx, 0, 1) - 0.5) * 8;
    targetTilt = -0.06;
    targetPupilX = -0.78;
    targetPupilY = 0.58;
    if (click) {
      clickKind = click;
      clickUntil = now + 260;
      clickRings.push({ x: targetMouseX, y: targetMouseY, age: 0 });
    }
  };

  const playBeat = (b, screenW = 1024, screenH = 768)=> {
    clearKeyQueue();
    const mode = petMode(b);
    const now = performance.now();
    if (mode === "done") {
      happyUntil = now + 2400;
      usingMouseUntil = 0;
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
      keysForInput(b.input).forEach((cap, i) => {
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
    usingMouseUntil = 0;
    strikeUntil = 0;
  };

  let lastLive = "";
  const playLive = (r)=> {
    const key = `${r.status}:${r.note}`;
    if (key === lastLive) return;
    lastLive = key;
    const mode = livePetMode(r);
    if (mode === "done") {
      happyUntil = performance.now() + 2600;
    } else if (mode === "type") {
      clearKeyQueue();
      ["c", "l", "a", "c", "k"].map(keyForToken).forEach((cap, i) => {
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

  const frame = (now)=> {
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
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      raf = window.requestAnimationFrame(frame);
      return;
    }

    const isTyping = now < strikeUntil;
    const isMousing = !isTyping && now < usingMouseUntil;
    if (!isTyping && !isMousing && now >= errorUntil) {
      targetLeanX = 0;
      targetTilt = now < happyUntil ? Math.sin(now * 0.01) * 0.04 : 0;
      targetPupilX = Math.sin(now * 0.0009) * 0.16;
      targetPupilY = 0.22;
      targetMouseX = MOUSE_BASE_X;
      targetMouseY = MOUSE_BASE_Y;
    }

    const kSpring = 1 - Math.exp(-16 * dt);
    const kPaw = 1 - Math.exp(-26 * dt);
    leanX = lerp(leanX, targetLeanX, kSpring);
    headTilt = lerp(headTilt, targetTilt, kSpring);
    pupilX = lerp(pupilX, targetPupilX, kSpring);
    pupilY = lerp(pupilY, targetPupilY, kSpring);
    mouseX = lerp(mouseX, targetMouseX, kSpring);
    mouseY = lerp(mouseY, targetMouseY, kSpring);

    const headX = HIP_X + leanX;
    const bounce = now < happyUntil ? Math.abs(Math.sin(now * 0.009)) * -4 : 0;
    const headY = 104 + Math.sin(now * 0.0028) * 1.8 + bounce;

    let blink = 0;
    if (now >= nextBlinkAt) {
      const e = now - nextBlinkAt;
      if (e < 145) blink = Math.sin((e / 145) * Math.PI);
      else nextBlinkAt = now + 2400 + Math.random() * 2600;
    }
    let twitch = 0;
    if (now >= nextTwitchAt) {
      const e = now - nextTwitchAt;
      if (e < 210) twitch = Math.sin((e / 210) * Math.PI * 2) * 0.13;
      else nextTwitchAt = now + 3800 + Math.random() * 3400;
    }

    const tap =
      now < clickUntil
        ? Math.sin(((clickUntil - now) / 260) * Math.PI) * 3.5
        : 0;
    let desLX = REST_PAW_L.x;
    let desLY = REST_PAW_L.y;
    let desRX = REST_PAW_R.x;
    let desRY = REST_PAW_R.y;
    if (isTyping && strikeSide) {
      // The striking paw goes to its key; the other lifts a little off the
      // keyboard, ready for the next one.
      if (strikeSide === "L") {
        desLX = strikeTarget.x;
        desLY = strikeTarget.y;
        desRY = REST_PAW_R.y - 12;
      } else {
        desRX = strikeTarget.x;
        desRY = strikeTarget.y;
        desLY = REST_PAW_L.y - 12;
      }
    } else if (isMousing) {
      desLX = mouseX + 4;
      desLY = mouseY - 3 + tap;
    }
    pawLX = lerp(pawLX, desLX, kPaw);
    pawLY = lerp(pawLY, desLY, kPaw);
    pawRX = lerp(pawRX, desRX, kPaw);
    pawRY = lerp(pawRY, desRY, kPaw);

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

    // Back to front: shadow, tail, ears, body, hind paws, face, desk, forelegs, bubbles.
    ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
    ctx.beginPath();
    ctx.ellipse(HIP_X, BASE_Y + 3, 74, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    drawTail(ctx, c, now);
    drawEars(ctx, c, headX, headY, headTilt, twitch);
    drawBody(ctx, c, headX, headY, headTilt);
    drawHindPaws(ctx, c);
    drawFace(
      ctx,
      c,
      headX,
      headY,
      headTilt,
      pupilX,
      pupilY,
      blink,
      now < happyUntil,
    );

    drawKeyboard(ctx, pressedKeys, now);
    const pulse = now < clickUntil ? clamp((clickUntil - now) / 260, 0, 1) : 0;
    drawMouse(ctx, mouseX, mouseY, clickKind, pulse);
    for (const r of clickRings) {
      const p = r.age / 0.38;
      ctx.save();
      ctx.strokeStyle = `rgba(232, 137, 44, ${(1 - p) * 0.75})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 18 + p * 22, 24 + p * 22, 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const sLX = isMousing ? headX - 34 : headX - 24;
    const sLY = isMousing ? headY + 90 : headY + 100;
    drawForeleg(ctx, c, sLX, sLY, pawLX, pawLY, "L");
    drawForeleg(ctx, c, headX + 24, headY + 100, pawRX, pawRY, "R");

    drawBubbles(ctx, bubbles);
    raf = window.requestAnimationFrame(frame);
  };
  raf = window.requestAnimationFrame(frame);

  return {
    el: canvas,
    playBeat,
    playLive,
    pressKey: (token) => strikeKey(keyForToken(token)),
    useMouse,
    destroy: () => {
      destroyed = true;
      clearKeyQueue();
      window.cancelAnimationFrame(raf);
    },
  };
}

function paintAvatar(canvas, c){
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
export function tabbyAvatar(
  className = "avatar",
  sizePx = 32,
  coatId,
){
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
export function coatPicker(){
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
