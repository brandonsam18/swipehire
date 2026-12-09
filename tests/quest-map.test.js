import assert from "node:assert/strict";
import { test } from "node:test";
import { playerScores } from "../friends.js";
import { computeProgress } from "../game.js";
import { STATE_NAMES, metroIdOf, stateCodeOf } from "../locations.js";
import { REGIONS, REMOTE, TILES, applicationsByPlace, clearedRegions, glowLevel, placesIn } from "../quest-map.js";

const AT = new Date(2026, 11, 8, 12).toISOString();
const appliedIn = (...places) => places.map((place) => ({ at: AT, places: [place] }));
const MIDWEST = REGIONS.find((region) => region.id === "midwest").states;

test("every state is on the map once and in one region, and Remote has its own place", () => {
  const states = Object.keys(STATE_NAMES).sort();
  assert.deepEqual(TILES.map((tile) => tile.place).filter((place) => place !== REMOTE).sort(), states);
  assert.deepEqual(REGIONS.flatMap((region) => region.states).sort(), states);
  assert.equal(TILES.length, 52);
  assert.equal(Math.max(...TILES.map((tile) => tile.column)), 11);
});

test("a posting's places come from its locations, and a nationwide one doesn't clear the map", () => {
  assert.deepEqual(placesIn(["Chicago, IL", "Skokie, IL", "NYC", "Remote in USA", "London, UK"]), ["IL", "NY", REMOTE]);
  assert.deepEqual(placesIn(Object.values(STATE_NAMES)), []);
  assert.deepEqual(placesIn([]), []);
});

test("every way the sources write New York City counts as New York City", () => {
  for (const place of ["NYC", "New York", "New York, NY", "Manhattan, NY", "Queens, NY", "Bronx, NY", "Staten Island, NY"]) {
    assert.equal(metroIdOf(place), "nyc", place);
    assert.equal(stateCodeOf(place), "NY", place);
  }
  // Elsewhere in the state isn't the city.
  assert.equal(metroIdOf("Rochester, NY"), null);
});

test("Washington, D.C. counts as DC", () => {
  assert.equal(stateCodeOf("Washington, D.C."), "DC");
  assert.equal(metroIdOf("Washington, D.C."), "dc");
});

test("more applications glow brighter, and old ones count if their area says which state", () => {
  const counts = applicationsByPlace([...appliedIn("OH", "OH"), { at: AT, metroIds: ["chicagoland"] }, { at: AT, metroIds: ["nyc"] }, { at: AT }]);
  assert.deepEqual([...counts], [["OH", 2], ["IL", 1]]);
  assert.deepEqual([0, 1, 2, 4, 5, 50].map(glowLevel), [0, 1, 2, 2, 3, 3]);
});

test("clearing every state in a region earns its trophy, which friends never see", () => {
  const almost = appliedIn(...MIDWEST.slice(1));
  assert.equal(clearedRegions(almost).size, 0);
  const applications = appliedIn(...MIDWEST);
  assert.deepEqual([...clearedRegions(applications)], ["midwest"]);
  const progress = computeProgress(applications, []);
  assert.ok(progress.achievements.find((trophy) => trophy.id === "region-midwest").unlocked);
  assert.ok(!playerScores({ progress, applications, title: null }).trophies.includes("region-midwest"));
});
