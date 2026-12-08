// Copies the cat (../cat.js) and the page that shows it (../desktop/pet.html)
// into assets/, so the packaged app carries the same files as the Mac app.
const fs = require("node:fs");
const path = require("node:path");

const out = path.join(__dirname, "assets");
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(__dirname, "..", "cat.js"), path.join(out, "cat.js"));
fs.copyFileSync(
  path.join(__dirname, "..", "desktop", "pet.html"),
  path.join(out, "pet.html"),
);
