import assert from "node:assert/strict";
import { test } from "node:test";
import { hourLabel, isReminderTime, localTime, reminderMessage, reminderStatus } from "../reminders.js";
import { sendReminders } from "../scripts/send-reminders.mjs";

// 3:10 pm UTC on Saturday, December 5, 2026 is 9:10 am in Chicago.
const CHICAGO_9AM = new Date(Date.UTC(2026, 11, 5, 15, 10));
const device = { endpoint: "https://push.example/one", p256dh: "key", auth: "secret" };
const settings = (overrides = {}) => ({
  hour: 9,
  timeZone: "America/Chicago",
  subscriptions: [device],
  currentStreak: 4,
  streakLastDay: "2026-12-04",
  lastAppliedDay: "2026-12-04",
  ...overrides,
});

test("local time follows the player's time zone", () => {
  assert.deepEqual(localTime(CHICAGO_9AM, "America/Chicago"), { day: "2026-12-05", hour: 9 });
  assert.deepEqual(localTime(CHICAGO_9AM, "Asia/Tokyo"), { day: "2026-12-06", hour: 0 });
  assert.equal(hourLabel(0), "12 AM");
  assert.equal(hourLabel(9), "9 AM");
  assert.equal(hourLabel(12), "12 PM");
});

test("a reminder is due from the chosen hour for a few hours, once a day", () => {
  assert.ok(isReminderTime(settings(), CHICAGO_9AM));
  assert.equal(isReminderTime(settings({ hour: 10 }), CHICAGO_9AM), false, "too early");
  assert.ok(isReminderTime(settings({ hour: 7 }), CHICAGO_9AM), "the job ran late; still sent");
  assert.equal(isReminderTime(settings({ hour: 5 }), CHICAGO_9AM), false, "too late in the morning");
  assert.equal(isReminderTime(settings({ lastSentDay: "2026-12-05" }), CHICAGO_9AM), false, "already sent today");
});

test("the message mentions a streak that's still alive, and is skipped after applying today", () => {
  assert.deepEqual(reminderMessage(settings(), "2026-12-05"), {
    title: "Your 4-day streak is waiting 🔥",
    body: "Apply to one internship to keep it going.",
  });
  assert.equal(reminderMessage(settings({ lastAppliedDay: "2026-12-05", streakLastDay: "2026-12-05" }), "2026-12-05"), null);
  const broken = reminderMessage(settings({ streakLastDay: "2026-12-02" }), "2026-12-05");
  assert.match(broken.body, /start a streak/);
});

test("the app's status comes from its progress and applications", () => {
  const progress = { currentStreak: 2, streakDays: new Set(["2026-12-03", "2026-12-04"]) };
  const applications = [{ at: new Date(2026, 11, 3, 10).toISOString() }, { at: new Date(2026, 11, 4, 18).toISOString() }];
  assert.deepEqual(reminderStatus(progress, applications), { currentStreak: 2, streakLastDay: "2026-12-04", lastAppliedDay: "2026-12-04" });
  assert.deepEqual(reminderStatus({ currentStreak: 0, streakDays: new Set() }, []), { currentStreak: 0, streakLastDay: null, lastAppliedDay: null });
});

test("the hourly job sends to each device once, marks the day, and forgets removed devices", async () => {
  const gone = { endpoint: "https://push.example/gone", p256dh: "k", auth: "a" };
  const reminders = [
    { id: "due", data: settings({ subscriptions: [device, gone] }) },
    { id: "applied", data: settings({ lastAppliedDay: "2026-12-05" }) },
    { id: "later", data: settings({ hour: 18 }) },
    { id: "off", data: settings({ subscriptions: [] }) },
  ];
  const deliveries = [];
  const updates = [];
  const send = async (target, message) => {
    if (target === gone) throw Object.assign(new Error("Gone"), { statusCode: 410 });
    deliveries.push([target.endpoint, message.title]);
  };
  const sent = await sendReminders({ reminders, send, update: async (id, fields) => updates.push([id, fields]), now: CHICAGO_9AM });
  assert.equal(sent, 1);
  assert.deepEqual(deliveries, [["https://push.example/one", "Your 4-day streak is waiting 🔥"]]);
  assert.deepEqual(updates, [["due", { lastSentDay: "2026-12-05", subscriptions: [device] }]]);

  deliveries.length = 0;
  updates.length = 0;
  await sendReminders({ reminders: reminders.slice(1), send, update: async (id, fields) => updates.push([id, fields]), now: CHICAGO_9AM, test: true });
  assert.equal(deliveries.length, 2, "a test goes to every device that has reminders on, any time");
  assert.deepEqual(updates, [], "and doesn't count as today's reminder");
});
