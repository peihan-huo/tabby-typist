// Tabby Typist for Windows: the cat sits in a corner of the screen, on top of
// every window, and types and mouses along with you.
//
// A frameless, transparent, click-through window shows pet.html with cat.js
// pasted in. A global keyboard and mouse hook (uiohook-napi) forwards each key
// press, mouse move, click and scroll to the cat. Nothing is stored or sent
// anywhere: a key only ever becomes a call to the cat's pressKey().

const fs = require("node:fs");
const path = require("node:path");
const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  screen,
} = require("electron");
const { uIOhook, UiohookKey } = require("uiohook-napi");

const ASPECT = 392 / 440;
const SIZES = { small: 180, medium: 260, large: 360 };
const COATS = [
  ["grey", "Grey tabby"],
  ["orange", "Orange tabby"],
  ["black", "Black cat"],
];

// ------------------------------------------------------------------ settings

const settingsFile = () => path.join(app.getPath("userData"), "settings.json");
let settings = {
  coat: "grey",
  size: "medium",
  mirrored: false,
  showKeys: true,
  position: null,
};

function loadSettings() {
  try {
    settings = {
      ...settings,
      ...JSON.parse(fs.readFileSync(settingsFile(), "utf8")),
    };
  } catch {
    // First run, or an unreadable file: keep the defaults.
  }
}

function saveSettings() {
  try {
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (e) {
    console.error("Tabby Typist: could not save settings:", e);
  }
}

// ------------------------------------------------------------------ the window

let win = null;
let tray = null;
let moving = false;

function catSize() {
  const w = SIZES[settings.size] ?? SIZES.medium;
  return { width: w, height: Math.round(w * ASPECT) };
}

function defaultPosition({ width, height }) {
  const area = screen.getPrimaryDisplay().workArea;
  return {
    x: area.x + area.width - width - 24,
    y: area.y + area.height - height - 8,
  };
}

/** The saved position, if it is still on some screen. */
function savedPosition(size) {
  const p = settings.position;
  if (!p) return null;
  const onScreen = screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return (
      p.x + size.width > a.x &&
      p.x < a.x + a.width &&
      p.y + size.height > a.y &&
      p.y < a.y + a.height
    );
  });
  return onScreen ? p : null;
}

function pageHtml() {
  const dir = path.join(__dirname, "assets");
  const page = fs.readFileSync(path.join(dir, "pet.html"), "utf8");
  // cat.js is an ES module; drop its `export`s so it runs as a classic script
  // in a page loaded from a string.
  const cat = fs
    .readFileSync(path.join(dir, "cat.js"), "utf8")
    .replace(/^export /gm, "");
  return page.replace("/*CAT_JS*/", () => cat);
}

function createWindow() {
  const size = catSize();
  const pos = savedPosition(size) ?? defaultPosition(size);
  win = new BrowserWindow({
    ...size,
    ...pos,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: { backgroundThrottling: false, contextIsolation: true },
  });
  win.setAlwaysOnTop(true, "screen-saver");
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true);
  win.on("moved", () => {
    const [x, y] = win.getPosition();
    settings.position = { x, y };
    saveSettings();
  });
  win.webContents.on("did-finish-load", () => {
    call(`tabby.coat(${JSON.stringify(settings.coat)}, false)`);
    call(`tabby.mirrored(${Boolean(settings.mirrored)})`);
    call(`tabby.showKeys(${settings.showKeys})`);
    win.showInactive();
  });
  win.webContents.on("console-message", (e) => {
    if (e.level === "warning" || e.level === "error")
      console.error("Tabby Typist page:", e.message);
  });
  win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(pageHtml()));
}

function call(script) {
  if (win && !win.isDestroyed()) {
    win.webContents
      .executeJavaScript(`window.tabby && ${script}`)
      .catch(() => {});
  }
}

function resize(name) {
  settings.size = name;
  const b = win.getBounds();
  const { width, height } = catSize();
  // Keep the bottom-right corner where it is.
  win.setBounds({
    x: b.x + b.width - width,
    y: b.y + b.height - height,
    width,
    height,
  });
  settings.position = { x: b.x + b.width - width, y: b.y + b.height - height };
  saveSettings();
  buildMenu();
}

function setMoving(on) {
  moving = on;
  win.setIgnoreMouseEvents(!on);
  win.setFocusable(on);
  call(
    on
      ? `document.body.style.cssText = "-webkit-app-region: drag; outline: 2px dashed #e8590c; outline-offset: -3px; border-radius: 14px; cursor: move"`
      : `document.body.style.cssText = ""`,
  );
  buildMenu();
}

// ------------------------------------------------------------------ global input

