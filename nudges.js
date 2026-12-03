// Follow-up nudges: reminders to follow up on applications that have gone
// quiet. An application at Applied or Online Assessment gets one after two
// weeks without news, counted from when it was sent, reached a stage, or was
// last followed up. Players can follow up, snooze, or turn reminders off.
import { currentStage } from "./game.js";

export const FOLLOW_UP_AFTER_DAYS = 14;
export const SNOOZE_DAYS = 7;
export const NUDGE_LIMIT = 3;
const DAY_MS = 86400000;
// Stages where a quiet application is worth a nudge; later stages already have news.
const NUDGE_STAGES = new Set(["applied", "assessment"]);

/** "YYYY-MM-DDTHH:MM" in local time, the format application dates are stored in. */
export function localDateTime(date) {
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// The last time anything happened on an application: sent, a new stage, or a past follow-up.
function lastActivity(application, now) {
  const times = [application.at, ...Object.values(application.reached ?? {})];
  for (const event of application.events ?? []) {
    if (event.type === "follow-up" && event.at) times.push(event.at);
  }
  const past = times.map((time) => new Date(time)).filter((date) => !Number.isNaN(date.getTime()) && date <= now);
  return new Date(Math.max(...past.map((date) => date.getTime())));
}

/**
 * Applications that need a follow-up, quietest first.
 * @param appliedPostings map of posting id -> application
 */
export function followUpNudges(appliedPostings, now = new Date(), limit = NUDGE_LIMIT) {
  const nudges = [];
  for (const [postingId, application] of Object.entries(appliedPostings)) {
    if (!NUDGE_STAGES.has(currentStage(application)) || application.nudge?.off) continue;
    if (application.nudge?.snoozedUntil && new Date(application.nudge.snoozedUntil) > now) continue;
    const daysQuiet = Math.floor((now - lastActivity(application, now)) / DAY_MS);
    if (daysQuiet >= FOLLOW_UP_AFTER_DAYS) nudges.push({ postingId, application, daysQuiet });
  }
  return nudges.sort((a, b) => b.daysQuiet - a.daysQuiet).slice(0, limit);
}

/** Records a follow-up sent now, as a dated event that also earns the follow-up reward. */
export function withFollowUp(application, now = new Date()) {
  const event = {
    id: `event-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    type: "follow-up",
    at: localDateTime(now),
    label: "Followed up",
    fromNudge: true,
  };
  // Following up clears any snooze. The field is removed rather than set to
  // `undefined`, which Firestore refuses to save.
  const updated = { ...application, events: [...(application.events ?? []), event] };
  delete updated.nudge;
  return updated;
}

export function withSnooze(application, now = new Date()) {
  return { ...application, nudge: { snoozedUntil: new Date(now.getTime() + SNOOZE_DAYS * DAY_MS).toISOString() } };
}

export function withRemindersOff(application) {
  return { ...application, nudge: { off: true } };
}
