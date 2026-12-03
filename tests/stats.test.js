import assert from "node:assert/strict";
import { test } from "node:test";
import { withStage } from "../game.js";
import { computeStats } from "../stats.js";

// Thursday, December 3, 2026.
const NOW = new Date(2026, 11, 3, 15, 0);

function applied(month, day, fieldId = "computing") {
  return { at: new Date(2026, month, day, 12, 0).toISOString(), fresh: false, roleIds: [], fieldId };
}

function atStage(application, stage, daysLater) {
  const when = new Date(new Date(application.at).getTime() + daysLater * 86400000);
  return withStage(application, stage, when);
}

test("with no applications, every number is zero and nothing divides by zero", () => {
  const stats = computeStats([], NOW);
  assert.equal(stats.total, 0);
  assert.equal(stats.responseRate, 0);
  assert.equal(stats.busiestDay, null);
  assert.equal(stats.averageReplyDays, null);
  assert.equal(stats.weeks.length, 12);
  assert.ok(stats.weeks.every((week) => week.count === 0));
});

test("response rate counts any reply, including rejections; interview rate counts interviews and offers", () => {
  const a = applied(10, 2);
  const stats = computeStats(
    [
      atStage(a, "assessment", 5),
      atStage(atStage(a, "interview", 7), "offer", 14),
      atStage(a, "rejected", 3),
      a,
    ],
    NOW,
  );
  assert.equal(stats.total, 4);
  assert.equal(stats.heardBack, 3);
  assert.equal(stats.responseRate, 75);
  assert.equal(stats.interviews, 1);
  assert.equal(stats.interviewRate, 25);
  assert.equal(stats.offers, 1);
  assert.equal(stats.rejections, 1);
});

test("the pipeline counts applications that got at least that far", () => {
  const a = applied(10, 2);
  const stats = computeStats([a, atStage(a, "assessment", 2), atStage(a, "interview", 4), atStage(atStage(a, "interview", 4), "offer", 9)], NOW);
  assert.deepEqual(
    stats.pipeline.map((stage) => `${stage.id} ${stage.count} ${stage.percent}%`),
    ["applied 4 100%", "assessment 3 75%", "interview 2 50%", "offer 1 25%"],
  );
});

test("applications per week cover the last 12 weeks, oldest first, ending this week", () => {
  const stats = computeStats([applied(11, 1), applied(11, 2), applied(10, 24), applied(5, 1)], NOW);
  assert.equal(stats.weeks.at(-1).weekKey, "2026-11-30");
  assert.equal(stats.weeks.at(-1).count, 2);
  assert.equal(stats.weeks.at(-2).count, 1);
  assert.equal(stats.weeks.reduce((sum, week) => sum + week.count, 0), 3, "June is older than 12 weeks");
});

test("fields show how many applied and what share heard back, most-applied first", () => {
  const stats = computeStats(
    [
      atStage(applied(10, 2, "business"), "interview", 3),
      applied(10, 3, "business"),
      applied(10, 4, "computing"),
      applied(10, 5, "business"),
    ],
    NOW,
  );
  assert.deepEqual(stats.fields.map((field) => `${field.fieldId} ${field.applied} ${field.percent}%`), ["business 3 33%", "computing 1 0%"]);
});

test("quick facts: busiest weekday, average days to a reply, and follow-ups sent", () => {
  // November 30 and December 1, 2026 are a Monday and a Tuesday.
  const monday = applied(10, 30);
  const stats = computeStats(
    [
      atStage(monday, "assessment", 4),
      atStage(applied(10, 30), "rejected", 10),
      { ...applied(11, 1), events: [{ id: "e", type: "follow-up", at: "2026-12-02T10:00", fromNudge: true }] },
    ],
    NOW,
  );
  assert.equal(stats.busiestDay, "Monday");
  assert.equal(stats.averageReplyDays, 7);
  assert.equal(stats.followUps, 1);
});
