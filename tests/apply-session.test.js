import assert from "node:assert/strict";
import { test } from "node:test";
import { comboCoins, sessionCoins, sessionQueue, sessionSummary } from "../apply-session.js";

test("apply-soon jobs come first, newest first, then the rest in their order", () => {
  const job = (id, date_posted, soon) => ({ id, date_posted, soon });
  const queue = sessionQueue([job("old", 1, false), job("soonOld", 2, true), job("other", 9, false), job("soonNew", 5, true)], (posting) => posting.soon);
  assert.deepEqual(queue.map(({ id }) => id), ["soonNew", "soonOld", "old", "other"]);
});

test("the combo bonus starts at the third application and is capped", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(comboCoins), [0, 0, 0, 5, 10, 15]);
  assert.equal(comboCoins(100), 50);
});

test("each session earns its own bonus, from the applications that are still there", () => {
  const a = "2026-12-09T10:00:00.000Z";
  const b = "2026-12-10T10:00:00.000Z";
  const applications = [{ session: a }, { session: a }, { session: a }, { session: b }, { session: b }, {}, {}];
  assert.equal(sessionCoins(applications), 5);
  // Taking the third one back takes its bonus with it.
  assert.equal(sessionCoins(applications.slice(1)), 0);
});

test("the summary adds up what the session's applications earned", () => {
  const session = "2026-12-09T10:00:00.000Z";
  const applications = [{ session, fresh: true }, { session }, { session }, { session: "another" }];
  const earned = ({ fresh }) => ({ xp: fresh ? 125 : 100, coins: fresh ? 15 : 10 });
  assert.deepEqual(sessionSummary(applications, session, earned, new Date("2026-12-09T10:12:20.000Z")), {
    applied: 3,
    xp: 325,
    coins: 35 + 5,
    minutes: 12,
  });
});
