// Apply sessions: working through saved internships one after another. Applications
// made in a session remember it (`session`, when it started), and from the third in
// a row each earns bonus coins. The bonus comes from the applications themselves,
// so taking one back takes back its bonus too.

export const MIN_SESSION_JOBS = 2;
export const COMBO = { startsAt: 3, coins: 5, maxCoinsPerSession: 50 };

/** The jobs a session goes through: apply-soon ones first (newest first), then the rest in order. */
export function sessionQueue(postings, isSoon) {
  const soon = postings.filter(isSoon).sort((a, b) => b.date_posted - a.date_posted);
  return [...soon, ...postings.filter((posting) => !isSoon(posting))];
}

/** Bonus coins for one session with this many applications. */
export function comboCoins(count) {
  return Math.min(Math.max(0, count - COMBO.startsAt + 1) * COMBO.coins, COMBO.maxCoinsPerSession);
}

/** Bonus coins from every session, from the applications that remember one. */
export function sessionCoins(applications) {
  const counts = new Map();
  for (const { session } of applications) if (session) counts.set(session, (counts.get(session) ?? 0) + 1);
  return [...counts.values()].reduce((total, count) => total + comboCoins(count), 0);
}

/**
 * What one session earned: { applied, xp, coins, minutes }.
 * @param earned (application) => { xp, coins } it earned on its own
 */
export function sessionSummary(applications, session, earned, now = new Date()) {
  const made = applications.filter((application) => application.session === session);
  const each = made.map(earned);
  return {
    applied: made.length,
    xp: each.reduce((total, { xp }) => total + xp, 0),
    coins: each.reduce((total, { coins }) => total + coins, 0) + comboCoins(made.length),
    minutes: Math.max(1, Math.round((now - new Date(session)) / 60000)),
  };
}
