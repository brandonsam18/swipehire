// Friend activity: the moments a player shares with friends (streak milestones
// and level-ups), kept on their score card for a week, and the feed that lists
// everyone's moments. Moments never mention companies or jobs.
import { dayKey, previousDayKey } from "./game.js";

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];
export const MOMENT_DAYS = 7;
export const MAX_MOMENTS = 10;

/**
 * Streak milestones reached on or after `sinceKey`: for each streak, the day it
 * reached 3, 7, 14... days. The id includes the day, so a new streak that
 * reaches 7 again is a new moment.
 * @param streakDays Set of "YYYY-MM-DD" days that count toward streaks
 */
export function streakMoments(streakDays, sinceKey) {
  const moments = [];
  for (const day of streakDays) {
    if (day < sinceKey) continue;
    // How long the streak is on this day: count back through consecutive days.
    let length = 1;
    let cursor = previousDayKey(day);
    while (streakDays.has(cursor) && length < STREAK_MILESTONES.at(-1)) {
      length += 1;
      cursor = previousDayKey(cursor);
    }
    if (STREAK_MILESTONES.includes(length)) moments.push({ id: `streak-${length}-${day}`, type: "streak", value: length, day });
  }
  return moments;
}

/**
 * The moments to share now: the ones already shared, plus new streak
 * milestones and a level-up since the card was last saved, from the last week,
 * newest first. A moment keeps the time it was first shared.
 */
export function nextMoments({ saved = [], previousLevel, level, streakDays, now = new Date() }) {
  const today = dayKey(now);
  const since = new Date(now);
  since.setDate(since.getDate() - (MOMENT_DAYS - 1));
  const sinceKey = dayKey(since);
  const byId = new Map(saved.filter((moment) => moment.day >= sinceKey).map((moment) => [moment.id, moment]));
  const fresh = streakMoments(streakDays, sinceKey);
  if (previousLevel && level > previousLevel) fresh.push({ id: `level-${level}-${today}`, type: "level", value: level, day: today });
  for (const moment of fresh) {
    if (byId.has(moment.id)) continue;
    // Today's moments get the current time; earlier days' get midday, for ordering.
    const at = moment.day === today ? now.toISOString() : new Date(`${moment.day}T12:00:00`).toISOString();
    byId.set(moment.id, { ...moment, at });
  }
  return [...byId.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_MOMENTS);
}

/** "Ben hit a 7-day streak", "You reached level 5", ... */
export function momentText(moment, name) {
  if (moment.type === "streak") return `${name} hit a ${moment.value}-day streak`;
  return `${name} reached level ${moment.value}`;
}

export function momentIcon(moment) {
  return moment.type === "streak" ? "🔥" : "⬆️";
}

/** How a moment is described to the player who had it: "your 7-day streak". */
export function yourMoment(moment) {
  return moment.type === "streak" ? `your ${moment.value}-day streak` : `reaching level ${moment.value}`;
}

/**
 * Everyone's moments from the last week, newest first.
 * @param players list of { id, nickname, isYou, moments }
 */
export function activityFeed(players, now = new Date()) {
  const since = new Date(now);
  since.setDate(since.getDate() - (MOMENT_DAYS - 1));
  const sinceKey = dayKey(since);
  return players
    .flatMap((player) =>
      (player.moments ?? [])
        .filter((moment) => moment.day >= sinceKey)
        .map((moment) => ({ ...moment, playerId: player.id, nickname: player.nickname, isYou: Boolean(player.isYou) })),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
}
