import assert from "node:assert/strict";
import { test } from "node:test";
import { computeProgress } from "../game.js";
import { inSeason, mergeSeasons, pastCount, seasonApplications, seasonStart, withNewSeason, withoutLatestSeason } from "../seasons.js";

const LAST_YEAR = { at: "2026-10-01T12:00:00.000Z", stage: "offer", reached: { offer: "2026-11-20T12:00:00.000Z" }, accepted: "2026-12-01T12:00:00.000Z" };
const THIS_YEAR = { at: "2027-09-01T12:00:00.000Z" };
const NEW_SEASON = new Date("2027-08-01T12:00:00.000Z");

test("before any new season, every application is in the current one", () => {
  assert.equal(seasonStart([]), null);
  assert.equal(inSeason(LAST_YEAR, []), true);
  const applied = { a: LAST_YEAR };
  assert.equal(seasonApplications(applied, []), applied);
});

test("a new season leaves older applications in the past, without copying the rest", () => {
  const seasons = withNewSeason([], NEW_SEASON);
  const applied = { old: LAST_YEAR, now: THIS_YEAR };
  assert.deepEqual(Object.keys(seasonApplications(applied, seasons)), ["now"]);
  assert.equal(seasonApplications(applied, seasons).now, THIS_YEAR, "edits reach the saved application");
  assert.equal(pastCount(applied, seasons), 1);
});

test("level, XP, and trophies count every season", () => {
  const before = computeProgress([LAST_YEAR], []);
  const progressAfter = computeProgress(Object.values({ old: LAST_YEAR }), []);
  assert.equal(progressAfter.xp, before.xp);
  assert.ok(progressAfter.achievements.find((trophy) => trophy.id === "hired").unlocked);
});

test("undoing goes back to the season before, and devices' seasons combine", () => {
  const seasons = withNewSeason(withNewSeason([], new Date("2026-01-01")), NEW_SEASON);
  assert.equal(seasonStart(withoutLatestSeason(seasons)), "2026-01-01T00:00:00.000Z");
  assert.deepEqual(withoutLatestSeason(withNewSeason([], NEW_SEASON)), []);
  assert.deepEqual(mergeSeasons(["2027-01-01"], ["2026-01-01", "2027-01-01"]), ["2026-01-01", "2027-01-01"]);
});
