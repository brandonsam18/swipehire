// Weekly challenges and the limited-time item. Weeks run Monday to Sunday in
// the player's time zone. Each week picks 3 challenges from a pool and one
// limited item, the same for everyone; like XP, progress is worked out from
// the player's activity, so it syncs everywhere and can't get out of step.

export const CHALLENGES_PER_WEEK = 3;
export const WEEKLY_REWARD = { xp: 200, coins: 50 };
// Coins for finishing all three challenges in a week whose item the player already owns.
export const OWNED_ITEM_COINS = 300;
export const MATCH_THRESHOLD = 70;
const DAY_MS = 86400000;

// Each challenge counts progress from one week's activity (see weekActivity below).
export const CHALLENGE_POOL = [
  { id: "apply-15", icon: "📮", name: "Apply to 15 internships", target: 15, progress: (week) => week.applications.length },
  { id: "four-days", icon: "📆", name: "Apply on 4 different days", target: 4, progress: (week) => week.applicationDays.size },
  { id: "three-fields", icon: "🧭", name: "Apply in 3 different fields", target: 3, progress: (week) => week.fields.size },
  { id: "save-10", icon: "⭐", name: "Save 10 postings", target: 10, progress: (week) => week.saveCount },
  { id: "follow-up-2", icon: "📨", name: "Follow up on 2 applications", target: 2, progress: (week) => week.followUps },
  { id: "next-stage", icon: "🎤", name: "Reach an online assessment or interview", target: 1, progress: (week) => week.stagesReached },
  {
    id: "good-matches",
    icon: "🎯",
    name: `Apply to 5 postings that are ${MATCH_THRESHOLD}%+ matches`,
    target: 5,
    hint: "Add your resume (📄 Resume) to see match scores.",
    progress: (week) => week.goodMatches,
  },
];

// The limited-time items, in the order they come around (see items.js for each one).
export const LIMITED_ITEM_IDS = ["frostbite", "snowfall", "city-lights", "spring-bloom", "fireflies", "weekly-warrior"];

function pad(number) {
  return String(number).padStart(2, "0");
}

/** The Monday that starts a date's week, as "YYYY-MM-DD" in local time. */
export function weekKey(date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

/** When a week ends: the next Monday at midnight. */
export function weekEnd(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day + 7);
}

// Whole weeks since a fixed Monday, for picking challenges and items in turn.
function weekNumber(key) {
  const [year, month, day] = key.split("-").map(Number);
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(2026, 0, 5)) / (7 * DAY_MS));
}

/** The three challenges for a week, the same for everyone. */
export function challengesFor(key) {
  const number = weekNumber(key);
  // Stepping through the pool by a number with no common factor with its size visits
  // every challenge, so consecutive weeks mix them up without repeats inside a week.
  const start = ((number * 3) % CHALLENGE_POOL.length + CHALLENGE_POOL.length) % CHALLENGE_POOL.length;
  return Array.from({ length: CHALLENGES_PER_WEEK }, (_, index) => CHALLENGE_POOL[(start + index * 2) % CHALLENGE_POOL.length]);
}

/** The limited-time item for a week. */
export function limitedItemFor(key) {
  const count = LIMITED_ITEM_IDS.length;
  return LIMITED_ITEM_IDS[((weekNumber(key) % count) + count) % count];
}

function emptyWeek() {
  return { applications: [], applicationDays: new Set(), fields: new Set(), saveCount: 0, followUps: 0, stagesReached: 0, goodMatches: 0 };
}

function localDay(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Sorts all activity into weeks.
 * @param applications list of { at, fieldId, match, reached, events }
 * @param savedDates ISO dates of every saved posting
 */
export function weekActivity(applications, savedDates) {
  const weeks = new Map();
  const weekFor = (time) => {
    const date = new Date(time);
    if (Number.isNaN(date.getTime())) return null;
    const key = weekKey(date);
    if (!weeks.has(key)) weeks.set(key, emptyWeek());
    return { week: weeks.get(key), date };
  };
  for (const application of applications) {
    const applied = weekFor(application.at);
    if (applied) {
      applied.week.applications.push(application);
      applied.week.applicationDays.add(localDay(applied.date));
      if (application.fieldId) applied.week.fields.add(application.fieldId);
      if ((application.match ?? 0) >= MATCH_THRESHOLD) applied.week.goodMatches += 1;
    }
    for (const stage of ["assessment", "interview"]) {
      const reached = application.reached?.[stage] && weekFor(application.reached[stage]);
      if (reached) reached.week.stagesReached += 1;
    }
    for (const event of application.events ?? []) {
      const followUp = event.fromNudge && weekFor(event.at);
      if (followUp) followUp.week.followUps += 1;
    }
  }
  for (const savedAt of savedDates) {
    const saved = weekFor(savedAt);
    if (saved) saved.week.saveCount += 1;
  }
  return weeks;
}

function challengeStatus(key, week) {
  return challengesFor(key).map((challenge) => {
    const progress = Math.min(challenge.progress(week ?? emptyWeek()), challenge.target);
    return { ...challenge, progress, done: progress >= challenge.target };
  });
}

/**
 * This week's challenges, plus totals across every week: challenges finished
 * (for XP and coins) and the weeks where all three were finished (for items).
 */
export function weeklyProgress(applications, savedDates, now = new Date()) {
  const weeks = weekActivity(applications, savedDates);
  const currentKey = weekKey(now);
  let challengesDone = 0;
  const completedWeeks = [];
  for (const [key, week] of [...weeks].sort(([a], [b]) => a.localeCompare(b))) {
    const status = challengeStatus(key, week);
    challengesDone += status.filter((challenge) => challenge.done).length;
    if (status.every((challenge) => challenge.done)) completedWeeks.push(key);
  }
  const challenges = challengeStatus(currentKey, weeks.get(currentKey));
  return {
    weekKey: currentKey,
    endsAt: weekEnd(currentKey),
    itemId: limitedItemFor(currentKey),
    challenges,
    allDone: challenges.every((challenge) => challenge.done),
    challengesDone,
    completedWeeks,
  };
}

/** "3d 4h" or "5h 20m" until a time. */
export function timeLeft(until, now = new Date()) {
  const minutes = Math.max(1, Math.round((until - now) / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