const keyName = Object.fromEntries(
  Object.entries(UiohookKey).map(([k, v]) => [v, k]),
);
const SPECIAL = {
  Space: " ",
  Enter: "Return",
  NumpadEnter: "Return",
  Tab: "Tab",
  Backspace: "Backspace",
  Delete: "Backspace",
  Escape: "Escape",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "up",
  CapsLock: "caps",
  Shift: "shift",
  ShiftRight: "rshift",
  Ctrl: "ctrl",
  CtrlRight: "rctrl",
  Alt: "alt",
  AltRight: "ralt",
  Meta: "cmd",
  MetaRight: "rcmd",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Semicolon: ";",
  Quote: "'",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Minus: "-",
  Equal: "=",
};

/** What to tell the cat for a key, or null to ignore it. */
function keyToken(code) {
  const name = keyName[code];
  if (!name) return null;
  if (name in SPECIAL) return SPECIAL[name];
  if (name.length === 1) return name.toLowerCase(); // A-Z, 0-9
  if (/^Numpad\d$/.test(name)) return name.slice(-1);
  return null;
}

/** Where the pointer is, as fractions of the screen it is on (0,0 top-left). */
function pointer() {
  const p = screen.getCursorScreenPoint();
  const b = screen.getDisplayNearestPoint(p).bounds;
  return [(p.x - b.x) / b.width, (p.y - b.y) / b.height];
}

/** Where the pointer is relative to the cat window ((0,0) top-left, (1,1) bottom-right). */
function windowPointer() {
  if (moving || !win || win.isDestroyed()) return null;
  const p = screen.getCursorScreenPoint();
  const b = win.getBounds();
  if (b.width <= 0 || b.height <= 0) return null;
  return [(p.x - b.x) / b.width, (p.y - b.y) / b.height];
}

function mouse(click) {
  const [x, y] = pointer();
  const c = click ? JSON.stringify(click) : "null";
  const wp = windowPointer();
  if (wp) {
    call(`tabby.mouse(${x}, ${y}, ${c}, ${wp[0]}, ${wp[1]})`);
  } else {
    call(`tabby.mouse(${x}, ${y}, ${c})`);
  }
}

function startInput() {
  const down = new Set();
  let lastMove = 0;
  let lastScroll = 0;
  uIOhook.on("keydown", (e) => {
    if (down.has(e.keycode)) return; // held key repeating
    down.add(e.keycode);
    const t = keyToken(e.keycode);
    if (t !== null) call(`tabby.key(${JSON.stringify(t)})`);
  });
  uIOhook.on("keyup", (e) => down.delete(e.keycode));
  uIOhook.on("mousemove", () => {
    const now = Date.now();
    if (now - lastMove < 28) return;
    lastMove = now;
    mouse(null);
  });
  uIOhook.on("mousedown", (e) => {
    if (moving) return;
    mouse(e.button === 2 ? "right" : "left");
  });
  uIOhook.on("wheel", () => {
    const now = Date.now();
    if (now - lastScroll < 250) return;
    lastScroll = now;
    mouse("scroll");
  });
  uIOhook.start();
}

// ------------------------------------------------------------------ tray menu

function buildMenu() {
  const menu = Menu.buildFromTemplate([
    { label: "Tabby Typist", enabled: false },
    { type: "separator" },
    ...COATS.map(([id, label]) => ({
      label,
      type: "radio",
      checked: settings.coat === id,
      click: () => {
        settings.coat = id;
        saveSettings();
        call(`tabby.coat(${JSON.stringify(id)})`);
      },
    })),
    { type: "separator" },
    {
      label: "Size",
      submenu: Object.keys(SIZES).map((name) => ({
        label: name[0].toUpperCase() + name.slice(1),
        type: "radio",
        checked: settings.size === name,
        click: () => resize(name),
      })),
    },
    {
      label: "Orientation",
      submenu: [
        [false, "Standard"],
        [true, "Mirror My Hands"],
      ].map(([mirror, label]) => ({
        label,
        type: "radio",
        checked: Boolean(settings.mirrored) === mirror,
        click: () => {
          settings.mirrored = mirror;
          saveSettings();
          call(`tabby.mirrored(${mirror})`);
        },
      })),
    },
    {
      label: moving ? "Done Moving" : "Move Cat",
      click: () => setMoving(!moving),
    },
    {
      label: "Show Typed Letters",
      type: "checkbox",
      checked: settings.showKeys,
      click: (item) => {
        settings.showKeys = item.checked;
        saveSettings();
        call(`tabby.showKeys(${item.checked})`);
      },
    },
    {
      label: "Open at Login",
      type: "checkbox",
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    },
    { type: "separator" },
    { label: "Quit Tabby Typist", click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  const icon = nativeImage
    .createFromPath(path.join(__dirname, "icon.png"))
    .resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip("Tabby Typist");
  tray.on("click", () => tray.popUpContextMenu());
  buildMenu();
}

// ------------------------------------------------------------------ start

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    loadSettings();
    createWindow();
    createTray();
    try {
      startInput();
    } catch (e) {
      // Without the hook the cat still sits there; it just can't follow you.
      console.error(
        "Tabby Typist: could not listen to the keyboard and mouse:",
        e,
      );
    }
  });
  app.on("window-all-closed", (e) => e.preventDefault());
  app.on("will-quit", () => uIOhook.stop());
}
