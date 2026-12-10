import assert from "node:assert/strict";
import { test } from "node:test";
import { computeProgress } from "../game.js";
import { mergeProgress } from "../merge-progress.js";
import { GOAL_REWARD, goalFor, goalProgress, mergeGoals, validGoal, withGoal } from "../goal.js";
import { coinsEarned } from "../shop.js";

// Wednesday, December 9, 2026; its week starts Monday the 7th.
const NOW = new Date(2026, 11, 9, 15);
const THIS_MONDAY = "2026-12-07";

/** `count` applications on the day `daysAgo` before NOW, at noon. */
function appliedOn(daysAgo, count) {
  return Array.from({ length: count }, () => ({ at: new Date(2026, 11, 9 - daysAgo, 12).toISOString() }));
}

test("with no goal set, there's nothing to hit and no bonus", () => {
  const goal = goalProgress(appliedOn(0, 4), [], NOW);
  assert.equal(goal.target, null);
  assert.equal(goal.count, 4, "this week's applications still count");
  assert.equal(goal.weeksHit, 0);
});

test("this week's applications fill the bar, and reaching the goal hits it", () => {
  const goals = withGoal([], 5, NOW);
  assert.deepEqual(goals, [{ id: THIS_MONDAY, target: 5 }]);
  // Monday (2 days ago) through today count; last Sunday (3 days ago) doesn't.
  const applications = [...appliedOn(2, 2), ...appliedOn(0, 2), ...appliedOn(3, 4)];
  assert.deepEqual(
    (({ target, count, hit }) => ({ target, count, hit }))(goalProgress(applications, goals, NOW)),
    { target: 5, count: 4, hit: false },
  );
  const fifth = [...applications, ...appliedOn(0, 1)];
  assert.equal(goalProgress(fifth, goals, NOW).hit, true);
  assert.equal(goalProgress(fifth, goals, NOW).weeksHit, 1);
});

test("undoing an application takes back the week's bonus", () => {
  const goals = withGoal([], 3, NOW);
  const hit = computeProgress(appliedOn(0, 3), [], { now: NOW, goals });
  const undone = computeProgress(appliedOn(0, 2), [], { now: NOW, goals });
  assert.equal(hit.goal.hit, true);
  assert.equal(undone.goal.hit, false);
  const withoutGoal = computeProgress(appliedOn(0, 3), [], { now: NOW });
  assert.equal(hit.xp - withoutGoal.xp, GOAL_REWARD.xp);
  assert.equal(coinsEarned(hit) - coinsEarned(withoutGoal), GOAL_REWARD.coins);
});

test("changing the goal leaves past weeks judged by the goal they had", () => {
  const threeWeeksAgo = new Date(2026, 10, 18);
  let goals = withGoal([], 3, threeWeeksAgo);
  goals = withGoal(goals, 10, NOW);
  assert.equal(goalFor(goals, "2026-11-16"), 3);
  assert.equal(goalFor(goals, "2026-11-30"), 3, "a goal carries on until it's changed");
  assert.equal(goalFor(goals, THIS_MONDAY), 10);
  // 3 in each of the last three weeks: all hit under the old goal of 3.
  const applications = [...appliedOn(21, 3), ...appliedOn(14, 3), ...appliedOn(7, 3), ...appliedOn(0, 3)];
  const goal = goalProgress(applications, goals, NOW);
  assert.equal(goal.weeksHit, 3);
  assert.equal(goal.hit, false, "this week needs 10 now");
  assert.deepEqual(goal.history.map((week) => [week.week, week.target, week.hit]), [
    ["2026-11-16", 3, true],
    ["2026-11-23", 3, true],
    ["2026-11-30", 3, true],
    [THIS_MONDAY, 10, false],
  ]);
});

test("weeks in a row count up to this week once it's hit, and a missed week breaks them", () => {
  const goals = withGoal([], 3, new Date(2026, 10, 9));
  const streak = [...appliedOn(21, 3), ...appliedOn(14, 3), ...appliedOn(7, 3)];
  assert.equal(goalProgress(streak, goals, NOW).inARow, 3, "this week isn't over, so it doesn't break the run");
  assert.equal(goalProgress([...streak, ...appliedOn(0, 3)], goals, NOW).inARow, 4);
  const missed = [...appliedOn(21, 3), ...appliedOn(7, 3)];
  assert.equal(goalProgress(missed, goals, NOW).inARow, 1);
});

test("turning the goal off stops counting from that week on", () => {
  const goals = withGoal(withGoal([], 3, new Date(2026, 10, 30)), null, NOW);
  const goal = goalProgress([...appliedOn(7, 3), ...appliedOn(0, 3)], goals, NOW);
  assert.equal(goal.target, null);
  assert.equal(goal.weeksHit, 1, "last week's bonus stays");
});

test("goals are whole numbers in range", () => {
  assert.equal(validGoal("12"), 12);
  for (const bad of ["", "2", "2.5", "abc", "101", -5]) assert.equal(validGoal(bad), null, `${bad} is refused`);
});

test("a guest's goals join their account's, with the account's winning the same week", () => {
  const account = [{ id: THIS_MONDAY, target: 10 }];
  const guest = [{ id: "2026-11-30", target: 5 }, { id: THIS_MONDAY, target: 3 }];
  assert.deepEqual(mergeGoals(account, guest), [{ id: "2026-11-30", target: 5 }, { id: THIS_MONDAY, target: 10 }]);
});

test("two devices changing this week's goal end up with one goal for the week", () => {
  const base = { goals: [{ id: "2026-11-30", target: 5 }] };
  const phone = { goals: withGoal(base.goals, 10, NOW) };
  const laptop = { goals: withGoal(base.goals, 15, NOW) };
  const merged = mergeProgress(base, phone, laptop, { remoteTimes: { [`goals/${THIS_MONDAY}`]: 1 }, localTimes: { [`goals/${THIS_MONDAY}`]: 2 } });
  assert.deepEqual(merged.goals.filter((goal) => goal.id === THIS_MONDAY), [{ id: THIS_MONDAY, target: 15 }], "the newer change wins");
  assert.equal(merged.goals.length, 2);
});
