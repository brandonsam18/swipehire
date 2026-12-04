import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIcs, calendarEvent, escapeIcsText, googleCalendarUrl, icsFileName } from "../calendar.js";

const NOW = new Date(Date.UTC(2026, 11, 4, 18, 0));
const application = { company: "Google", title: "Software Engineering Intern", notes: "Ask about the team; bring my project." };

function interview(at = "2026-12-10T14:00", label = "") {
  return calendarEvent({
    event: { id: "event-abc", at, label },
    typeName: "Interview",
    typeIcon: "🎤",
    application,
    url: "https://careers.google.com/jobs/123",
  });
}

test("the event is titled with the type and company, lasts an hour, and keeps the local time", () => {
  const details = interview();
  assert.equal(details.title, "🎤 Interview · Google");
  const ics = buildIcs(details, NOW);
  assert.ok(ics.includes("DTSTART:20261210T140000\r\n"));
  assert.ok(ics.includes("DTEND:20261210T150000\r\n"));
  assert.ok(ics.includes("SUMMARY:🎤 Interview · Google"));
  assert.ok(ics.includes("UID:event-abc@swipehire-app.web.app"));
  assert.ok(ics.includes("DTSTAMP:20261204T180000Z"));
});

test("a custom label replaces the type name in the title", () => {
  assert.equal(interview("2026-12-10T14:00", "Round 2 with the hiring manager").title, "🎤 Round 2 with the hiring manager · Google");
});

test("an event late at night ends the next day", () => {
  const ics = buildIcs(interview("2026-12-31T23:30"), NOW);
  assert.ok(ics.includes("DTSTART:20261231T233000"));
  assert.ok(ics.includes("DTEND:20270101T003000"));
});

test("reminders are set for a day and an hour before", () => {
  const ics = buildIcs(interview(), NOW);
  assert.equal(ics.match(/BEGIN:VALARM/g).length, 2);
  assert.ok(ics.includes("TRIGGER:-P1D"));
  assert.ok(ics.includes("TRIGGER:-PT1H"));
});

test("notes, the role, and the link go in the description, safely escaped and folded", () => {
  const ics = buildIcs(interview(), NOW);
  const bytes = (text) => new TextEncoder().encode(text).length;
  for (const line of ics.split("\r\n")) assert.ok(bytes(line) <= 75, `line over 75 bytes: ${line}`);
  const unfolded = ics.replace(/\r\n /g, "");
  assert.ok(unfolded.includes("Ask about the team\\; bring my project."), "semicolons are escaped");
  assert.equal(escapeIcsText("a, b; c\nd\\e"), "a\\, b\\; c\\nd\\\\e");
  assert.ok(unfolded.includes("Software Engineering Intern"));
  assert.ok(unfolded.includes("Posting: https://careers.google.com/jobs/123"));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
});

test("the Google Calendar link carries the title, times, and details", () => {
  const url = new URL(googleCalendarUrl(interview()));
  assert.equal(url.hostname, "calendar.google.com");
  assert.equal(url.searchParams.get("action"), "TEMPLATE");
  assert.equal(url.searchParams.get("text"), "🎤 Interview · Google");
  assert.equal(url.searchParams.get("dates"), "20261210T140000/20261210T150000");
  assert.ok(url.searchParams.get("details").includes("Software Engineering Intern"));
});

test("the file name is readable and safe", () => {
  assert.equal(icsFileName(interview()), "interview-google.ics");
});
