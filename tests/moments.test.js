import assert from "node:assert/strict";
import { test } from "node:test";
import { dayKey } from "../game.js";
import { activityFeed, momentText, nextMoments, streakMoments, yourMoment } from "../moments.js";

// Saturday, December 5, 2026, 3 pm.
const NOW = new Date(2026, 11, 5, 15, 0);
const days = (...keys) => new Set(keys);
// The `length` days ending on December `lastDay`.
const run = (lastDay, length) => Array.from({ length }, (_, index) => dayKey(new Date(2026, 11, lastDay - index)));

test("streak milestones are found on the day each streak reached them", () => {
  const moments = streakMoments(days(...run(5, 7)), "2026-11-29");
  assert.deepEqual(
    moments.map((moment) => moment.id).sort(),
    ["streak-3-2026-12-01", "streak-7-2026-12-05"],
  );
  assert.deepEqual(streakMoments(days("2026-12-01", "2026-12-02"), "2026-11-29"), [], "2 days isn't a milestone");
});

test("a new streak reaching 3 again is a new moment", () => {
  const moments = streakMoments(days("2026-11-29", "2026-11-30", "2026-12-01", "2026-12-03", "2026-12-04", "2026-12-05"), "2026-11-29");
  assert.deepEqual(moments.map((moment) => moment.id).sort(), ["streak-3-2026-12-01", "streak-3-2026-12-05"]);
});

test("level-ups since the last save are added, old moments drop off after a week", () => {
  const old = { id: "level-2-2026-11-20", type: "level", value: 2, day: "2026-11-20", at: "2026-11-20T18:00:00.000Z" };
  const moments = nextMoments({ saved: [old], previousLevel: 4, level: 5, streakDays: days(...run(5, 3)), now: NOW });
  assert.deepEqual(moments.map((moment) => moment.id).sort(), ["level-5-2026-12-05", "streak-3-2026-12-05"]);
  assert.ok(!moments.some((moment) => moment.id === old.id), "more than a week old");
  assert.equal(nextMoments({ saved: [], previousLevel: 5, level: 5, streakDays: days(), now: NOW }).length, 0, "no level-up, no streak");
  assert.equal(nextMoments({ saved: [], level: 5, streakDays: days(), now: NOW }).length, 0, "setting up isn't a level-up");
});

test("a moment keeps the time it was first shared", () => {
  const first = nextMoments({ previousLevel: 4, level: 5, streakDays: days(), now: NOW });
  const later = nextMoments({ saved: first, previousLevel: 5, level: 5, streakDays: days(), now: new Date(2026, 11, 5, 20) });
  assert.deepEqual(later, first);
});

test("the feed mixes everyone's moments, newest first, with friendly text", () => {
  const ben = { id: "ben", nickname: "Ben", moments: [{ id: "streak-7-2026-12-04", type: "streak", value: 7, day: "2026-12-04", at: "2026-12-04T17:00:00.000Z" }] };
  const you = { id: "ava", nickname: "Ava", isYou: true, moments: [{ id: "level-5-2026-12-05", type: "level", value: 5, day: "2026-12-05", at: "2026-12-05T20:00:00.000Z" }] };
  const feed = activityFeed([you, ben], NOW);
  assert.deepEqual(feed.map((moment) => moment.playerId), ["ava", "ben"]);
  assert.equal(momentText(feed[1], "Ben"), "Ben hit a 7-day streak");
  assert.equal(momentText(feed[0], "You"), "You reached level 5");
  assert.equal(yourMoment(feed[1]), "your 7-day streak");
});
