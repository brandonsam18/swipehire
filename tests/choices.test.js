import assert from "node:assert/strict";
import { test } from "node:test";
import { NOT_UNPAID, alertName, findAlert, matchesSearch } from "../alerts.js";
import { choicesOf, shortSummary, spelledOut, valueOf } from "../choices.js";

const ANYTHING = { query: "", field: "all", role: "all", location: "all", degree: "all", term: "all", pay: "all" };
const job = (overrides) => ({
  company_name: "Acme", title: "Intern", fieldId: "computing", roleIds: new Set(["backend"]),
  metroIds: new Set(), stateCodes: new Set(), isRemoteUs: false, terms: [], degrees: [], ...overrides,
});

test("picking several means any of them, and filters narrow each other down", () => {
  const search = { ...ANYTHING, location: valueOf(["metro:chicagoland", "remote"]), role: valueOf(["backend", "full-stack"]) };
  const inChicago = { metroIds: new Set(["chicagoland"]) };
  assert.ok(matchesSearch(job(inChicago), search));
  assert.ok(matchesSearch(job({ isRemoteUs: true, roleIds: new Set(["full-stack"]) }), search));
  assert.equal(matchesSearch(job({ stateCodes: new Set(["IL"]) }), search), false, "somewhere else");
  assert.equal(matchesSearch(job({ ...inChicago, roleIds: new Set(["design"]) }), search), false, "the right place but the wrong role");
  assert.ok(matchesSearch(job({ fieldId: "business" }), { ...ANYTHING, field: "business,computing" }));
});

test("the order choices are picked in doesn't matter, and one choice looks the way it always has", () => {
  assert.equal(valueOf(["remote", "metro:nyc"]), valueOf(["metro:nyc", "remote"]));
  assert.equal(valueOf(["metro:nyc"]), "metro:nyc");
  assert.equal(valueOf([]), "all");
  assert.deepEqual(choicesOf("all"), []);
  const saved = [{ search: { ...ANYTHING, location: "metro:nyc" } }];
  assert.ok(findAlert(saved, { ...ANYTHING, location: valueOf(["metro:nyc"]) }));
});

test("choices are named without running long", () => {
  assert.deepEqual(shortSummary(["Chicagoland"]), { first: "Chicagoland", more: "" });
  assert.deepEqual(shortSummary(["Chicagoland", "Remote", "Ohio"]), { first: "Chicagoland", more: " +2" });
  assert.equal(spelledOut(["Chicagoland", "Remote", "Ohio", "Iowa"]), "Chicagoland, Remote, or 2 more");
  assert.equal(alertName({ ...ANYTHING, location: "metro:chicagoland,remote", pay: NOT_UNPAID }), "Chicagoland or Remote · No unpaid");
});

test("hiding unpaid internships keeps the ones that don't say", () => {
  const search = { ...ANYTHING, pay: NOT_UNPAID };
  assert.equal(matchesSearch(job({ pay: { per: "none" } }), search), false);
  assert.ok(matchesSearch(job({ pay: { per: "hour", low: 20, high: 20 } }), search));
  assert.ok(matchesSearch(job(), search));
});
