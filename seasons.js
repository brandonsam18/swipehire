// Seasons: once an offer is accepted, the player can start next year's hunt with
// a clean slate. Saved as the list of times new seasons began. Applications from
// before the latest one belong to past seasons: they leave Browse, Today's plan,
// follow-ups, Upcoming, and offers, but still count for level, XP, trophies, and Stats.

/** When the current season began, or null if it's still the first. */
export function seasonStart(seasons) {
  return seasons.length > 0 ? [...seasons].sort().at(-1) : null;
}

/** Whether an application belongs to the current season. */
export function inSeason(application, seasons) {
  const start = seasonStart(seasons);
  // Anything from the very moment it started was part of the season before.
  return !start || application.at > start;
}

/** The current season's applications, by posting id. The applications are the same objects, so changes to them stick. */
export function seasonApplications(applied, seasons) {
  if (!seasonStart(seasons)) return applied;
  return Object.fromEntries(Object.entries(applied).filter(([, application]) => inSeason(application, seasons)));
}

/** How many applications are in past seasons. */
export function pastCount(applied, seasons) {
  return Object.values(applied).filter((application) => !inSeason(application, seasons)).length;
}

export function withNewSeason(seasons, now = new Date()) {
  return [...seasons, now.toISOString()];
}

/** Goes back to the season before, as if the latest one never started. */
export function withoutLatestSeason(seasons) {
  const latest = seasonStart(seasons);
  return seasons.filter((start) => start !== latest);
}

/** A guest's seasons combined with their account's. */
export function mergeSeasons(account = [], guest = []) {
  return [...new Set([...account, ...guest])].sort();
}
