import assert from "node:assert/strict";
import { test } from "node:test";
import { linkRepeats } from "../repeats.js";
import { handledRoles, oneCardPerRole, roleKeyOf } from "../role-cards.js";

let nextId = 0;
function posting(source, company, title, locations, metroIds = []) {
  const made = { id: `${source}-${nextId++}`, source, company_name: company, title, locations, metroIds: new Set(metroIds), terms: [], degrees: [], active: true };
  made.roleKey = roleKeyOf(made);
  return made;
}

test("the same job from both sources becomes one card, the SimplifyJobs one", () => {
  const simplify = posting("Simplify", "Microsoft", "Research Intern - Foundational Models & Agent", ["Redmond, WA"]);
  const adzuna = posting("adzuna", "Microsoft Corporation", "Research Intern – Foundational Models & Agent", ["Redmond, WA"]);
  assert.equal(linkRepeats([adzuna, simplify]), 1);
  assert.equal(adzuna.roleKey, simplify.roleKey);
  // Adzuna's copy is newer, so it comes first in the list, but SimplifyJobs' is shown.
  assert.deepEqual(oneCardPerRole([adzuna, simplify]), [simplify]);
});

test("the same city written differently counts when both are in the same metro area", () => {
  const simplify = posting("Simplify", "Talos", "Software Engineer Intern - Dealer", ["NYC"], ["nyc"]);
  const adzuna = posting("adzuna", "Talos", "Software Engineer Intern, Dealer", ["Manhattan, NY"], ["nyc"]);
  assert.equal(linkRepeats([simplify, adzuna]), 1);
});

test("near matches stay as separate jobs", () => {
  const simplify = posting("Simplify", "Acme", "Software Engineering Intern", ["Chicago, IL"], ["chicagoland"]);
  const otherTitle = posting("adzuna", "Acme", "Software Engineer Intern", ["Chicago, IL"], ["chicagoland"]);
  const otherCity = posting("adzuna", "Acme", "Software Engineering Intern", ["Austin, TX"], ["austin"]);
  const otherCompany = posting("adzuna", "Acme Labs", "Software Engineering Intern", ["Chicago, IL"], ["chicagoland"]);
  const twoAdzuna = posting("adzuna", "Acme", "Data Intern", ["Chicago, IL"]);
  const twoAdzunaAgain = posting("adzuna", "Acme", "Data Intern", ["Chicago, IL"]);
  assert.equal(linkRepeats([simplify, otherTitle, otherCity, otherCompany, twoAdzuna, twoAdzunaAgain]), 0);
});

test("applying to, saving, or passing on either copy means the job is done", () => {
  const make = () => {
    const simplify = posting("Simplify", "Rambus", "Mixed Signal EMIR Intern", ["Morrisville, NC"]);
    const adzuna = posting("adzuna", "Rambus", "Mixed Signal EMIR Intern", ["Morrisville, NC"]);
    // From before repeats were linked, as saved progress has it.
    const adzunaKeyThen = adzuna.roleKey;
    linkRepeats([simplify, adzuna]);
    return { simplify, adzuna, adzunaKeyThen, byId: new Map([simplify, adzuna].map((each) => [each.id, each])) };
  };
  const empty = { applied: {}, saved: {}, passed: {} };
  let { simplify, adzuna, adzunaKeyThen, byId } = make();
  assert.ok(handledRoles({ ...empty, applied: { [adzuna.id]: { roleKey: adzunaKeyThen } } }, byId).has(simplify.roleKey), "applied");
  ({ simplify, adzuna, adzunaKeyThen, byId } = make());
  assert.ok(handledRoles({ ...empty, passed: { [adzunaKeyThen]: "2026-12-01" } }, byId).has(simplify.roleKey), "passed");
  ({ simplify, adzuna, byId } = make());
  assert.ok(handledRoles({ ...empty, saved: { [adzuna.id]: "2026-12-01" } }, byId).has(simplify.roleKey), "saved");
});

test("linking twice changes nothing", () => {
  const simplify = posting("Simplify", "Entegris", "Filtration Portfolio Automation Intern", ["Billerica, MA"]);
  const adzuna = posting("adzuna", "Entegris", "Filtration Portfolio Automation Intern", ["Billerica, MA"]);
  const ownKey = adzuna.roleKey;
  linkRepeats([simplify, adzuna]);
  linkRepeats([simplify, adzuna]);
  assert.equal(adzuna.ownRoleKey, ownKey);
  assert.equal(adzuna.roleKey, simplify.roleKey);
});
