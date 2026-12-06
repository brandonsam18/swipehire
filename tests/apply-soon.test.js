import assert from "node:assert/strict";
import { test } from "node:test";
import { ageText, isApplySoon, postingAgeInDays, savedListOrder } from "../apply-soon.js";

const NOW = new Date(Date.UTC(2026, 11, 5, 12));
const posted = (daysAgo, overrides = {}) => ({ id: `p${daysAgo}`, active: true, date_posted: NOW.getTime() / 1000 - daysAgo * 86400 - 60, ...overrides });

test("saved postings under 3 weeks old should be applied to soon", () => {
  assert.ok(isApplySoon(posted(9), { saved: true, applied: false }, NOW));
  assert.ok(isApplySoon(posted(20), { saved: true, applied: false }, NOW));
  assert.equal(isApplySoon(posted(21), { saved: true, applied: false }, NOW), false, "past the riskiest stretch");
  assert.equal(isApplySoon(posted(9), { saved: false, applied: false }, NOW), false, "only saved ones");
  assert.equal(isApplySoon(posted(9), { saved: true, applied: true }, NOW), false, "already applied");
  assert.equal(isApplySoon(posted(9, { active: false }), { saved: true, applied: false }, NOW), false, "already closed");
});

test("ages read naturally", () => {
  assert.equal(postingAgeInDays(posted(9), NOW), 9);
  assert.equal(ageText(0), "posted today");
  assert.equal(ageText(1), "1 day old");
  assert.equal(ageText(9), "9 days old");
});

test("the Saved list puts apply-soon first (newest first), then other open ones, then closed ones", () => {
  const list = [posted(40), posted(3), posted(60, { active: false }), posted(15), posted(30)];
  const isSoon = (posting) => isApplySoon(posting, { saved: true, applied: false }, NOW);
  const { soon, rest } = savedListOrder(list, isSoon);
  assert.deepEqual(soon.map((posting) => posting.id), ["p3", "p15"]);
  assert.deepEqual(rest.map((posting) => posting.id), ["p40", "p30", "p60"]);
});
