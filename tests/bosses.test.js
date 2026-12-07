import assert from "node:assert/strict";
import { test } from "node:test";
import { hasDetails } from "../application-details.js";
import { BOSS_REWARDS, activeBosses, battleKind, beatenBosses, bossFor, bossHealth, withBossBack, withBossBeaten } from "../bosses.js";
import { emptyPlan, planRows, updatedPlan } from "../daily-plan.js";
import { computeProgress, withStage } from "../game.js";
import { PREP_CHECKLISTS, withPrepItem } from "../prep.js";
import { chestsEarned, coinsEarned } from "../shop.js";

const now = new Date(2026, 11, 7, 9);
const applied = { at: new Date(2026, 11, 1).toISOString(), company: "Meta" };
const interviewing = withStage(applied, "interview", now);

function prepped(application, kind) {
  return PREP_CHECKLISTS[kind].items.filter((item) => !item.afterward).reduce((current, item) => withPrepItem(current, kind, item.id, true), application);
}

test("a boss appears with full health at the OA and Interview stages, always the same one", () => {
  assert.deepEqual(activeBosses({ a: applied }), []);
  assert.equal(activeBosses({ a: withStage(applied, "assessment") })[0].kind, "assessment");
  assert.equal(activeBosses({ a: interviewing })[0].kind, "interview");
  assert.equal(bossHealth(interviewing, "interview"), 100);
  assert.deepEqual(bossFor("a", "interview", "Meta"), bossFor("a", "interview", "Meta"));
  assert.match(bossFor("a", "interview", "Meta").name, / of Meta$/);
});

test("each prep step lowers its health, but only doing the interview finishes it", () => {
  assert.equal(bossHealth(withPrepItem(interviewing, "interview", "intro", true), "interview"), 85);
  // The thank-you note comes after the interview, so it isn't a hit.
  assert.equal(bossHealth(withPrepItem(interviewing, "interview", "thank-you", true), "interview"), 100);
  assert.equal(bossHealth(prepped(interviewing, "interview"), "interview"), 25);
  assert.equal(bossHealth(withBossBeaten(interviewing, "interview", now), "interview"), 0);
});

test("a win earns XP and coins, plus a chest only if all the prep was done first", () => {
  const rewards = (before, after) => {
    const [from, to] = [before, after].map((application) => computeProgress([application], [], { now }));
    const levelCoins = (to.level - from.level) * 100;
    return { xp: to.xp - from.xp, coins: coinsEarned(to) - coinsEarned(from) - levelCoins, chests: chestsEarned(to) - chestsEarned(from) };
  };
  const ready = prepped(interviewing, "interview");
  assert.deepEqual(rewards(interviewing, withBossBeaten(interviewing, "interview", now)), { ...BOSS_REWARDS.interview, chests: 0 });
  assert.deepEqual(rewards(ready, withBossBeaten(ready, "interview", now)), { ...BOSS_REWARDS.interview, chests: 1 });
  assert.deepEqual(rewards(ready, withBossBack(withBossBeaten(ready, "interview", now), "interview")), { xp: 0, coins: 0, chests: 0 });
});

test("a rejection keeps the win, and an interview can still be marked done after one", () => {
  const won = withStage(withBossBeaten(interviewing, "interview", now), "rejected", now);
  assert.equal(beatenBosses({ a: won }).length, 1);
  assert.equal(battleKind(withStage(interviewing, "rejected", now)), "interview");
  assert.equal(battleKind(withStage(applied, "rejected", now)), null);
  assert.ok(hasDetails({ ...applied, battles: won.battles }), "a win is worth warning about before it's deleted");
});

test("moving an application back below a stage takes its win back", () => {
  const won = withBossBeaten(interviewing, "interview", now);
  assert.deepEqual(beatenBosses({ a: withStage(won, "applied", now) }), []);
  assert.equal("battles" in withStage(applied, "interview", now), false);
});

test("beating the boss checks off today's interview in Today's plan", () => {
  const event = { id: "e1", type: "interview", at: "2026-12-07T14:00" };
  const stateFor = (application) => ({ applied: { a: application }, toApply: [], savedDates: [], appliedFor: () => null, isSoon: () => false });
  const before = { ...interviewing, events: [event] };
  const plan = updatedPlan(emptyPlan(), stateFor(before), now);
  const rowOf = (application) => planRows(plan, stateFor(application), now)[0];
  assert.deepEqual([rowOf(before).boss, rowOf(before).done], [true, false]);
  const after = rowOf(withBossBeaten(before, "interview", now));
  assert.deepEqual([after.boss, after.done], [false, true]);
});
