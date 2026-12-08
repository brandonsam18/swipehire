import assert from "node:assert/strict";
import { test } from "node:test";
import { checkContact, contactsAt, knowText, referralMessage, suggestCompanies } from "../contacts.js";
import { mergeProgress } from "../merge-progress.js";

const CONTACTS = {
  a: { name: "Maya Chen", company: "Google", how: "Career fair" },
  b: { name: "Alex Kim", company: "google llc", how: "" },
  c: { name: "Sam Roy", company: "General", how: "" },
};
const namesAt = (company) => contactsAt(CONTACTS, company).map((contact) => contact.name);
const POSTING = { company_name: "Google", title: "Data Intern", url: "https://example.com/job" };

test("a card shows everyone you know at that exact company, however it's written", () => {
  assert.deepEqual(namesAt("Google Inc."), ["Alex Kim", "Maya Chen"]);
  assert.deepEqual(namesAt("General Motors"), [], "part of a name isn't a match");
  // Names with no letters a to z are still told apart.
  assert.equal(contactsAt({ a: { name: "Yui", company: "任天堂" } }, "三菱").length, 0);
  assert.equal(contactsAt({ a: { name: "Yui", company: "任天堂" } }, "任天堂").length, 1);
});

test("the form needs a name and company, and refuses the same person twice", () => {
  const form = { name: "  Priya   Patel ", company: " Meta ", how: "" };
  assert.deepEqual(checkContact(form, CONTACTS).details, { name: "Priya Patel", company: "Meta", how: "" });
  assert.equal(checkContact({ ...form, name: " " }, CONTACTS).input, "name");
  assert.equal(checkContact({ ...form, company: "" }, CONTACTS).input, "company");
  assert.ok(checkContact({ name: "maya chen", company: "Google Inc", how: "" }, CONTACTS).error);
  assert.ok(checkContact({ ...CONTACTS.a, how: "TA" }, CONTACTS, "a").details, "editing someone isn't adding them twice");
});

test("the label stays short however many people you know", () => {
  const people = [{ name: "Maya Chen" }, { name: "Dr. Kim" }, { name: "Sam Roy" }];
  assert.equal(knowText(people.slice(0, 1)), "You know Maya");
  assert.equal(knowText(people.slice(0, 2)), "You know Maya and Dr. Kim");
  assert.equal(knowText(people), "You know Maya and 2 others");
});

test("the message names the person, role, and company, and knows if you applied", () => {
  const message = referralMessage(CONTACTS.a, POSTING, { playerName: "Jo" });
  assert.match(message, /^Hi Maya, /);
  assert.match(message, /I'm applying for the Data Intern position at Google/);
  assert.match(message, /https:\/\/example\.com\/job\n\nThank you!\nJo$/);
  const later = referralMessage({ name: "Dr. Kim" }, { ...POSTING, url: "" }, { applied: true });
  assert.match(later, /^Hi Dr\. Kim, [^]*I recently applied/);
  assert.ok(!later.includes("Here's the posting"));
});

test("company suggestions start with the closest name", () => {
  assert.deepEqual(suggestCompanies(["Meta Platforms", "Metal Works Inc", "Meta", "Meta", "Biometa"], "meta"), ["Meta", "Meta Platforms", "Metal Works Inc", "Biometa"]);
  assert.deepEqual(suggestCompanies(["Meta"], " "), []);
});

test("contacts added on two devices are all kept", () => {
  const merged = mergeProgress({ contacts: {} }, { contacts: { a: CONTACTS.a } }, { contacts: { b: CONTACTS.b } });
  assert.deepEqual(Object.keys(merged.contacts).sort(), ["a", "b"]);
});
