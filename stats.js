// Numbers for the Stats tab, worked out from the player's applications.
// "Heard back" means an application reached any stage after Applied: an online
// assessment, an interview, an offer, or a rejection.
import { weekKey } from "./weekly.js";

export const WEEKS_SHOWN = 12;
const DAY_MS = 86400000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const FORWARD_STAGES = ["assessment", "interview", "offer"];
const RESPONSE_STAGES = [...FORWARD_STAGES, "rejected"];

function reachedAny(application, stages) {
  return stages.some((stage) => application.reached?.[stage]);
}

/** Whether the company replied at all, even to say no. */
export function wasAnswered(application) {
  return reachedAny(application, RESPONSE_STAGES);
}

/** Whether the application got an online assessment, an interview, or an offer. */
export function movedForward(application) {
  return reachedAny(application, FORWARD_STAGES);
}

export function percent(part, whole) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

// The Mondays of the last `count` weeks, oldest first, ending with this week.
function recentWeeks(now, count) {
  const weeks = [];
  const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  for (let back = count - 1; back >= 0; back--) {
    weeks.push(new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - back * 7));
  }
  return weeks;
}

/** Days from applying to the first reply, or null if there's no reply yet or (for imported ones) nobody knows when it came. */
function daysToReply(application) {
  if (application.stageDatesUnknown) return null;
  const replies = RESPONSE_STAGES.map((stage) => application.reached?.[stage])
    .filter(Boolean)
    .map((time) => new Date(time).getTime());
  if (replies.length === 0) return null;
  return Math.max(0, (Math.min(...replies) - new Date(application.at).getTime()) / DAY_MS);
}

/** The day with the most applications, as { date, count }; the latest one if days tie. */
function findBiggestDay(applications) {
  const days = new Map();
  for (const { at } of applications) {
    const date = new Date(at);
    date.setHours(0, 0, 0, 0);
    days.set(date.getTime(), (days.get(date.getTime()) ?? 0) + 1);
  }
  let biggest = null;
  for (const [time, count] of [...days].sort(([a], [b]) => b - a)) {
    if (!biggest || count > biggest.count) biggest = { date: new Date(time), count };
  }
  return biggest;
}

/**
 * Everything the Stats tab shows.
 * @param applications list of { at, fieldId, reached, events }
 */
export function computeStats(applications, now = new Date()) {
  const total = applications.length;
  const heardBack = applications.filter(wasAnswered);
  const interviews = applications.filter((application) => reachedAny(application, ["interview", "offer"])).length;
  const offers = applications.filter((application) => application.reached?.offer).length;

  const perWeek = new Map();
  for (const application of applications) {
    const key = weekKey(new Date(application.at));
    perWeek.set(key, (perWeek.get(key) ?? 0) + 1);
  }
  const weeks = recentWeeks(now, WEEKS_SHOWN).map((monday) => ({
    weekKey: weekKey(monday),
    monday,
    count: perWeek.get(weekKey(monday)) ?? 0,
  }));

  // Each stage counts applications that got at least that far.
  const pipeline = [
    { id: "applied", name: "Applied", count: total },
    { id: "assessment", name: "Online assessment or later", count: applications.filter(movedForward).length },
    { id: "interview", name: "Interview or later", count: interviews },
    { id: "offer", name: "Offer", count: offers },
  ].map((stage) => ({ ...stage, percent: percent(stage.count, total) }));

  const fieldTotals = new Map();
  for (const application of applications) {
    const fieldId = application.fieldId ?? "other";
    const entry = fieldTotals.get(fieldId) ?? { fieldId, applied: 0, heardBack: 0 };
    entry.applied += 1;
    if (wasAnswered(application)) entry.heardBack += 1;
    fieldTotals.set(fieldId, entry);
  }
  const fields = [...fieldTotals.values()]
    .map((entry) => ({ ...entry, percent: percent(entry.heardBack, entry.applied) }))
    .sort((a, b) => b.applied - a.applied || b.percent - a.percent);

  const dayCounts = new Array(7).fill(0);
  for (const application of applications) dayCounts[new Date(application.at).getDay()] += 1;
  const busiestDay = total ? WEEKDAYS[dayCounts.indexOf(Math.max(...dayCounts))] : null;

  const replyDays = applications.map(daysToReply).filter((days) => days !== null);
  const averageReplyDays = replyDays.length ? Math.round((replyDays.reduce((sum, days) => sum + days, 0) / replyDays.length) * 10) / 10 : null;

  return {
    total,
    heardBack: heardBack.length,
    responseRate: percent(heardBack.length, total),
    interviews,
    interviewRate: percent(interviews, total),
    offers,
    rejections: applications.filter((application) => application.reached?.rejected).length,
    weeks,
    pipeline,
    fields,
    busiestDay,
    biggestDay: findBiggestDay(applications),
    firstDay: total ? new Date(Math.min(...applications.map(({ at }) => new Date(at).getTime()))) : null,
    averageReplyDays,
    followUps: applications.flatMap((application) => application.events ?? []).filter((event) => event.fromNudge).length,
  };
}
