import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { bossHealth, beatenBosses } from "../bosses.js";
import { buildDemo } from "../demo-data.js";
import { computeProgress } from "../game.js";
import { buildRecap } from "../recap.js";
import { chestsEarned, walletState } from "../shop.js";
import { computeStats } from "../stats.js";

// A quiet afternoon, just after midnight on a Monday, and late on a Sunday.
const MOMENTS = [new Date(2026, 11, 9, 15, 0), new Date(2026, 11, 7, 0, 1), new Date(2026, 11, 13, 23, 50), new Date(2027, 2, 15, 9, 0)];

for (const now of MOMENTS) {
  test(`the sample player has something to show everywhere (${now.toDateString()})`, () => {
    const { storage, postings, friends } = buildDemo(now);
    const applied = Object.values(storage.appliedPostings);
    const progress = computeProgress(applied, Object.values(storage.savedPostings), { now, plansDone: storage.dailyPlan.doneDays.length });
    assert.equal(applied.length, 42);
    assert.equal(progress.currentStreak, 12);
    assert.equal(progress.level, storage.gameProgress.level, "no level-up pops up on opening");
    const wallet = walletState(progress, storage.wallet);
    assert.ok(wallet.coins > 500 && wallet.chestsAvailable === 2 && chestsEarned(progress) > 2);

    const boss = applied.find((application) => application.stage === "interview");
    assert.equal(bossHealth(boss, "interview"), 55);
    assert.equal(beatenBosses(storage.appliedPostings).length, 3);
    assert.equal(buildRecap(computeStats(applied, now), progress, 3, now).cards.length, 6, "the recap has every card");
    assert.ok(friends.challenges[0].acceptedAt <= now.toISOString());

    const ids = new Set(postings.map((posting) => posting.id));
    for (const id of [...Object.keys(storage.appliedPostings), ...Object.keys(storage.savedPostings)]) assert.ok(ids.has(id), `${id} needs a posting`);
    for (const { at, reached = {} } of applied) {
      for (const time of [at, ...Object.values(reached)]) assert.ok(time <= now.toISOString(), "nothing has happened in the future");
    }
    assert.equal(new Set(postings.map((posting) => posting.company_name)).size, postings.length, "every company is different");
  });
}

test("the demo's friends can do everything the real ones can", async () => {
  const exportsOf = async (file) => {
    const code = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
    return [...code.matchAll(/^export (?:async function|function|const) (\w+)/gm)].map((match) => match[1]).sort();
  };
  assert.deepEqual(await exportsOf("demo-friends.js"), await exportsOf("friends-api.js"));
});
