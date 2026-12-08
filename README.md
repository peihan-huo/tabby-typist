# Tabby Typist

A little cat that sits at a keyboard and types along with you, in the
style of the [Clack-Clack](https://github.com/Chingyim/Clack-Clack) desktop pet.

- Type and it presses the same keys (the keycaps pop up as it types).
- Move, click, right-click or scroll and it reaches over and uses its mouse.
- It follows what it's doing with its eyes, blinks, twitches an ear and swishes its tail.
- Pick a grey tabby, orange tabby or black cat.

## On your Mac desktop

The cat sits in a corner of the screen, on top of every window, and clicks
go straight through it. A cat icon in the menu bar lets you pick the cat,
change its size, move it, hide the typed letters, open it at login, or quit.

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

Each rebuild gets a new signature, so after rebuilding you may need to turn
Tabby Typist off and on again in the Accessibility list.

## In a browser

**https://peihan-huo.github.io/tabby-typist/** — type anywhere on the page,
or move and click the mouse.

## Files

| File                       | What it is                                                         |
| -------------------------- | ------------------------------------------------------------------ |
| `cat.js`                   | The cat: drawn with the Canvas 2D API at 60 fps, no images or libraries |
| `index.html`               | The browser page                                                   |
| `desktop/TabbyTypist.swift`| The macOS app: a transparent window showing the cat, plus the menu |
| `desktop/pet.html`         | The page the app shows (`cat.js` is pasted in at launch)           |
| `desktop/build.sh`         | Builds `desktop/build/Tabby Typist.app`                            |
