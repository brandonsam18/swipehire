import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEventTime, hasDetails, newEvent, upcomingEvents } from "../application-details.js";

// Thursday, December 3, 2026, 3:00 PM local time.
const NOW = new Date(2026, 11, 3, 15, 0);

function eventAt(at, type = "interview") {
  return { ...newEvent(type), at };
}

test("upcoming dates are listed soonest first, across applications", () => {
  const applied = {
    google: { events: [eventAt("2026-12-10T14:00")] },
    stripe: { events: [eventAt("2026-12-04T09:30", "assessment"), eventAt("2026-12-20T11:00")] },
  };
  const upcoming = upcomingEvents(applied, NOW);
  assert.deepEqual(
    upcoming.map((item) => `${item.postingId} ${item.event.at}`),
    ["stripe 2026-12-04T09:30", "google 2026-12-10T14:00", "stripe 2026-12-20T11:00"],
  );
});

test("past and undated events are left out, and the list is capped", () => {
  const applied = {
    a: { events: [eventAt("2026-12-03T09:00"), eventAt(""), eventAt("2026-12-05T10:00")] },
    b: { events: [1, 2, 3, 4, 5].map((day) => eventAt(`2026-12-1${day}T10:00`)) },
    c: {},
  };
  const upcoming = upcomingEvents(applied, NOW, 4);
  assert.equal(upcoming.length, 4);
  assert.equal(upcoming[0].event.at, "2026-12-05T10:00");
});

test("dates read as Today, Tomorrow, or a short weekday and date", () => {
  assert.equal(formatEventTime(new Date(2026, 11, 3, 17, 0), NOW), "Today, 5:00 PM");
  assert.equal(formatEventTime(new Date(2026, 11, 4, 9, 30), NOW), "Tomorrow, 9:30 AM");
  assert.equal(formatEventTime(new Date(2026, 11, 10, 14, 0), NOW), "Thu, Dec 10, 2:00 PM");
});

test("an application has details worth protecting only if it has notes or a dated event", () => {
  assert.equal(hasDetails({ at: "2026-11-01" }), false);
  assert.equal(hasDetails({ notes: "   " }), false);
  assert.equal(hasDetails({ notes: "Ask about the team" }), true);
  assert.equal(hasDetails({ events: [newEvent()] }), false);
  assert.equal(hasDetails({ events: [eventAt("2026-12-10T14:00")] }), true);
});
