import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FOLLOW_UP, FOLLOW_UP_QUESTION, emptyAnswers, fillIn, followUpAnswer } from "../answers.js";
import { computeProgress, withStage } from "../game.js";
import { followUpNudges, withFollowUp, withRemindersOff, withSnooze } from "../nudges.js";
import { coinsEarned } from "../shop.js";

const NOW = new Date(2026, 11, 3, 15, 0);
const DAY = 86400000;

function appliedDaysAgo(days) {
  return { at: new Date(NOW - days * DAY).toISOString(), fresh: false, roleIds: [] };
}

test("applications quiet for two weeks get a nudge, quietest first", () => {
  const nudges = followUpNudges({ recent: appliedDaysAgo(5), old: appliedDaysAgo(30), twoWeeks: appliedDaysAgo(14) }, NOW);
  assert.deepEqual(nudges.map((nudge) => `${nudge.postingId} ${nudge.daysQuiet}`), ["old 30", "twoWeeks 14"]);
});

test("applications with news are not nudged, and a new stage restarts the clock", () => {
  const old = appliedDaysAgo(30);
  const interviewed = withStage(old, "interview", NOW);
  const rejected = withStage(old, "rejected", NOW);
  const assessmentToday = withStage(old, "assessment", NOW);
  assert.deepEqual(followUpNudges({ interviewed, rejected, assessmentToday }, NOW), []);
});

test("following up hides the nudge for two weeks and records a follow-up date", () => {
  const followedUp = withFollowUp(appliedDaysAgo(20), NOW);
  assert.equal(followedUp.events.at(-1).type, "follow-up");
  assert.equal(followedUp.events.at(-1).at, "2026-12-03T15:00");
  assert.equal("nudge" in followedUp, false, "no undefined field for Firestore to reject");
  assert.deepEqual(followUpNudges({ followedUp }, NOW), []);
  assert.equal(followUpNudges({ followedUp }, new Date(NOW.getTime() + 15 * DAY)).length, 1);
});

test("snoozing hides a nudge for a week; turning reminders off hides it for good", () => {
  const snoozed = withSnooze(appliedDaysAgo(20), NOW);
  const off = withRemindersOff(appliedDaysAgo(20));
  assert.deepEqual(followUpNudges({ snoozed, off }, NOW), []);
  const eightDaysLater = new Date(NOW.getTime() + 8 * DAY);
  assert.deepEqual(followUpNudges({ snoozed, off }, eightDaysLater).map((nudge) => nudge.postingId), ["snoozed"]);
});

test("each follow-up from a nudge earns 20 XP and 5 coins", () => {
  const before = computeProgress([appliedDaysAgo(20)], [], { now: NOW });
  const after = computeProgress([withFollowUp(appliedDaysAgo(20), NOW)], [], { now: NOW });
  assert.equal(after.xp - before.xp, 20);
  assert.equal(coinsEarned(after) - coinsEarned(before), 5);
});

test("the follow-up message starts from a template and fills in the company and role", () => {
  const answers = emptyAnswers();
  const entry = followUpAnswer(answers);
  assert.equal(entry.question, FOLLOW_UP_QUESTION);
  assert.equal(entry.answer, DEFAULT_FOLLOW_UP);
  assert.equal(followUpAnswer(answers), entry, "it's only added once");
  const message = fillIn(entry.answer, { company_name: "Stripe", title: "Data Intern" });
  assert.ok(message.includes("Data Intern position at Stripe"));
});
