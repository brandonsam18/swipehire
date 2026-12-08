import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDemo } from "../demo-data.js";
import { computeProgress, withStage } from "../game.js";
import { canGhost, followUpNudges, ghostable } from "../nudges.js";
import { CARDS, cardFor, collectedCards } from "../rejection-cards.js";
import { coinsEarned } from "../shop.js";
import { computeStats } from "../stats.js";

const NOW = new Date(2026, 11, 8, 12);
const daysAgo = (days) => new Date(2026, 11, 8 - days, 12);
const applied = (days) => ({ at: daysAgo(days).toISOString(), fresh: false, roleIds: [], metroIds: [], company: "Acme" });
const ids = Array.from({ length: 2000 }, (_, index) => `posting-${index}`);

test("only rejected and ghosted applications have a card, of the right kind", () => {
  assert.equal(cardFor("a", applied(5)), null);
  assert.equal(cardFor("a", withStage(applied(5), "offer", NOW)), null);
  assert.equal(cardFor("a", withStage(applied(5), "rejected", NOW)).kind, "rejected");
  assert.equal(cardFor("a", withStage(applied(70), "ghosted", NOW)).kind, "ghosted");
});

test("marking a rejection again gives the same card", () => {
  const rejected = withStage(applied(5), "rejected", NOW);
  const again = withStage(withStage(rejected, "applied", NOW), "rejected", NOW);
  for (const id of ids.slice(0, 50)) assert.equal(cardFor(id, again), cardFor(id, rejected));
});

test("every card can turn up, legendary ones least, and an interview means rare or better", () => {
  assert.equal(new Set(CARDS.map((card) => card.id)).size, CARDS.length);
  const rejected = withStage(applied(5), "rejected", NOW);
  const drawn = ids.map((id) => cardFor(id, rejected));
  const found = new Set([...drawn, ...ids.map((id) => cardFor(id, withStage(applied(70), "ghosted", NOW)))]);
  assert.equal(found.size, CARDS.length);
  const count = (rarity) => drawn.filter((card) => card.rarity === rarity).length;
  assert.ok(count("common") > count("rare") && count("rare") > count("legendary"));
  const interviewed = withStage(withStage(applied(9), "interview", NOW), "rejected", NOW);
  assert.ok(ids.every((id) => cardFor(id, interviewed).rarity !== "common"));
});

test("an application can be ghosted after 60 days without news, even if the player followed up", () => {
  assert.equal(canGhost(applied(59), NOW), false);
  assert.equal(canGhost(applied(60), NOW), true);
  const followedUp = { ...applied(70), events: [{ type: "follow-up", at: "2026-12-01T12:00" }] };
  assert.equal(canGhost(followedUp, NOW), true);
  assert.equal(canGhost(withStage(applied(90), "interview", daysAgo(10)), NOW), false);
  assert.equal(canGhost(withStage(applied(90), "interview", daysAgo(61)), NOW), true);
  for (const stage of ["offer", "rejected", "ghosted"]) assert.equal(canGhost(withStage(applied(200), stage, daysAgo(100)), NOW), false);
  assert.deepEqual(ghostable({ a: applied(61), b: applied(5), c: applied(80) }, NOW).map(({ postingId }) => postingId), ["c", "a"]);
});

test("ghosting isn't a reply, earns nothing, stops reminders, and ends if they answer", () => {
  const quiet = applied(70);
  const ghosted = withStage(quiet, "ghosted", NOW);
  assert.equal(computeStats([ghosted], NOW).heardBack, 0);
  const reward = (application) => {
    const progress = computeProgress([application], [], { now: NOW });
    return [progress.xp, coinsEarned(progress)];
  };
  assert.deepEqual(reward(ghosted), reward(quiet));
  assert.deepEqual(followUpNudges({ a: ghosted }, NOW), []);
  assert.deepEqual(withStage(ghosted, "rejected", NOW).reached, { rejected: NOW.toISOString() });
  assert.deepEqual(withStage(ghosted, "interview", NOW).reached, { interview: NOW.toISOString() });
});

test("the demo has cards to look at and an application to ghost", () => {
  const { storage } = buildDemo(NOW);
  assert.equal(collectedCards(storage.appliedPostings).length, 7);
  assert.equal(ghostable(storage.appliedPostings, NOW).length, 1);
});
