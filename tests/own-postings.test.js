import assert from "node:assert/strict";
import { test } from "node:test";
import { appliedAt, checkOwnPosting, cleanLocation, cleanUrl, guessFieldId, ownPosting, similarPostings } from "../own-postings.js";

const FORM = { company: " Acme ", title: "Data Science Intern", url: "", location: "", foundOn: "Handshake", fieldId: "" };

test("company and role are required, and everything else is optional", () => {
  assert.equal(checkOwnPosting({ ...FORM, company: "  " }).input, "company");
  assert.equal(checkOwnPosting({ ...FORM, title: "" }).input, "title");
  assert.deepEqual(checkOwnPosting(FORM).details, {
    company: "Acme", title: "Data Science Intern", url: "", location: "", foundOn: "Handshake", fieldId: "computing",
  });
});

test("links get https, and anything that isn't a web link is refused", () => {
  assert.equal(cleanUrl("illinois.joinhandshake.com/jobs/1"), "https://illinois.joinhandshake.com/jobs/1");
  assert.equal(cleanUrl(""), "");
  for (const bad of ["javascript:alert(1)", "data:text/html,hi", "not a link", "acme"]) assert.equal(cleanUrl(bad), null, bad);
});

test("locations are tidied into the form the filters use", () => {
  assert.equal(cleanLocation("chicago, il"), "Chicago, IL");
  assert.equal(cleanLocation("McLean,VA"), "McLean, VA");
  assert.equal(cleanLocation("remote"), "Remote in USA");
  assert.equal(cleanLocation("London"), "London");
});

test("the field is guessed from the role unless one is picked", () => {
  assert.equal(guessFieldId("Software Engineering Intern"), "computing");
  assert.equal(guessFieldId("Mechanical Engineering Intern"), "engineering");
  assert.equal(guessFieldId("Marketing Intern"), "marketing");
  assert.equal(guessFieldId("Intern"), "other");
  assert.equal(checkOwnPosting({ ...FORM, fieldId: "law" }).details.fieldId, "law");
});

test("an application can be backdated, but not put in the future", () => {
  const now = new Date(2026, 11, 6, 9, 30);
  assert.equal(appliedAt("2026-12-06", now), now.toISOString());
  assert.equal(appliedAt("2026-12-01", now), new Date(2026, 11, 1, 12).toISOString());
  for (const bad of ["", "2026-12-07", "2024-01-01", "2026-13-40"]) assert.equal(appliedAt(bad, now), null, bad);
});

test("postings already listed are spotted by link, or by company and role", () => {
  const listed = (id, company_name, title, url = "https://example.com/other") => ({ id, roleKey: id, company_name, title, url, active: true, date_posted: 1 });
  const postings = [
    listed("swe", "Acme, Inc.", "Software Engineer Intern - Summer 2027", "https://jobs.acme.com/1/?utm_source=x"),
    listed("sales", "Acme", "Sales Intern"),
    listed("else", "Other Co", "Software Engineer Intern"),
  ];
  const ids = (details) => similarPostings(postings, { url: "", ...details }).map((posting) => posting.id);
  assert.deepEqual(ids({ company: "acme", title: "Software Engineer Internship" }), ["swe"]);
  assert.deepEqual(ids({ company: "Acme", title: "Legal Intern" }), []);
  assert.deepEqual(ids({ company: "Acme Labs", title: "Intern", url: "https://jobs.acme.com/1" }), ["swe"]);
});

test("an added internship becomes a posting like any other", () => {
  const { details } = checkOwnPosting({ ...FORM, location: "chicago, il" });
  const posting = ownPosting("own-1", { ...details, addedAt: "2026-12-06T12:00:00.000Z" });
  assert.equal(posting.company_name, "Acme");
  assert.deepEqual(posting.locations, ["Chicago, IL"]);
  assert.ok(posting.active);
});
