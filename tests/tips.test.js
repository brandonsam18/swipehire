import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeProgress } from "../merge-progress.js";
import { hasSeenTour, mergeRecords, readRecord, readyTips, unseenTips } from "../tips.js";

const ids = (steps) => steps.map((step) => step.id);
const JUST_STARTED = { view: "discover", swipes: 0, applied: 0, hasResume: false, hasAlerts: false, isSearching: false };
const NEW_PLAYER = readRecord({ shortTourDone: true });

test("new players get the tour once, then a tip for each other feature", () => {
  assert.equal(hasSeenTour(readRecord(undefined)), false);
  assert.equal(hasSeenTour(NEW_PLAYER), true);
  assert.deepEqual(ids(unseenTips(NEW_PLAYER)), ["feedback", "filters", "matches", "alerts", "weekly", "boss", "duel", "recap", "friends", "answers", "shop"]);
});

test("players who took the long tour don't repeat it, and only get tips for what's newer", () => {
  assert.equal(hasSeenTour(readRecord({ tourDone: true })), true);
  assert.deepEqual(ids(unseenTips(readRecord({ tourVersion: 5 }))), ["feedback", "duel", "recap"]);
  assert.deepEqual(ids(unseenTips(readRecord({ tourVersion: 3 }))), ["feedback", "alerts", "boss", "duel", "recap"]);
});

test("replaying the tour doesn't bring old tips back", () => {
  const replayed = mergeRecords(readRecord({ tourVersion: 5 }), readRecord({ shortTourDone: true, seenTipIds: ["feedback", "duel", "recap"] }));
  assert.deepEqual(unseenTips(replayed), []);
});

test("a tip that was shown never comes back, even when two devices each showed one", () => {
  const base = { seen: { shortTourDone: true } };
  const phone = { seen: { shortTourDone: true, seenTipIds: ["boss"] } };
  const laptop = { seen: { shortTourDone: true, seenTipIds: ["shop"] } };
  const remaining = ids(unseenTips(readRecord(mergeProgress(base, phone, laptop).seen)));
  assert.ok(!remaining.includes("boss") && !remaining.includes("shop"));
  assert.equal(remaining.length, 9);
});

test("tips wait until they're useful", () => {
  const ready = (changes) => ids(readyTips(NEW_PLAYER, { ...JUST_STARTED, ...changes }));
  // These only show once their part of the app is on screen.
  const whenReached = ["boss", "recap", "shop"];
  assert.deepEqual(ready({}), whenReached);
  assert.deepEqual(ready({ swipes: 5 }).slice(0, 2), ["feedback", "filters"], "asks for feedback first");
  assert.ok(!ready({ swipes: 5, isSearching: true }).includes("filters"), "already using them");
  assert.ok(ready({ swipes: 15 }).includes("matches"));
  assert.ok(!ready({ swipes: 15, hasResume: true }).includes("matches"), "already added a resume");
  assert.ok(ready({ isSearching: true }).includes("alerts"));
  assert.ok(ready({ applied: 1 }).includes("answers"));
  assert.ok(ready({ applied: 2 }).includes("weekly"));
  assert.ok(ready({ applied: 3 }).includes("duel"));
  assert.ok(ready({ view: "friends" }).includes("friends"));
});
