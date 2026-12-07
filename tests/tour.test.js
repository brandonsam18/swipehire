import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { SHORT_TOUR, TOUR_STEPS } from "../tour.js";

test("the first tour is 5 steps, and the ? button plays every step", () => {
  assert.deepEqual(
    SHORT_TOUR.map((step) => step.id),
    ["swipe", "apply", "level", "plan", "tabs"],
  );
  assert.equal(TOUR_STEPS.length, 16);
  assert.equal(new Set(TOUR_STEPS.map((step) => step.id)).size, TOUR_STEPS.length, "each step needs its own id");
});

test("every step highlights something that exists on the page", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  // Made by app.js, so it's not in the page file.
  const madeLater = [".fight-boss-button"];
  for (const step of TOUR_STEPS) {
    assert.ok(step.title && step.text, "each step needs a title and text");
    for (const selector of [...step.targets, ...(step.tip?.targets ?? [])].filter((target) => !madeLater.includes(target))) {
      const found = selector.startsWith("#")
        ? html.includes(`id="${selector.slice(1)}"`)
        : new RegExp(`class="[^"]*\\b${selector.slice(1)}\\b`).test(html);
      assert.ok(found, `${step.title}: ${selector} isn't in index.html`);
    }
  }
});
