// Today's plan: a short list of what to do today, picked from what SwipeHire
// already knows (dates, quiet applications, and saved postings). The list is
// picked once a day so finished items stay on it, checked off. Whether an item
// is done is worked out from the player's activity; only dates need checking
// off by hand, since the app can't tell that an interview happened.
//
// Saved as { day, items, checked, doneDays }: items are { kind, postingId, eventId },
// `checked` holds the event ids checked by hand, and `doneDays` the finished days.
import { savedListOrder } from "./apply-soon.js";
import { dayKey } from "./game.js";
import { followUpNudges } from "./nudges.js";
import { isPrepReady } from "./prep.js";

export const PLAN_SAVE_TARGET = 3;
const MAX_DATES = 3;
const MAX_FOLLOW_UPS = 1;
const MAX_APPLICATIONS = 3;
const PREP_EVENT_TYPES = new Set(["interview", "assessment"]);

export function emptyPlan() {
  return { day: "", items: [], checked: [], doneDays: [] };
}

// "today", "tomorrow", or null for any other day.
function dayOf(event, now) {
  const time = new Date(event.at);
  if (!event.at || Number.isNaN(time.getTime())) return null;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (dayKey(time) === dayKey(now)) return "today";
  return dayKey(time) === dayKey(tomorrow) ? "tomorrow" : null;
}

// Dates later today, and interviews and assessments tomorrow that still need prep, soonest first.
function dateItems({ applied }, now) {
  const dates = [];
  for (const [postingId, application] of Object.entries(applied)) {
    for (const event of application.events ?? []) {
      // A record of a follow-up already sent, not something to do.
      if (event.fromNudge) continue;
      const day = dayOf(event, now);
      const needsPrep = day === "tomorrow" && PREP_EVENT_TYPES.has(event.type) && !isPrepReady(application, event.type);
      if (needsPrep || (day === "today" && new Date(event.at) >= now)) dates.push({ postingId, event });
    }
  }
  return dates
    .sort((a, b) => new Date(a.event.at) - new Date(b.event.at))
    .slice(0, MAX_DATES)
    .map(({ postingId, event }) => ({ kind: "date", postingId, eventId: event.id }));
}

function pickItems(state, now) {
  const dates = dateItems(state, now);
  // With an offer accepted, the hunt is over: only dates already set are left.
  if (state.seasonDone) return dates;
  const datedIds = new Set(dates.map((item) => item.postingId));
  const followUps = followUpNudges(state.applied, now, Infinity)
    .filter(({ postingId }) => !datedIds.has(postingId))
    .slice(0, MAX_FOLLOW_UPS)
    .map(({ postingId }) => ({ kind: "follow-up", postingId }));
  // Ones that may close soon come first, then other saved ones.
  const { soon, rest } = savedListOrder(state.toApply, state.isSoon);
  const applications = [...soon, ...rest].slice(0, MAX_APPLICATIONS).map((posting) => ({ kind: "apply", postingId: posting.id }));
  return [...dates, ...followUps, ...(applications.length > 0 ? applications : [{ kind: "save" }])];
}

function dateRow(item, plan, { applied }, now) {
  const application = applied[item.postingId];
  const event = application?.events?.find((candidate) => candidate.id === item.eventId);
  if (!event) return null;
  const checked = plan.checked.includes(event.id);
  const day = dayOf(event, now);
  const prep = day === "tomorrow" && PREP_EVENT_TYPES.has(event.type);
  // Moved to another day, so it isn't part of today anymore.
  if (!checked && day !== "today" && !prep) return null;
  // Beating the boss today means today's interview or assessment is over.
  const win = application.battles?.[event.type];
  const beatenToday = day === "today" && Boolean(win) && dayKey(new Date(win.at)) === dayKey(now);
  const done = checked || beatenToday || (prep && isPrepReady(application, event.type));
  // Whether finishing this is also the final blow.
  const boss = day === "today" && application.stage === event.type && !win;
  return { ...item, application, event, prep, checked, boss, done };
}

function followUpRow(item, { applied }, now) {
  const application = applied[item.postingId];
  if (!application) return null;
  const done = (application.events ?? []).some((event) => event.fromNudge && dayKey(new Date(event.at)) === dayKey(now));
  // Snoozed, or the company replied.
  const stillNeeded = followUpNudges({ [item.postingId]: application }, now).length > 0;
  return done || stillNeeded ? { ...item, application, done } : null;
}

function applyRow(item, { appliedFor, toApply }) {
  const application = appliedFor(item.postingId);
  if (application) return { ...item, application, done: true };
  // Closed, or no longer saved.
  return toApply.some((posting) => posting.id === item.postingId) ? { ...item, done: false } : null;
}

/** The plan's items as they stand now, leaving out any that no longer apply (after accepting an offer, everything but dates). */
export function planRows(plan, state, now = new Date()) {
  return plan.items
    .filter((item) => !state.seasonDone || item.kind === "date")
    .map((item) => {
      if (item.kind === "date") return dateRow(item, plan, state, now);
      if (item.kind === "follow-up") return followUpRow(item, state, now);
      if (item.kind === "apply") return applyRow(item, state);
      const saves = Math.min(PLAN_SAVE_TARGET, state.savedDates.filter((at) => dayKey(new Date(at)) === dayKey(now)).length);
      return { ...item, saves, done: saves === PLAN_SAVE_TARGET };
    })
    .filter(Boolean);
}

/**
 * The plan brought up to date: a new list on a new day (or if nothing on it
 * still applies), any date added since, and whether today is finished.
 * Undoing an item, like an application, makes today unfinished again.
 * @param state {
 *   applied: map of posting id -> application,
 *   appliedFor(postingId): the application for that posting's role, if any,
 *   toApply: open saved postings not applied to yet, newest first,
 *   isSoon(posting): whether it may close soon,
 *   savedDates: ISO dates of every saved posting,
 *   seasonDone: whether an offer was accepted, which ends the asking to apply }
 */
export function updatedPlan(plan, state, now = new Date()) {
  const day = dayKey(now);
  const startOver = () => ({ ...plan, day, items: pickItems(state, now), checked: [] });
  // Today's list is kept while an offer is accepted (only its dates show), so taking it back brings the rest back.
  const keepToday = plan.day === day && (state.seasonDone || planRows(plan, state, now).length > 0);
  let current = keepToday ? plan : startOver();
  // A finished day stays finished; a date added after that shows in Upcoming.
  if (!current.doneDays.includes(day)) {
    const known = new Set(current.items.map((item) => item.eventId));
    const added = dateItems(state, now).filter((item) => !known.has(item.eventId));
    if (added.length > 0) current = { ...current, items: [...added, ...current.items] };
  }
  // An empty plan (after accepting an offer, with no dates) isn't a finished one.
  const rows = planRows(current, state, now);
  const finished = rows.length > 0 && rows.every((row) => row.done);
  const otherDays = current.doneDays.filter((doneDay) => doneDay !== day);
  return { ...current, doneDays: finished ? [...otherDays, day] : otherDays };
}

/** A date checked or unchecked by hand. */
export function withDateChecked(plan, eventId, checked) {
  const others = plan.checked.filter((id) => id !== eventId);
  return { ...plan, checked: checked ? [...others, eventId] : others };
}

/** An account's plan plus the days a guest finished, when guest progress moves in. */
export function mergePlans(account, guest) {
  const doneDays = [...new Set([...(account?.doneDays ?? []), ...(guest?.doneDays ?? [])])];
  return { ...emptyPlan(), ...(account ?? guest), doneDays };
}
