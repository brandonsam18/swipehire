import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPlan, mergePlans, planRows, updatedPlan, withDateChecked } from "../daily-plan.js";
import { PLAN_REWARD, computeProgress } from "../game.js";
import { withFollowUp, withSnooze } from "../nudges.js";
import { withPrepItem } from "../prep.js";
import { coinsEarned } from "../shop.js";

const now = new Date(2026, 11, 7, 9);
const nextDay = new Date(2026, 11, 8, 9);
const recently = new Date(2026, 11, 5).toISOString();

function stateWith({ applied = {}, toApply = [], savedDates = [] } = {}) {
  return { applied, toApply, savedDates, appliedFor: (id) => applied[id], isSoon: (posting) => Boolean(posting.soon) };
}

const saved = (...ids) => ids.map((id) => ({ id, active: true, date_posted: 1 }));
const summary = (plan, state, at = now) => planRows(plan, state, at).map((row) => `${row.kind} ${row.postingId ?? ""}${row.done ? " done" : ""}`.trim());

test("a plan has today's dates, one follow-up, and three saved postings, ones closing soon first", () => {
  const state = stateWith({
    applied: {
      meta: { at: recently, events: [{ id: "e1", type: "interview", at: "2026-12-07T14:00" }] },
      past: { at: recently, events: [{ id: "e2", type: "interview", at: "2026-12-07T08:00" }] },
      later: { at: recently, events: [{ id: "e3", type: "interview", at: "2026-12-10T14:00" }] },
      quiet: { at: new Date(2026, 10, 1).toISOString() },
      quieter: { at: new Date(2026, 9, 1).toISOString() },
    },
    toApply: [...saved("a", "b", "c"), { id: "d", active: true, date_posted: 1, soon: true }],
  });
  assert.deepEqual(summary(updatedPlan(emptyPlan(), state, now), state), ["date meta", "follow-up quieter", "apply d", "apply a", "apply b"]);
});

test("finished items stay on the list, checked off, and the last one finishes the day", () => {
  const applied = { quiet: { at: new Date(2026, 9, 1).toISOString() } };
  let state = stateWith({ applied, toApply: saved("a", "b", "c", "d") });
  let plan = updatedPlan(emptyPlan(), state, now);
  applied.quiet = withFollowUp(applied.quiet, now);
  for (const id of ["a", "b", "c"]) applied[id] = { at: now.toISOString() };
  state = stateWith({ applied, toApply: saved("d") });
  plan = updatedPlan(plan, state, now);
  assert.deepEqual(summary(plan, state), ["follow-up quiet done", "apply a done", "apply b done", "apply c done"]);
  assert.deepEqual(plan.doneDays, ["2026-12-07"]);

  // "Not yet" takes an application back, so the day isn't finished anymore.
  delete applied.c;
  state = stateWith({ applied, toApply: saved("c", "d") });
  assert.deepEqual(updatedPlan(plan, state, now).doneDays, []);
});

test("a new day keeps the finished days and brings a new list", () => {
  const state = stateWith({ toApply: saved("a") });
  const plan = updatedPlan({ day: "2026-12-07", items: [{ kind: "apply", postingId: "z" }], checked: ["e1"], doneDays: ["2026-12-07"] }, state, nextDay);
  assert.deepEqual(plan, { day: "2026-12-08", items: [{ kind: "apply", postingId: "a" }], checked: [], doneDays: ["2026-12-07"] });
});

test("tomorrow's interview is a prep item until everything but the thank-you note is checked", () => {
  const applied = { meta: { at: recently, events: [{ id: "e1", type: "interview", at: "2026-12-08T14:00" }] } };
  const state = stateWith({ applied, toApply: saved("a") });
  const plan = updatedPlan(emptyPlan(), state, now);
  assert.equal(planRows(plan, state, now)[0].prep, true);
  for (const id of ["research", "intro", "practice", "stories", "questions"]) applied.meta = withPrepItem(applied.meta, "interview", id, true);
  assert.deepEqual(summary(plan, state), ["date meta done", "apply a"]);
});

test("today's dates are checked off by hand, including ones added during the day", () => {
  const applied = { meta: { at: recently, events: [] } };
  const state = stateWith({ applied, toApply: saved("a") });
  let plan = updatedPlan(emptyPlan(), state, now);
  applied.meta.events.push({ id: "e1", type: "assessment", at: "2026-12-07T20:00" });
  plan = updatedPlan(plan, state, now);
  assert.deepEqual(summary(plan, state), ["date meta", "apply a"]);
  assert.deepEqual(summary(withDateChecked(plan, "e1", true), state), ["date meta done", "apply a"]);
  assert.deepEqual(summary(withDateChecked(withDateChecked(plan, "e1", true), "e1", false), state), ["date meta", "apply a"]);
});

test("items that no longer apply drop off without counting as done", () => {
  const applied = { quiet: { at: new Date(2026, 9, 1).toISOString() } };
  const plan = updatedPlan(emptyPlan(), stateWith({ applied, toApply: saved("a", "b") }), now);
  applied.quiet = withSnooze(applied.quiet, now);
  const state = stateWith({ applied, toApply: saved("b") });
  assert.deepEqual(summary(plan, state), ["apply b"]);
});

test("players with nothing saved are asked to save three", () => {
  const start = stateWith();
  const plan = updatedPlan(emptyPlan(), start, now);
  assert.deepEqual(summary(plan, start), ["save"]);
  assert.deepEqual(plan.doneDays, []);
  const after = stateWith({ toApply: saved("a", "b", "c"), savedDates: [now, now, now].map((date) => date.toISOString()) });
  assert.deepEqual(updatedPlan(plan, after, now).doneDays, ["2026-12-07"]);
});

test("each finished day earns XP and coins, and guest days move into an account once", () => {
  const before = computeProgress([], [], { now });
  const after = computeProgress([], [], { now, plansDone: 2 });
  assert.equal(after.xp - before.xp, 2 * PLAN_REWARD.xp);
  assert.equal(coinsEarned(after) - coinsEarned(before), 2 * PLAN_REWARD.coins);
  const account = { ...emptyPlan(), day: "2026-12-07", doneDays: ["2026-12-06"] };
  assert.deepEqual(mergePlans(account, { ...emptyPlan(), doneDays: ["2026-12-05", "2026-12-06"] }).doneDays, ["2026-12-06", "2026-12-05"]);
  assert.deepEqual(mergePlans(undefined, null), emptyPlan());
});

test("after accepting an offer, the plan keeps only dates, and an empty one never counts as done", () => {
  const applied = {
    meta: { at: recently, events: [{ id: "e1", type: "interview", at: "2026-12-07T14:00" }] },
    quiet: { at: new Date(2026, 9, 1).toISOString() },
  };
  const state = stateWith({ applied, toApply: saved("a", "b") });
  const morningPlan = updatedPlan(emptyPlan(), state, now);
  const doneState = { ...state, seasonDone: true };
  const acceptedPlan = updatedPlan(morningPlan, doneState, now);
  assert.deepEqual(summary(acceptedPlan, doneState), ["date meta"]);
  assert.deepEqual(summary(updatedPlan(acceptedPlan, state, now), state), summary(morningPlan, state), "taking it back brings the rest back");

  const nothing = { ...stateWith({ toApply: saved("a") }), seasonDone: true };
  const plan = updatedPlan(emptyPlan(), nothing, now);
  assert.deepEqual(planRows(plan, nothing, now), []);
  assert.deepEqual(plan.doneDays, []);
});
