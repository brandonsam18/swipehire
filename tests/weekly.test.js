import assert from "node:assert/strict";
import { test } from "node:test";
import { computeProgress } from "../game.js";
import { ITEMS, itemById, pickChestItem, shopRotation } from "../items.js";
import { buyItem, emptyWallet, isForSale, walletState } from "../shop.js";
import { CHALLENGE_POOL, LIMITED_ITEM_IDS, challengesFor, limitedItemFor, weekEnd, weekKey, weeklyProgress } from "../weekly.js";

// Thursday, December 3, 2026; its week starts Monday, November 30.
const NOW = new Date(2026, 11, 3, 15, 0);
const THIS_WEEK = "2026-11-30";
const NEXT_WEEK = "2026-12-07";

function applicationOn(day, fieldId = "computing", extra = {}) {
  return { at: new Date(2026, 10, day, 12, 0).toISOString(), fresh: false, roleIds: [], fieldId, ...extra };
}

test("weeks start on Monday and end the next Monday at midnight", () => {
  assert.equal(weekKey(NOW), THIS_WEEK);
  assert.equal(weekKey(new Date(2026, 10, 30, 0, 1)), THIS_WEEK);
  assert.equal(weekKey(new Date(2026, 11, 6, 23, 59)), THIS_WEEK, "Sunday night is still this week");
  assert.equal(weekKey(new Date(2026, 11, 7, 0, 0)), NEXT_WEEK);
  assert.equal(weekEnd(THIS_WEEK).getTime(), new Date(2026, 11, 7).getTime());
});

test("each week has 3 different challenges and one limited item, and next week's are different", () => {
  for (const week of [THIS_WEEK, NEXT_WEEK, "2027-01-04", "2027-06-14"]) {
    const ids = challengesFor(week).map((challenge) => challenge.id);
    assert.equal(new Set(ids).size, 3, `${week}: ${ids}`);
    assert.ok(LIMITED_ITEM_IDS.includes(limitedItemFor(week)));
  }
  assert.notDeepEqual(challengesFor(THIS_WEEK), challengesFor(NEXT_WEEK));
  assert.notEqual(limitedItemFor(THIS_WEEK), limitedItemFor(NEXT_WEEK));
});

test("every challenge in the pool comes up within a few weeks", () => {
  const seen = new Set();
  let monday = new Date(2026, 10, 30);
  for (let week = 0; week < 7; week++) {
    for (const challenge of challengesFor(weekKey(monday))) seen.add(challenge.id);
    monday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7);
  }
  assert.equal(seen.size, CHALLENGE_POOL.length);
});

test("this week's challenges count only this week's activity", () => {
  const applications = [
    applicationOn(30, "computing", { match: 85 }),
    applicationOn(30, "business", { match: 40 }),
    // Wednesday, December 2:
    { ...applicationOn(30, "healthcare", { match: 90 }), at: new Date(2026, 11, 2, 9, 0).toISOString() },
    applicationOn(20, "arts"), // last week's
  ];
  const thisWeek = weeklyProgress(applications, [], NOW);
  assert.equal(thisWeek.weekKey, THIS_WEEK);
  // This week: 3 applications on 2 days in 3 fields, 2 of them 70%+ matches. Checked for whichever three challenges are picked.
  for (const challenge of thisWeek.challenges) {
    const expected = { "apply-15": 3, "four-days": 2, "three-fields": 3, "save-10": 0, "follow-up-2": 0, "next-stage": 0, "good-matches": 2 }[challenge.id];
    assert.equal(challenge.progress, Math.min(expected, challenge.target), challenge.id);
  }
});

// Activity that finishes every challenge in the pool during one week.
function busyWeek(week) {
  const [year, month, day] = week.split("-").map(Number);
  const on = (offset, hour = 12) => new Date(year, month - 1, day + offset, hour).toISOString();
  const fields = ["computing", "business", "healthcare", "arts"];
  const applications = Array.from({ length: 16 }, (_, index) => ({
    at: on(index % 5),
    fresh: false,
    roleIds: [],
    fieldId: fields[index % fields.length],
    match: 90,
    reached: index === 0 ? { interview: on(1) } : {},
    events: index < 2 ? [{ id: `f${index}`, type: "follow-up", at: on(2).slice(0, 16), fromNudge: true }] : [],
  }));
  const savedDates = Array.from({ length: 10 }, (_, index) => on(index % 5));
  return { applications, savedDates };
}

test("finishing challenges earns XP and coins, and all three earn the week's limited item", () => {
  const { applications, savedDates } = busyWeek(THIS_WEEK);
  const progress = computeProgress(applications, savedDates, { now: NOW });
  assert.ok(progress.weekly.allDone);
  assert.deepEqual(progress.weekly.completedWeeks, [THIS_WEEK]);
  assert.equal(progress.weeklyCoins, 3 * 50);
  const wallet = walletState(progress, emptyWallet());
  assert.ok(wallet.ownedIds.has(limitedItemFor(THIS_WEEK)));
});

test("finishing all three for an item you already bought gives 300 coins instead", () => {
  const { applications, savedDates } = busyWeek(THIS_WEEK);
  const progress = computeProgress(applications, savedDates, { now: NOW });
  const wallet = emptyWallet();
  wallet.purchases.push({ id: limitedItemFor(THIS_WEEK), cost: 800, at: NOW.toISOString() });
  const withPurchase = walletState(progress, wallet);
  const without = walletState(progress, emptyWallet());
  assert.equal(withPurchase.coins - (without.coins - 800), 300);
});

test("the limited item is for sale only in its week, and never in the daily shop or chests", () => {
  const item = limitedItemFor(THIS_WEEK);
  assert.equal(isForSale(item, NOW), true);
  assert.equal(isForSale(item, new Date(2026, 11, 8)), false);
  const rich = { applicationCount: 0, freshCount: 0, saveCount: 0, questCompletions: 0, trophyCount: 0, level: 50, perfectQuestDays: 0 };
  assert.equal(buyItem(item, rich, emptyWallet(), NOW), true);
  assert.equal(buyItem(item, rich, emptyWallet(), new Date(2026, 11, 8)), false);
  for (const day of ["2026-12-03", "2027-02-10"]) {
    const { featured, daily } = shopRotation(day);
    for (const id of [...featured, ...daily]) assert.equal(itemById(id).limited, undefined, id);
  }
  const ownsEverythingButLimited = new Set(ITEMS.filter((candidate) => !candidate.limited).map((candidate) => candidate.id));
  assert.equal(pickChestItem(ownsEverythingButLimited, () => 0.5), null);
});
