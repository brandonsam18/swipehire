import assert from "node:assert/strict";
import { test } from "node:test";
import { splitPostings, stampAdded, trimPosting } from "../scripts/build-postings.mjs";

const NOW = Date.parse("2026-12-05T12:00:00Z") / 1000;
const DAY = 86400;

function posting(id, overrides = {}) {
  return {
    id,
    company_name: "Acme",
    title: "Data Intern",
    active: true,
    is_visible: true,
    terms: ["Summer 2027"],
    date_posted: NOW - DAY,
    date_updated: NOW - DAY,
    url: "https://example.com/apply",
    locations: ["Chicago, IL"],
    category: "Software",
    sponsorship: "Other",
    degrees: [],
    company_url: "https://simplify.jobs/c/Acme",
    source: "Simplify",
    ...overrides,
  };
}

test("only the fields the app uses are kept, and empty ones are dropped", () => {
  assert.deepEqual(Object.keys(trimPosting(posting("a"))).sort(), [
    "active", "category", "company_name", "date_posted", "id", "locations", "source", "sponsorship", "terms", "title", "url",
  ]);
});

test("open postings come newest first; hidden, duplicate, and long-closed ones are left out", () => {
  const simplify = [
    posting("old-open", { date_posted: NOW - 9 * DAY }),
    posting("new-open", { date_posted: NOW - DAY }),
    posting("hidden", { is_visible: false }),
    posting("closed-recently", { active: false, date_updated: NOW - 30 * DAY }),
    posting("closed-long-ago", { active: false, date_updated: NOW - 200 * DAY }),
  ];
  const adzuna = [posting("new-open"), posting("adzuna-1", { source: "adzuna", date_posted: NOW - 3 * DAY })];
  const { open, closed } = splitPostings(simplify, adzuna, NOW);
  assert.deepEqual(open.map((item) => item.id), ["new-open", "adzuna-1", "old-open"]);
  assert.deepEqual(closed.map((item) => item.id), ["closed-recently"]);
});

test("postings are stamped when they join the list, and keep that stamp", () => {
  const open = [posting("known"), posting("stamped"), posting("new"), posting("came-back", { date_posted: NOW - 60 * DAY })];
  stampAdded(open, [{ id: "known" }, { id: "stamped", added: 123 }], NOW);
  assert.deepEqual(open.map((item) => item.added), [undefined, 123, NOW, undefined]);
});
