import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, buildCsv, csvCell, exportFileName, exportRows } from "../export.js";
import { withStage } from "../game.js";

const NOW = new Date(2026, 11, 5, 12, 0);

const postings = {
  google: { id: "google", company_name: "Google", title: "Software Engineering Intern", fieldId: "computing", locations: ["Chicago, IL", "Remote in USA"], terms: ["Summer 2027"], url: "https://careers.google.com/1", active: true },
  stripe: { id: "stripe", company_name: "Stripe", title: "Data Intern", fieldId: "computing", locations: ["New York, NY"], terms: ["N/A"], url: "https://stripe.com/jobs/2", active: false },
};
const lookup = {
  postingFor: (id) => postings[id] ?? null,
  fieldName: (fieldId) => ({ computing: "Computing & Data" })[fieldId] ?? "",
  matchFor: (posting) => (posting.id === "google" ? { score: 86 } : null),
};

function applied() {
  const google = withStage(
    {
      at: new Date(2026, 10, 20, 9, 0).toISOString(),
      notes: "Recruiter: Sam, \"great fit\"",
      events: [
        { id: "e1", type: "assessment", at: "2026-11-25T10:00", label: "" },
        { id: "e2", type: "interview", at: "2026-12-10T14:00", label: "Round 2" },
      ],
    },
    "interview",
    new Date(2026, 11, 2, 9, 0),
  );
  const gone = { at: new Date(2026, 6, 1).toISOString(), company: "Old Co", title: "Summer Intern", fieldId: "computing" };
  return { google, gone };
}

test("each application becomes a row with its stage, dates, notes, and link", () => {
  const rows = exportRows({ applied: applied(), saved: {}, now: NOW }, lookup);
  const google = rows[0];
  assert.equal(google.Status, "Applied");
  assert.equal(google.Company, "Google");
  assert.equal(google.Stage, "Interview");
  assert.equal(google["Applied on"], "2026-11-20");
  assert.equal(google["Last update"], "2026-12-02");
  assert.equal(google.Location, "Chicago, IL; Remote in USA");
  assert.equal(google.Match, "86%");
  assert.equal(google["Next date"], "Interview (Round 2) · 2026-12-10 2:00 PM");
  assert.equal(google["All dates"], "Online assessment · 2026-11-25 10:00 AM; Interview (Round 2) · 2026-12-10 2:00 PM");
  assert.equal(google.Link, "https://careers.google.com/1");
});

test("applications whose posting left the data keep their saved company and role", () => {
  const rows = exportRows({ applied: applied(), saved: {}, now: NOW }, lookup);
  assert.equal(rows[1].Company, "Old Co");
  assert.equal(rows[1].Role, "Summer Intern");
  assert.equal(rows[1].Stage, "Applied");
});

test("saved postings that weren't applied to come after, marked closed if they closed", () => {
  const saved = { google: "2026-11-01T00:00:00Z", stripe: "2026-11-30T12:00:00Z", missing: "2026-11-02T00:00:00Z" };
  const rows = exportRows({ applied: applied(), saved, now: NOW }, lookup);
  assert.deepEqual(rows.map((row) => `${row.Status} ${row.Company}`), ["Applied Google", "Applied Old Co", "Saved (closed) Stripe"]);
  assert.equal(rows[2].Term, "", "N/A terms are left out");
});

test("cells with commas, quotes, and line breaks are quoted, and formulas are stored as text", () => {
  assert.equal(csvCell('Recruiter: Sam, "great fit"'), '"Recruiter: Sam, ""great fit"""');
  assert.equal(csvCell("line one\nline two"), '"line one\nline two"');
  assert.equal(csvCell("=HYPERLINK(\"evil\")"), "\"'=HYPERLINK(\"\"evil\"\")\"");
  assert.equal(csvCell("+1 555"), "'+1 555");
  assert.equal(csvCell("Café Société 🎤"), "Café Société 🎤");
});

test("the file has a header row, keeps emoji for Excel, and has a dated name", () => {
  const csv = buildCsv(exportRows({ applied: applied(), saved: {}, now: NOW }, lookup));
  assert.ok(csv.startsWith("﻿"));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines[0], COLUMNS.join(","));
  assert.ok(lines[1].startsWith("Applied,Google,Software Engineering Intern,Interview,2026-11-20,2026-12-02"));
  assert.equal(exportFileName(NOW), "swipehire-applications-2026-12-05.csv");
});
