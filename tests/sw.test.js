import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("the offline copy has every file the live site serves", () => {
  // A file left out would be missing with no signal, and the app wouldn't open.
  const published = read("deploy.sh").match(/APP_FILES="([^"]*)"/)[1].split(/\s+/).filter(Boolean);
  const listed = [...read("sw.js").match(/const APP_FILES = \[([^\]]*)\]/)[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual([...listed].sort(), [...published].sort());
});

test("the offline copy saves the same Firebase version the app loads", () => {
  const version = read("account.js").match(/firebasejs\/([\d.]+)/)[1];
  assert.match(read("sw.js"), new RegExp(`firebasejs/${version.replaceAll(".", "\\.")}/`));
});
