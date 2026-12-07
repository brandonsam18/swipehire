import assert from "node:assert/strict";
import { test } from "node:test";
import { groupByRole, handledRoles, oneCardPerRole, roleKeyOf, roleLocations } from "../role-cards.js";

function posting(id, city, overrides = {}) {
  const made = { id, company_name: "CVS Health", title: "Pharmacy Intern", locations: [city], terms: [], degrees: [], active: true, ...overrides };
  return { ...made, roleKey: roleKeyOf(made) };
}

const chicago = posting("chicago", "Chicago, IL");
const austin = posting("austin", "Austin, TX", { title: "Pharmacy  Intern " });
const summer = posting("summer", "Chicago, IL", { terms: ["Summer 2027"] });
const phd = posting("phd", "Chicago, IL", { degrees: ["PhD"] });
const byId = new Map([chicago, austin, summer, phd].map((item) => [item.id, item]));

test("the same role in different cities is one card; other terms and degrees aren't", () => {
  assert.deepEqual(oneCardPerRole([chicago, austin, summer, phd]).map((item) => item.id), ["chicago", "summer", "phd"]);
  assert.deepEqual(oneCardPerRole([chicago, austin], (item) => item.id === "austin").map((item) => item.id), ["austin"]);
  assert.equal(roleKeyOf({ ...chicago, terms: ["N/A"] }), chicago.roleKey);
});

test("a card lists every city, its own first", () => {
  const openings = groupByRole([chicago, austin]).get(austin.roleKey);
  assert.deepEqual(roleLocations(austin, openings), ["Austin, TX", "Chicago, IL"]);
});

test("passing or applying covers the whole role, even after that posting is gone", () => {
  const handled = (activity, postings = byId) => handledRoles({ applied: {}, saved: {}, passed: {}, ...activity }, postings).has(austin.roleKey);
  assert.equal(handled({}), false);
  assert.ok(handled({ passed: { [chicago.roleKey]: "2026-12-06" } }, new Map()));
  assert.ok(handled({ passed: { chicago: "2026-12-01" } }), "passes from before roles were combined still count");
  assert.ok(handled({ applied: { gone: { roleKey: chicago.roleKey } } }, new Map()));
  assert.ok(handled({ applied: { chicago: {} } }));
  assert.ok(handled({ saved: { chicago: "2026-12-06" } }));
  assert.equal(handled({ saved: { chicago: "2026-12-06" } }, new Map([["chicago", { ...chicago, active: false }]])), false, "a saved one that closed brings back the rest");
  assert.equal(handled({ applied: { summer: {} } }), false, "a different term is a different role");
});
