import assert from "node:assert/strict";
import { test } from "node:test";
import { hasDetails } from "../application-details.js";
import { computeProgress } from "../game.js";
import { PREP_REWARD, completedPrepCount, practiceTip, prepItems, prepKind, prepProgress, withPrepItem } from "../prep.js";
import { coinsEarned } from "../shop.js";

const application = { at: new Date(2026, 11, 1).toISOString(), stage: "interview", roleIds: ["data-science"], fieldId: "computing" };

test("only the OA and Interview stages get a checklist, each its own", () => {
  assert.equal(prepKind("assessment"), "assessment");
  assert.equal(prepKind("interview"), "interview");
  assert.equal(prepKind("applied"), null);
  assert.equal(prepKind("offer"), null);
  const interview = prepItems("interview", application).map((item) => item.id);
  assert.deepEqual(interview, ["research", "intro", "practice", "stories", "questions", "thank-you"]);
  assert.notDeepEqual(prepItems("assessment", application).map((item) => item.id), interview);
});

test("practice tips fit the role, then the field, then anything", () => {
  assert.match(prepItems("interview", application).find((item) => item.id === "practice").tip, /SQL/);
  assert.match(practiceTip({ roleIds: ["backend"] }), /coding problems/);
  assert.match(practiceTip({ roleIds: [], fieldId: "business" }), /case/);
  assert.match(practiceTip({}), /walk me through your resume/);
});

test("checking items counts toward the checklist, and unchecking takes it back", () => {
  let prepped = application;
  for (const item of prepItems("interview", application)) prepped = withPrepItem(prepped, "interview", item.id, true);
  assert.deepEqual(prepProgress(prepped, "interview"), { done: 6, total: 6, complete: true });
  assert.equal(completedPrepCount([prepped, application]), 1);
  const unchecked = withPrepItem(prepped, "interview", "thank-you", false);
  assert.deepEqual(prepProgress(unchecked, "interview"), { done: 5, total: 6, complete: false });
  assert.equal(completedPrepCount([unchecked]), 0);
  assert.ok(hasDetails(withPrepItem(application, "interview", "intro", true)), "prep counts as details worth warning about");
});

test("a finished checklist earns 75 XP and 15 coins", () => {
  let prepped = application;
  for (const item of prepItems("interview", application)) prepped = withPrepItem(prepped, "interview", item.id, true);
  const before = computeProgress([application], []);
  const after = computeProgress([prepped], []);
  assert.equal(after.xp - before.xp, PREP_REWARD.xp);
  assert.equal(coinsEarned(after) - coinsEarned(before) - (after.level - before.level) * 100, PREP_REWARD.coins);
});
