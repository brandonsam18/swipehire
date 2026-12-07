import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { TOUR_STEPS, TOUR_VERSION, tourSteps } from "../tour.js";

test("new players see every step; returning players see only what's new", () => {
  assert.equal(tourSteps(0).length, TOUR_STEPS.length);
  assert.equal(TOUR_STEPS.length, 14);
  const newSince = (version) => tourSteps(version).map((step) => step.title);
  assert.deepEqual(newSince(4), ["Start with today's plan", "Beat the interview boss"]);
  assert.deepEqual(newSince(3), ["Catch new internships", "Start with today's plan", "Track ones you found elsewhere", "Beat the interview boss"]);
  assert.deepEqual(newSince(1), [
    "See your best matches first",
    "Catch new internships",
    "Start with today's plan",
    "Quests and weekly challenges",
    "Track and review",
    "Track ones you found elsewhere",
    "Apply in time",
    "Beat the interview boss",
    "Bring your friends",
    "Apply faster",
  ]);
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
