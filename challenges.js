// Friend challenges: a race between two friends to a number of applications
// this week. The first to reach the goal wins; if neither does by Sunday night,
// whoever applied more wins. Each player's app writes only its own count to the
// shared challenge, so the result is worked out the same way on both sides.
// Firebase calls live in friends-api.js; the Friends tab draws them.
import { weekEnd, weekKey } from "./weekly.js";

export const CHALLENGE_GOALS = [5, 10, 15];
export const CHALLENGE_REWARDS = { won: 150, lost: 25, tie: 75 };
// A finished challenge the other player never came back to see can be cleared after this long.
export const STALE_CHALLENGE_DAYS = 14;

/** Which side of a challenge a player is on: "from" (sent it) or "to" (received it). */
export function sideOf(challenge, uid) {
  return challenge.from === uid ? "from" : "to";
}

export function otherSide(side) {
  return side === "from" ? "to" : "from";
}

/**
 * A player's progress in an active challenge: applications since it was
 * accepted, within its week, and when they reached the goal (the time of the
 * goal-th application), or null.
 * @param applications list of { at } (ISO dates)
 */
export function challengeProgress(applications, { goal, weekKey: challengeWeek, acceptedAt }) {
  const start = new Date(acceptedAt).getTime();
  const times = applications
    .map((application) => new Date(application.at))
    .filter((date) => date.getTime() >= start && weekKey(date) === challengeWeek)
    .sort((a, b) => a - b);
  return { count: times.length, reachedAt: times.length >= goal ? times[goal - 1].toISOString() : null };
}

/**
 * How an active challenge stands, from one player's point of view:
 * { over: false } while it's on, or { over: true, outcome: "won" | "lost" | "tie" }.
 */
export function challengeOutcome(challenge, side, now = new Date()) {
  const mine = { count: challenge[`${side}Count`] ?? 0, reachedAt: challenge[`${side}ReachedAt`] ?? null };
  const other = otherSide(side);
  const theirs = { count: challenge[`${other}Count`] ?? 0, reachedAt: challenge[`${other}ReachedAt`] ?? null };
  if (mine.reachedAt || theirs.reachedAt) {
    if (mine.reachedAt && theirs.reachedAt && mine.reachedAt === theirs.reachedAt) return { over: true, outcome: "tie" };
    const iWon = Boolean(mine.reachedAt) && (!theirs.reachedAt || mine.reachedAt < theirs.reachedAt);
    return { over: true, outcome: iWon ? "won" : "lost" };
  }
  if (now < weekEnd(challenge.weekKey)) return { over: false };
  if (mine.count === theirs.count) return { over: true, outcome: "tie" };
  return { over: true, outcome: mine.count > theirs.count ? "won" : "lost" };
}

/** The wallet entry that records a finished challenge (and pays its coins). */
export function challengeRecord(challenge, side, outcome, opponentName) {
  const other = otherSide(side);
  return {
    id: `${challenge.from}_${challenge.to}_${challenge.weekKey}`,
    opponent: opponentName,
    goal: challenge.goal,
    week: challenge.weekKey,
    outcome,
    myCount: challenge[`${side}Count`] ?? 0,
    theirCount: challenge[`${other}Count`] ?? 0,
  };
}

/** Coins from finished challenges. */
export function challengeCoins(records = []) {
  return records.reduce((total, record) => total + (CHALLENGE_REWARDS[record.outcome] ?? 0), 0);
}

export function challengeWins(records = []) {
  return records.filter((record) => record.outcome === "won").length;
}

/** One line about a finished challenge, for the Friends tab and the pop-up. */
export function resultMessage(record) {
  const coins = CHALLENGE_REWARDS[record.outcome];
  if (record.outcome === "won") return `🏆 You beat ${record.opponent} to ${record.goal}! +${coins} coins`;
  if (record.outcome === "tie") return `🤝 You and ${record.opponent} tied at ${record.myCount}. +${coins} coins each`;
  return `${record.opponent} won the race to ${record.goal} (${record.theirCount} to ${record.myCount}). +${coins} coins for playing`;
}
