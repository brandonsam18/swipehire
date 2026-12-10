// The weekly goal: how many applications the player wants to send each week
// (Monday to Sunday, like weekly challenges). It's saved as a list of the weeks
// the player set or changed it, as { id: that week's Monday, target }, so changing
// the goal never rewrites past weeks. The id lets sync match the same week on two devices.
// Like XP, whether a week was hit is worked out from the applications, so undoing
// an application moves the bar back and takes back that week's bonus.
import { weekKey } from "./weekly.js";

export const GOAL_CHOICES = [5, 10, 15, 20];
// Low enough for a busy week, high enough that the bonus means something.
export const MIN_GOAL = 3;
export const MAX_GOAL = 100;
export const GOAL_REWARD = { xp: 150, coins: 30 };
// Weeks shown in Stats, ending with this one.
export const HISTORY_WEEKS = 6;

const byWeek = (goals) => [...goals].sort((a, b) => a.id.localeCompare(b.id));

/** A whole number of applications between MIN_GOAL and MAX_GOAL, or null if it isn't one. */
export function validGoal(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= MIN_GOAL && number <= MAX_GOAL ? number : null;
}

/** The goals with this week's set to `target` (null turns the goal off from this week on). */
export function withGoal(goals, target, now = new Date()) {
  const week = weekKey(now);
  return byWeek([...goals.filter((goal) => goal.id !== week), { id: week, target }]);
}

/** The goal for a week: the latest one set in or before it, or null if there's none. */
export function goalFor(goals, week) {
  return byWeek(goals).filter((goal) => goal.id <= week).at(-1)?.target ?? null;
}

function previousWeek(week) {
  const [year, month, day] = week.split("-").map(Number);
  return weekKey(new Date(year, month - 1, day - 7));
}

/**
 * Every week from the first goal to this one that had a goal, newest first:
 * { week, target, count, hit }.
 */
function goalWeeks(applications, goals, now) {
  const sorted = byWeek(goals);
  if (sorted.length === 0) return [];
  const counts = new Map();
  for (const application of applications) {
    const week = weekKey(new Date(application.at));
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }
  const weeks = [];
  for (let week = weekKey(now); week >= sorted[0].id; week = previousWeek(week)) {
    const target = goalFor(sorted, week);
    if (target === null) continue;
    const count = counts.get(week) ?? 0;
    weeks.push({ week, target, count, hit: count >= target });
  }
  return weeks;
}

/**
 * This week's goal and the weeks before it.
 * `target` is null when no goal is set. `weeksHit` counts every week that earned the bonus.
 * `inARow` counts weeks hit in a row, ending this week if it's hit, or else last week.
 */
export function goalProgress(applications, goals = [], now = new Date()) {
  const weeks = goalWeeks(applications, goals, now);
  const thisWeek = weekKey(now);
  const current = weeks[0]?.week === thisWeek ? weeks[0] : null;
  const count = applications.filter((application) => weekKey(new Date(application.at)) === thisWeek).length;

  let inARow = 0;
  let expected = current?.hit ? thisWeek : previousWeek(thisWeek);
  for (const week of weeks) {
    if (week.week > expected) continue;
    if (week.week !== expected || !week.hit) break;
    inARow += 1;
    expected = previousWeek(expected);
  }

  return {
    week: thisWeek,
    target: current?.target ?? null,
    count,
    hit: Boolean(current?.hit),
    weeksHit: weeks.filter((week) => week.hit).length,
    inARow,
    history: weeks.slice(0, HISTORY_WEEKS).reverse(),
  };
}

/** A guest's goals combined with their account's; the account's wins for the same week. */
export function mergeGoals(account = [], guest = []) {
  const weeks = new Map(guest.map((goal) => [goal.id, goal]));
  for (const goal of account) weeks.set(goal.id, goal);
  return byWeek([...weeks.values()]);
}
