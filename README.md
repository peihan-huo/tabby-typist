# Tabby Typist

A little cat that sits at a keyboard and types along with you, in the
style of the [Clack-Clack](https://github.com/Chingyim/Clack-Clack) desktop pet.

- Type and it presses the same keys (the keycaps pop up as it types).
- Choose **Standard** (default cat-perspective desk) or **Mirror My Hands** (left-hand keys on the left paw, right-hand keys and wireless mouse on the right).
- Move, click, right-click or scroll and Tabby leans toward the wireless mouse, reaching with the nearest paw. The shoulder eases back when you stop.
- Stroke the cat’s head and it squints happily and floats pink hearts while keeping its paw on the mouse.
- Leave it idle for slow blinks, tail-tip flicks, and a yawn before it curls into a sleeping loaf with floating `z`/`Z`s until woken.
- Switch between a grey tabby, orange tabby or black cat for a full-scale cat confrontation handover.

## On your Windows desktop

Download **TabbyTypist-…-setup.exe** (installs it) or
**TabbyTypist-…-portable.exe** (runs without installing) from
[Releases](https://github.com/peihan-huo/tabby-typist/releases/latest).
The app isn't code-signed, so the first time Windows SmartScreen may warn:
choose **More info → Run anyway**.

The cat sits above the taskbar in the bottom-right corner, on top of every
window, and clicks go straight through it. Right-click the cat icon in the
system tray to pick the cat, change its size, choose its orientation
(**Standard** or **Mirror My Hands**), move it, hide the typed letters, open
it at login, or quit. It sees your typing straight away (no permission needed
on Windows); keys only ever become the cat's animation: nothing is recorded,
stored or sent.

To build it yourself: `cd windows && npm ci && npm run dist` (on Windows),
or run it from source with `npm start`. Pushing a `v*` tag builds it on
GitHub Actions and publishes a release.

## On your Mac desktop

The cat sits in a corner of the screen, on top of every window, and clicks
go straight through it. A cat icon in the menu bar lets you pick the cat,
change its size, choose its orientation (**Standard** or **Mirror My Hands**),
move it, hide the typed letters, open it at login, or quit.

```sh
desktop/build.sh                       # needs: xcode-select --install
open "desktop/build/Tabby Typist.app"  # or drag it into /Applications
```

The cat follows your mouse straight away. To let it type along with you,
allow **Tabby Typist** in System Settings → Privacy & Security →
Accessibility (the menu has a shortcut). Key presses only ever become the
cat's animation: nothing is recorded, stored or sent. macOS hides typing in
password fields from it, and **Show Typed Letters** turns off the letters
in the key bubbles if you share your screen.

If the cat stops reacting to typing (for example after updating from an
older build), reset its permission and allow it again:
`tccutil reset Accessibility io.github.peihan-huo.tabby-typist`, then reopen the app.

## In a browser

**https://peihan-huo.github.io/tabby-typist/** — type anywhere on the page,
or move and click the mouse.

## Tests

Run `node --test cat.test.mjs` with Node.js 24. The tests use a simulated
clock and a recording canvas and need no packages.

## Files

| File                       | What it is                                                         |
| -------------------------- | ------------------------------------------------------------------ |
| `cat.js`                   | The cat: drawn with Canvas 2D at display speed during interaction and up to 15 fps at rest |
| `index.html`               | The browser page                                                   |
| `desktop/TabbyTypist.swift`| The macOS app: a transparent window showing the cat, plus the menu |
| `desktop/pet.html`         | The page both desktop apps show (`cat.js` is pasted in at launch)  |
| `desktop/build.sh`         | Builds `desktop/build/Tabby Typist.app`                            |
| `windows/main.js`          | The Windows app (Electron): the same transparent window, a tray menu, and a keyboard and mouse hook |
| `.github/workflows/windows.yml` | Builds the Windows `.exe` files and publishes them on a `v*` tag |
