import assert from "node:assert/strict";
import { test } from "node:test";
import { afterLooking, alertName, findAlert, isEmptySearch, matchesSearch, mergeAlerts, newForAlert, newestAdded } from "../alerts.js";

const ANYTHING = { query: "", field: "all", role: "all", location: "all", degree: "all", term: "all" };
const CHICAGO_DATA = { ...ANYTHING, field: "computing", role: "data-science", location: "metro:chicagoland" };

function posting(id, overrides = {}) {
  return {
    id, company_name: "Acme", title: "Data Science Intern", fieldId: "computing", roleIds: new Set(["data-science"]),
    metroIds: new Set(["chicagoland"]), stateCodes: new Set(["IL"]), isRemoteUs: false, terms: ["Summer 2027"], degrees: [], ...overrides,
  };
}

test("a search matches on words, field, role, location, degree, and term", () => {
  assert.ok(matchesSearch(posting("a"), CHICAGO_DATA));
  assert.ok(matchesSearch(posting("a"), { ...ANYTHING, query: " acme ", location: "state:IL", degree: "PhD", term: "Summer 2027" }));
  for (const change of [{ query: "nurse" }, { field: "law" }, { role: "backend" }, { location: "remote" }, { location: "metro:nyc" }, { term: "Fall 2026" }]) {
    assert.equal(matchesSearch(posting("a"), { ...ANYTHING, ...change }), false, JSON.stringify(change));
  }
  assert.equal(matchesSearch(posting("a", { degrees: ["PhD"] }), { ...ANYTHING, degree: "Bachelor's" }), false);
});

test("the pay filter finds jobs that say how much they pay, and alerts saved before it still work", () => {
  const paid = posting("a", { pay: { per: "hour", low: 20, high: 20 } });
  const search = { ...ANYTHING, pay: "shown" };
  assert.ok(matchesSearch(paid, search));
  assert.equal(matchesSearch(posting("b"), search), false);
  assert.equal(matchesSearch(posting("c", { pay: { per: "none" } }), search), false, "unpaid isn't an amount");
  assert.equal(isEmptySearch(search), false);
  assert.equal(alertName(search), "Shows pay");
  // ANYTHING has no pay choice, like a search saved before the filter existed.
  assert.ok(findAlert([{ search: ANYTHING }], { ...ANYTHING, pay: "all" }));
  assert.equal(findAlert([{ search: ANYTHING }], search), undefined);
});

test("new means added since the last look, and looking resets it until more arrive", () => {
  const before = [posting("old"), posting("seen", { added: 100 })];
  const alert = { search: CHICAGO_DATA, seenUpTo: newestAdded(before) };
  assert.deepEqual(newForAlert(alert, before), []);
  const later = [...before, posting("new", { added: 200 }), posting("elsewhere", { added: 200, metroIds: new Set() })];
  assert.deepEqual(newForAlert(alert, later).map((item) => item.id), ["new"]);
  const looked = afterLooking(alert, later);
  assert.deepEqual(newForAlert(looked, later), []);
  assert.deepEqual(newForAlert(looked, [...later, posting("newer", { added: 300 })]).map((item) => item.id), ["newer"]);
  assert.equal(afterLooking(looked, before).seenUpTo, 200, "an older copy of the list doesn't bring back old news");
});

test("alerts name themselves, and an empty search can't be one", () => {
  assert.equal(alertName(CHICAGO_DATA), "Data Science & Analytics · Chicagoland");
  assert.equal(alertName({ ...ANYTHING, query: "google", location: "remote" }), "“google” · Remote");
  assert.ok(isEmptySearch(ANYTHING));
  assert.equal(isEmptySearch({ ...ANYTHING, location: "remote" }), false);
});

test("guest alerts join an account's without repeats, up to 5", () => {
  const alert = (query, seenUpTo = 1) => ({ search: { ...ANYTHING, query }, seenUpTo });
  const merged = mergeAlerts([alert("a", 9), alert("b")], [alert("A"), alert("c"), alert("d"), alert("e"), alert("f")]);
  assert.deepEqual(merged.map((item) => item.search.query), ["a", "b", "c", "d", "e"]);
  assert.equal(findAlert(merged, { ...ANYTHING, query: "A " }).seenUpTo, 9);
});
