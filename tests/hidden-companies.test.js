import assert from "node:assert/strict";
import { test } from "node:test";
import { hiddenCompanyNames, hiddenKey, hiddenMessage, hideCompany, isHiddenCompany, unhideCompany, withoutHidden } from "../hidden-companies.js";
import { mergeProgress } from "../merge-progress.js";

const posting = (id, company_name) => ({ id, company_name });
// One fixed time, so the same company hidden on two devices is the same entry.
const HIDDEN_AT = new Date("2026-12-10T12:00:00Z");
const hiding = (...companies) => {
  const hidden = {};
  for (const company of companies) hideCompany(hidden, company, HIDDEN_AT);
  return hidden;
};

test("hiding a company hides all its spellings, and no other company", () => {
  const hidden = hiding("NBC Universal");
  assert.ok(isHiddenCompany(hidden, "NBCUniversal"));
  assert.ok(isHiddenCompany(hidden, "NBC Universal, Inc."));
  assert.equal(isHiddenCompany(hidden, "NBC"), false);
  assert.equal(isHiddenCompany(hiding("General"), "General Motors"), false);
});

test("internships the player saved or applied to stay", () => {
  const postings = [posting("a", "Tesla"), posting("b", "Tesla"), posting("c", "Acme")];
  const left = withoutHidden(postings, hiding("Tesla"), ({ id }) => id === "b");
  assert.deepEqual(left.map(({ id }) => id), ["b", "c"]);
  assert.equal(withoutHidden(postings, {}, () => false), postings, "nothing hidden leaves the list alone");
});

test("showing a company again undoes hiding it, whatever its spelling", () => {
  const hidden = hiding("Tesla", "Acme");
  unhideCompany(hidden, "Tesla, Inc.");
  assert.deepEqual(hiddenCompanyNames(hidden), ["Acme"]);
});

test("hidden companies are listed newest first, and hiding one twice keeps the first", () => {
  const hidden = {};
  hideCompany(hidden, "Acme", new Date("2026-12-01"));
  hideCompany(hidden, "Tesla", new Date("2026-12-02"));
  hideCompany(hidden, "ACME", new Date("2026-12-03"));
  assert.deepEqual(hiddenCompanyNames(hidden), ["Tesla", "Acme"]);
});

test("names that are odd as object keys or have no plain letters work", () => {
  assert.equal(isHiddenCompany({}, "Constructor"), false);
  assert.ok(isHiddenCompany(hiding("Constructor"), "Constructor"));
  assert.ok(isHiddenCompany(hiding("任天堂"), "任天堂"));
  assert.equal(isHiddenCompany(hiding("任天堂"), "楽天"), false);
  assert.equal(hiddenKey("  "), null);
  assert.deepEqual(hiding(" "), {}, "a posting with no company can't hide every other one like it");
});

test("the message says how many were hidden, and that saved ones stay", () => {
  assert.equal(hiddenMessage("Tesla", 1234, false), "🚫 Hid 1,234 Tesla internships");
  assert.equal(hiddenMessage("Acme", 1, true), "🚫 Hid 1 Acme internship. The ones you saved or applied to stay");
  assert.equal(hiddenMessage("Acme", 0, true), "🚫 Hid Acme. The ones you saved or applied to stay");
});

test("companies hidden on two devices are all kept, and one shown again stays shown", () => {
  const base = { hidden: hiding("Acme") };
  const phone = { hidden: hiding("Acme", "Tesla") };
  const laptop = { hidden: hiding("Meta") };
  const merged = mergeProgress(base, phone, laptop).hidden;
  assert.deepEqual(Object.keys(merged).sort(), [hiddenKey("Meta"), hiddenKey("Tesla")].sort());
});
