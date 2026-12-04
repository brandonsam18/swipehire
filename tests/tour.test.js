import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { TOUR_STEPS, TOUR_VERSION, tourSteps } from "../tour.js";

test("new players see every step; returning players see only what's new", () => {
  assert.equal(tourSteps(0).length, TOUR_STEPS.length);
  assert.equal(TOUR_STEPS.length, 8);
  const whatsNew = tourSteps(1);
  assert.deepEqual(
    whatsNew.map((step) => step.title),
    ["See your best matches first", "Quests and weekly challenges", "Track and review", "Apply faster"],
  );
  assert.deepEqual(tourSteps(TOUR_VERSION), [], "nothing new for players who saw the latest tour");
});

test("every step highlights something that exists on the page", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const step of TOUR_STEPS) {
    assert.ok(step.title && step.text, "each step needs a title and text");
    for (const selector of step.targets) {
      const found = selector.startsWith("#")
        ? html.includes(`id="${selector.slice(1)}"`)
        : new RegExp(`class="[^"]*\\b${selector.slice(1)}\\b`).test(html);
      assert.ok(found, `${step.title}: ${selector} isn't in index.html`);
    }
  }
});
