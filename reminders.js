// Morning reminders: what the notification says, and when the hourly job
// (scripts/send-reminders.mjs) should send one. Shared by the app and the job.
import { dayKey, previousDayKey } from "./game.js";

export const DEFAULT_REMINDER_HOUR = 9;
// The job runs once an hour and can start late, so a reminder may go out up to
// this many hours after the chosen hour, but never twice in one day.
export const SEND_WINDOW_HOURS = 3;
export const MAX_REMINDER_DEVICES = 5;
// The public half of the key the job signs messages with (the private half is a GitHub secret).
export const PUSH_PUBLIC_KEY = "BOCsTHXTsPSja2nd8-3lxiwYFkFIb0m2wacKpZgDcqAmnsieZiVAY2NrMdPkJ8PyEDqzoqOBHifZnbMqUPPmDKQ";
export const TEST_MESSAGE = { title: "SwipeHire test 🔔", body: "Morning reminders are working on this device." };

/** "9 AM", "12 PM", ... for the hour picker. */
export function hourLabel(hour) {
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 === 0 ? 12 : hour % 12} ${suffix}`;
}

/** The player's local day ("YYYY-MM-DD") and hour in a time zone, for a moment in time. */
export function localTime(now, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

/** Whether it's time for this player's reminder: their hour has come, and none was sent today. */
export function isReminderTime(reminder, now) {
  const { day, hour } = localTime(now, reminder.timeZone);
  return hour >= reminder.hour && hour < reminder.hour + SEND_WINDOW_HOURS && reminder.lastSentDay !== day;
}

/**
 * The notification for a player today, or null if they've already applied today.
 * @param reminder { currentStreak, streakLastDay, lastAppliedDay } as the app last saved them
 * @param today the player's local "YYYY-MM-DD"
 */
export function reminderMessage(reminder, today) {
  if (reminder.lastAppliedDay === today) return null;
  const streakAlive = reminder.currentStreak > 0 && reminder.streakLastDay === previousDayKey(today);
  if (streakAlive) {
    return {
      title: `Your ${reminder.currentStreak}-day streak is waiting 🔥`,
      body: "Apply to one internship to keep it going.",
    };
  }
  return { title: "Good morning from SwipeHire ☀️", body: "Apply to one internship today to start a streak 🔥" };
}

/** What the reminder needs to know about the player's streak, from the app's progress. */
export function reminderStatus(progress, applications) {
  const lastOf = (keys) => keys.reduce((latest, key) => (key > latest ? key : latest), "") || null;
  const appliedDays = applications.map((application) => dayKey(new Date(application.at)));
  return {
    currentStreak: progress.currentStreak,
    streakLastDay: lastOf([...progress.streakDays]),
    lastAppliedDay: lastOf(appliedDays),
  };
}
