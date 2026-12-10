import assert from "node:assert/strict";
import { test } from "node:test";
import { passedAgo, passedRoles, postingFinder } from "../passed.js";
import { handledRoles } from "../role-cards.js";

const posting = (id, roleKey, extra = {}) => ({ id, roleKey, active: true, company_name: id, ...extra });

test("passes are listed newest first, one per role", () => {
  const chicago = posting("acme-chicago", "role-acme");
  const austin = posting("acme-austin", "role-acme");
  const other = posting("bolt", "role-bolt");
  const find = postingFinder([chicago, austin, other]);
  const roles = passedRoles({ "role-bolt": "2026-12-01T10:00:00Z", "role-acme": "2026-12-05T10:00:00Z" }, find);
  assert.deepEqual(roles.map((role) => role.posting.roleKey), ["role-acme", "role-bolt"]);
});

test("an older pass saved by posting id, or by a repeat's own key, still finds its role", () => {
  const simplify = posting("simplify-1", "role-shared");
  const adzuna = posting("adzuna-1", "role-shared", { ownRoleKey: "role-adzuna-own" });
  const find = postingFinder([adzuna, simplify]);
  assert.equal(find("role-adzuna-own"), adzuna);
  assert.equal(find("role-shared"), simplify, "the SimplifyJobs copy is shown for a job both list");
  const roles = passedRoles({ "role-adzuna-own": "2026-12-01T10:00:00Z", "simplify-1": "2026-12-03T10:00:00Z" }, find);
  assert.equal(roles.length, 1, "both passes are the same job");
  assert.deepEqual(roles[0].keys.sort(), ["role-adzuna-own", "simplify-1"]);
  assert.equal(roles[0].passedAt, "2026-12-03T10:00:00Z");
});

test("an open posting is shown before a closed one, and passes with no posting left are skipped", () => {
  const closed = posting("old", "role-x", { active: false });
  const open = posting("new", "role-x");
  const find = postingFinder([closed, open]);
  const roles = passedRoles({ "role-x": "2026-12-01T10:00:00Z", "role-gone": "2026-12-02T10:00:00Z" }, find);
  assert.equal(roles.length, 1);
  assert.equal(roles[0].posting, open);
  assert.equal(passedRoles({ "role-x": "2026-12-01T10:00:00Z" }, postingFinder([closed]))[0].posting.active, false);
});

test("bringing a role back removes every pass for it, so it's no longer handled", () => {
  const adzuna = posting("adzuna-1", "role-shared", { ownRoleKey: "role-adzuna-own" });
  const simplify = posting("simplify-1", "role-shared");
  const postingsById = new Map([adzuna, simplify].map((entry) => [entry.id, entry]));
  const passed = { "role-adzuna-own": "2026-12-01T10:00:00Z", "role-shared": "2026-12-02T10:00:00Z" };
  assert.ok(handledRoles({ applied: {}, saved: {}, passed }, postingsById).has("role-shared"));
  const [role] = passedRoles(passed, postingFinder([adzuna, simplify]));
  for (const key of role.keys) delete passed[key];
  assert.equal(handledRoles({ applied: {}, saved: {}, passed }, postingsById).has("role-shared"), false);
});

test("how long ago a pass was reads naturally", () => {
  const now = new Date(2026, 11, 10, 9);
  assert.equal(passedAgo(new Date(2026, 11, 10, 1).toISOString(), now), "today");
  assert.equal(passedAgo(new Date(2026, 11, 9, 23).toISOString(), now), "yesterday");
  assert.equal(passedAgo(new Date(2026, 11, 3, 12).toISOString(), now), "7 days ago");
});
