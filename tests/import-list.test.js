import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCsv, exportRows } from "../export.js";
import { describeCounts, matchRows, parseCells, readDay, readRows, readStatus, readTable, withImportedStages } from "../import-list.js";
import { computeStats } from "../stats.js";

const NOW = new Date(2026, 11, 10, 15);
const read = (text, options = {}) => {
  const table = readTable(text);
  return readRows(table, table.columns, { now: NOW, ...options });
};
const dayOf = (entry) => entry.at && new Date(entry.at).toLocaleDateString("en-CA");

test("rows copied from a spreadsheet keep cells with commas, quotes, and line breaks whole", () => {
  assert.deepEqual(parseCells('Acme, Inc.\t"Said ""hi""\nthen left"\r\nBolt\tok\n'), [["Acme, Inc.", 'Said "hi"\nthen left'], ["Bolt", "ok"]]);
  assert.deepEqual(parseCells('﻿Company,Role\n"Acme, Inc.",Intern\n\n'), [["Company", "Role"], ["Acme, Inc.", "Intern"]]);
  assert.deepEqual(parseCells("Acme;Intern"), [["Acme", "Intern"]]);
});

test("dates are read however people write them", () => {
  const day = (text, options) => readDay(text, { now: NOW, ...options });
  for (const text of ["2026-11-03", "11/3/2026", "11/3/26", "11/3", "Nov 3", "November 3rd, 2026", "3 Nov 2026", "3-Nov", "3-Nov-26", "Tue, Nov 3", "2026-11-03T09:00:00Z", "11/3/2026 9:15 AM", "Nov 3, 2026 9:15"]) {
    assert.equal(day(text), "2026-11-03", text);
  }
  assert.equal(day("12/20"), "2025-12-20", "with no year, never in the future");
  assert.equal(day("3/11/2026", { dayFirst: true }), "2026-11-03");
  for (const text of ["", "soon", "2/30/2026", "13/13/2026", "Company 3", "40"]) assert.equal(day(text), null, text);
});

test("a column with 25/11/2026 in it is read day first", () => {
  const entries = read("Company,Role,Date\nAcme,Intern,3/11/2026\nBolt,Intern,25/11/2026");
  assert.deepEqual(entries.map(dayOf), ["2026-11-03", "2026-11-25"]);
});

test("statuses become stages, including what happened before a rejection", () => {
  const stages = (text) => readStatus(text).stages;
  assert.deepEqual(stages("Applied"), []);
  assert.deepEqual(stages(""), []);
  assert.deepEqual(stages("Pending"), []);
  assert.deepEqual(stages("No response yet"), []);
  assert.deepEqual(stages("waiting for interview"), [], "not one yet");
  assert.deepEqual(stages("OA received"), ["assessment"]);
  assert.deepEqual(stages("Phone screen 11/20"), ["interview"]);
  assert.deepEqual(stages("Offer!"), ["offer"]);
  assert.deepEqual(stages("Rejected after interview"), ["interview", "rejected"]);
  assert.deepEqual(stages("Rejected, no interview"), ["rejected"]);
  assert.deepEqual(stages("Declined"), ["rejected"]);
  assert.deepEqual(stages("Declined offer"), ["offer"]);
  assert.deepEqual(stages("No response"), ["ghosted"]);
  for (const text of ["Not applied", "To apply", "Saved", "Wishlist", "haven’t applied"]) assert.ok(readStatus(text).saved, text);
  assert.ok(readStatus("Withdrew").unknown);
});

test("columns are found by name in any order, under a title, or by what's in them", () => {
  const named = readTable("My internships\nStatus,Job Title,Company Name,Job Link,Date Applied\nApplied,Data Intern,Acme,https://acme.com/1,11/3");
  assert.deepEqual(named.columns, { company: 2, url: 3, date: 4, status: 0, title: 1 });
  assert.equal(named.rows.length, 1);
  assert.deepEqual(readTable("Acme\tData Intern\t11/3\tInterview\thttps://acme.com/1").columns, { company: 0, title: 1, date: 2, status: 3, url: 4 });
  assert.equal(readTable("Acme,Internship,Applied\nBolt,Internship,Applied").rows.length, 2, "the first row isn't column names");
  assert.deepEqual(readTable("Place,What,Date\nAcme,Data Intern,11/3").rows.length, 1, "one known name is enough");
  const yesNo = readTable("Company,Applied\nAcme,Yes\nBolt,No");
  assert.deepEqual(yesNo.columns, { company: 0, status: 1 }, "Applied can be yes or no instead of a day");
  assert.equal(readTable("Company,Applied\nAcme,11/3").columns.date, 1);
});

