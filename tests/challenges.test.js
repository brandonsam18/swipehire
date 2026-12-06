import assert from "node:assert/strict";
import { test } from "node:test";
import {
  challengeCoins,
  challengeOutcome,
  challengeProgress,
  challengeRecord,
  challengeWins,
  resultMessage,
} from "../challenges.js";
import { computeProgress } from "../game.js";
import { emptyWallet, walletState } from "../shop.js";

// A race to 3 accepted Tuesday, December 1, 2026 at noon; its week started Monday, November 30.
const accepted = new Date(2026, 11, 1, 12, 0);
const race = { from: "ava", to: "ben", fromName: "Ava", toName: "Ben", goal: 3, status: "active", weekKey: "2026-11-30", acceptedAt: accepted.toISOString() };
const at = (day, hour) => ({ at: new Date(2026, 11, day, hour).toISOString() });

test("only applications after accepting, in the challenge's week, count", () => {
  const applications = [at(1, 9), at(1, 13), at(2, 10), at(7, 10)];
  assert.deepEqual(challengeProgress(applications, race), { count: 2, reachedAt: null });
  const reached = challengeProgress([...applications, at(3, 8), at(3, 9)], race);
  assert.equal(reached.count, 4);
  assert.equal(reached.reachedAt, new Date(2026, 11, 3, 8).toISOString(), "the time of the third counted application");
});

test("the first to reach the goal wins, even if the other catches up later", () => {
  const avaFirst = { ...race, fromCount: 3, fromReachedAt: at(2, 10).at, toCount: 3, toReachedAt: at(3, 10).at };
  assert.deepEqual(challengeOutcome(avaFirst, "from"), { over: true, outcome: "won" });
  assert.deepEqual(challengeOutcome(avaFirst, "to"), { over: true, outcome: "lost" });
  const onlyBen = { ...race, fromCount: 1, toCount: 3, toReachedAt: at(2, 10).at };
  assert.deepEqual(challengeOutcome(onlyBen, "to", new Date(2026, 11, 2, 11)), { over: true, outcome: "won" });
});

test("if nobody reaches the goal, it's still on until Sunday night, then more applications wins", () => {
  const close = { ...race, fromCount: 2, toCount: 1 };
  assert.deepEqual(challengeOutcome(close, "from", new Date(2026, 11, 6, 23, 59)), { over: false });
  assert.deepEqual(challengeOutcome(close, "from", new Date(2026, 11, 7, 0, 1)), { over: true, outcome: "won" });
  assert.deepEqual(challengeOutcome(close, "to", new Date(2026, 11, 7, 0, 1)), { over: true, outcome: "lost" });
  assert.deepEqual(challengeOutcome({ ...race, fromCount: 1, toCount: 1 }, "to", new Date(2026, 11, 8)), { over: true, outcome: "tie" });
  assert.deepEqual(challengeOutcome(race, "to", new Date(2026, 11, 8)), { over: true, outcome: "tie" }, "nobody applied");
});

test("a finished challenge pays 150 to the winner and 25 to the loser, and unlocks a trophy", () => {
  const finished = { ...race, fromCount: 3, fromReachedAt: at(2, 10).at, toCount: 1 };
  const avaRecord = challengeRecord(finished, "from", "won", "Ben");
  const benRecord = challengeRecord(finished, "to", "lost", "Ava");
  assert.equal(avaRecord.id, benRecord.id, "both sides describe the same challenge");
  assert.equal(challengeCoins([avaRecord]), 150);
  assert.equal(challengeCoins([benRecord]), 25);
  assert.equal(resultMessage(avaRecord), "🏆 You beat Ben to 3! +150 coins");
  assert.equal(resultMessage(benRecord), "Ava won the race to 3 (3 to 1). +25 coins for playing");

  const applications = [];
  const before = computeProgress(applications, []);
  const after = computeProgress(applications, [], { challengeWins: challengeWins([avaRecord]) });
  assert.ok(after.achievements.find((trophy) => trophy.id === "challenge-champion").unlocked);
  assert.equal(after.trophyCount, before.trophyCount + 1);
  const wallet = { ...emptyWallet(), challenges: [avaRecord] };
  assert.equal(walletState(after, wallet).coins - walletState(after, emptyWallet()).coins, 150);
});
