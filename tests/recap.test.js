import assert from "node:assert/strict";
import { test } from "node:test";
import { withStage } from "../game.js";
import { buildRecap, seasonRange } from "../recap.js";
import { computeStats } from "../stats.js";

const NOW = new Date(2026, 11, 6, 15, 0);
const PLAYER = { bestStreak: 9, level: 4, title: "Cover Letter Knight" };

function applied(month, day, fieldId = "computing") {
  return { at: new Date(2026, month, day, 12, 0).toISOString(), fieldId, company: "Secret Corp", title: "Secret Role", notes: "Secret note" };
}

function recapOf(applications, player = PLAYER, bosses = 0) {
  return buildRecap(computeStats(applications, NOW), player, bosses, NOW);
}

const cardOf = (recap, id) => recap.cards.find((card) => card.id === id);

test("there's no recap before the first application", () => {
  assert.equal(recapOf([]), null);
});

test("the recap shows the same numbers as the Stats tab", () => {
  const applications = [applied(8, 14), applied(10, 2), applied(10, 2), applied(10, 2, "law"), applied(11, 1, "law")];
  const recap = recapOf(applications, PLAYER, 2);
  assert.deepEqual(
    recap.cards.map((card) => card.id),
    ["applied", "biggest-day", "streak", "field", "bosses", "level"],
  );
  assert.equal(recap.range, "Sep 14 – Dec 6, 2026");
  assert.equal(cardOf(recap, "applied").value, "5");
  assert.equal(cardOf(recap, "biggest-day").value, "3 applied");
  assert.equal(cardOf(recap, "biggest-day").label, "in one day, Nov 2");
  assert.equal(cardOf(recap, "streak").value, "9 days");
  assert.equal(cardOf(recap, "field").value, "Computing & Data");
  assert.equal(cardOf(recap, "field").label, "top field, 3 applied");
  assert.equal(cardOf(recap, "bosses").value, "2 bosses");
  assert.equal(cardOf(recap, "level").value, "Level 4");
});

test("a new player's recap skips the cards with nothing to show", () => {
  const recap = recapOf([applied(11, 6, "other")], { ...PLAYER, bestStreak: 1 });
  assert.deepEqual(
    recap.cards.map((card) => card.id),
    ["applied", "level"],
  );
  assert.equal(cardOf(recap, "applied").label, "internship");
  assert.equal(recap.range, "Dec 6, 2026");
});

test("company names, notes, and rejections never reach the recap", () => {
  const applications = [withStage(applied(10, 2), "rejected", NOW), applied(10, 2)];
  assert.doesNotMatch(JSON.stringify(recapOf(applications, PLAYER, 1)), /secret|reject/i);
});

test("a season that crosses New Year's names both years", () => {
  assert.equal(seasonRange(new Date(2026, 8, 14), new Date(2027, 1, 3)), "Sep 14, 2026 – Feb 3, 2027");
});
