// Notes and dates on an application: free-text notes plus dated events such as
// interviews and assessments. Dates are stored as the player's local wall time
// ("2026-12-10T14:00", the format of a date-and-time input), so an interview
// at 2 PM stays at 2 PM on every device.
import { currentStage } from "./game.js";
import { acceptedOffer, hasOfferDetails } from "./offers.js";

export const EVENT_TYPES = [
  { id: "assessment", icon: "📝", name: "Online assessment" },
  { id: "interview", icon: "🎤", name: "Interview" },
  { id: "follow-up", icon: "📨", name: "Follow-up" },
  { id: "other", icon: "📌", name: "Other" },
];

// Comes from an offer's "Answer by" date, so it isn't a kind of date to pick.
const ANSWER_BY = { id: "answer-by", icon: "⏳", name: "Answer offer" };

export const MAX_NOTES_LENGTH = 5000;
export const UPCOMING_LIMIT = 4;

export function eventType(typeId) {
  if (typeId === ANSWER_BY.id) return ANSWER_BY;
  return EVENT_TYPES.find((type) => type.id === typeId) ?? EVENT_TYPES.at(-1);
}

/** A new, undated event of a type. */
export function newEvent(typeId = "interview") {
  return { id: `event-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, type: typeId, at: "", label: "" };
}

/** Whether an application has notes, dates, prep, offer details, or boss wins worth warning about before they're deleted. */
export function hasDetails(application) {
  return (
    Boolean(application?.notes?.trim()) ||
    Boolean(application?.prepNotes?.trim()) ||
    hasOfferDetails(application) ||
    Object.keys(application?.battles ?? {}).length > 0 ||
    (application?.events ?? []).some((event) => event.at) ||
    Object.values(application?.prep ?? {}).some((checked) => checked.length > 0)
  );
}

// The day to answer an offer by. It counts until the day ends, and a calendar gets it that morning.
function answerByEvents(postingId, application) {
  const day = application.offer?.answerBy;
  if (!day || currentStage(application) !== "offer") return [];
  return [{ id: `answer-by-${postingId}`, type: ANSWER_BY.id, at: `${day}T09:00`, until: `${day}T23:59`, label: "" }];
}

/**
 * The next dated events across all applications, soonest first. Events that
 * have already started are left out, and days to answer an offer by are included.
 * @param appliedPostings map of posting id -> application
 */
export function upcomingEvents(appliedPostings, now = new Date(), limit = UPCOMING_LIMIT) {
  const upcoming = [];
  // Once an offer is accepted, there's no offer left to answer.
  const deciding = !acceptedOffer(appliedPostings);
  for (const [postingId, application] of Object.entries(appliedPostings)) {
    for (const event of [...(application.events ?? []), ...(deciding ? answerByEvents(postingId, application) : [])]) {
      const time = new Date(event.until ?? event.at);
      if (!event.at || Number.isNaN(time.getTime()) || time < now) continue;
      upcoming.push({ postingId, application, event, time });
    }
  }
  return upcoming.sort((a, b) => a.time - b.time).slice(0, limit);
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** A short, friendly date: "Today, 2:00 PM", "Tomorrow, 9:30 AM", or "Thu, Dec 10, 2:00 PM". dayOnly leaves out the time. */
export function formatEventTime(time, now = new Date(), { dayOnly = false } = {}) {
  const clock = dayOnly ? "" : `, ${time.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  const daysAway = Math.round((startOfDay(time) - startOfDay(now)) / 86400000);
  if (daysAway === 0) return `Today${clock}`;
  if (daysAway === 1) return `Tomorrow${clock}`;
  const day = time.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return `${day}${clock}`;
}