test("rows with something missing say what, and a picked day fills in missing dates", () => {
  const text = "Company,Role,Date,Status,Link\nAcme,,11/3,,\n,Data Intern,11/3,,\nBolt,Intern,soon,,\nCobalt,Intern,11/3/2024,,\nDune,Intern,,To apply,\nEcho,Intern,11/4,Withdrew,not a link";
  const [acme, noCompany, bolt, old, dune, echo] = read(text);
  assert.equal(acme.title, "Internship", "a missing role is fine");
  assert.equal(noCompany.problem, "No company name");
  assert.match(bolt.problem, /soon/);
  assert.match(old.problem, /over a year ago/);
  assert.ok(dune.saved && !dune.problem, "saved ones need no date");
  assert.equal(echo.details.url, "");
  assert.equal(echo.remarks.length, 2);
  const filled = read(text, { fallbackDay: "2026-10-01" });
  assert.equal(dayOf(filled[2]), "2026-10-01");
  assert.equal(dayOf(filled[0]), "2026-11-03", "real dates are kept");
});

test("importing the same list twice, or a list that repeats itself, adds nothing twice", () => {
  const text = "Company,Role,Date,Link\nAcme,Data Intern,11/3,\nAcme Inc.,Data Internship,11/3,\nBolt,Intern,11/3,https://bolt.com/a?utm_source=x\nBolt,Intern,11/3,https://bolt.com/b";
  const first = matchRows(read(text), [], []);
  assert.deepEqual(first.map((entry) => Boolean(entry.repeat)), [false, true, false, false], "two links are two jobs");
  const tracked = first.filter((entry) => !entry.repeat).map((entry, index) => ({ id: `own-${index}`, company: entry.company, title: entry.title, url: entry.details.url, at: entry.at }));
  assert.ok(matchRows(read(text), tracked, []).every((entry) => entry.repeat));
});

test("an application goes on the listed internship when it's the same one, but not next year's", () => {
  const posted = new Date(2026, 9, 1).getTime() / 1000;
  const listed = [{ id: "listed", company_name: "Acme", title: "Data Intern - Summer 2027", url: "https://acme.com/1", active: true, date_posted: posted }];
  const idFor = (text, tracked = []) => matchRows(read(text), tracked, listed)[0];
  assert.equal(idFor("Company,Role,Date\nAcme,Data Internship,11/3").postingId, "listed");
  assert.equal(idFor("Company,Role,Date\nAcme,Data Internship,2/3/2026").postingId, undefined);
  const saved = [{ id: "listed", company: "Acme", title: "Data Intern - Summer 2027", url: "https://acme.com/1", at: undefined }];
  const upgraded = idFor("Company,Role,Date\nAcme,Data Internship,11/3", saved);
  assert.deepEqual([upgraded.postingId, upgraded.repeat], ["listed", undefined], "one only saved becomes applied");
  assert.ok(idFor("Company,Role,Date,Status\nAcme,Data Internship,,Saved", saved).repeat);
});

test("SwipeHire's own spreadsheet comes back in with the same applications", () => {
  const postings = {
    a: { company_name: "Acme, Inc.", title: "Data Intern", locations: ["Chicago, IL"], terms: [], url: "https://acme.com/1" },
    b: { company_name: "Bolt", title: "Design Intern", locations: [], terms: [], url: "" },
  };
  const applied = { a: { at: new Date(2026, 10, 3, 12).toISOString(), stage: "interview", reached: { interview: NOW.toISOString() }, notes: "=ask about\nhousing" } };
  const rows = exportRows({ applied, saved: { b: NOW.toISOString() }, now: NOW }, { postingFor: (id) => postings[id], fieldName: () => "", matchFor: () => null });
  const [acme, bolt] = read(buildCsv(rows));
  assert.deepEqual([acme.company, acme.title, dayOf(acme), acme.stages, acme.notes, acme.details.location], ["Acme, Inc.", "Data Intern", "2026-11-03", ["interview"], "=ask about\nhousing", "Chicago, IL"]);
  assert.ok(bolt.saved);
});

test("imported stages count in stats, but not as replies that came the same day", () => {
  const application = withImportedStages({ at: new Date(2026, 10, 3, 12).toISOString(), fieldId: "computing" }, ["interview", "rejected"]);
  assert.deepEqual([application.stage, Object.keys(application.reached)], ["rejected", ["interview", "rejected"]]);
  const stats = computeStats([application], NOW);
  assert.equal(stats.interviews, 1);
  assert.equal(stats.averageReplyDays, null);
});

test("counts read naturally", () => {
  assert.equal(describeCounts(1, 0), "1 application");
  assert.equal(describeCounts(28, 2), "28 applications and 2 saved internships");
  assert.equal(describeCounts(28, 2, { short: true }), "28 applications + 2 saved");
});
