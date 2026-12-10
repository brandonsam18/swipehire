// The Passed list: internships the player swiped left on, so a pass can be taken
// back after Undo is gone. Passes are saved by role key (see role-cards.js), and
// older ones by posting id or a repeat's own key (see repeats.js), so each one
// is matched to a posting by any of those.

/**
 * A finder from a saved pass key to a posting for it: open postings first, then
 * closed ones, and a job's SimplifyJobs copy before its Adzuna repeat.
 */
export function postingFinder(postings) {
  const byKey = new Map();
  const rank = (posting) => (posting.active ? 0 : 2) + (posting.ownRoleKey && posting.ownRoleKey !== posting.roleKey ? 1 : 0);
  const offer = (key, posting) => {
    if (!key) return;
    const current = byKey.get(key);
    if (!current || rank(posting) < rank(current)) byKey.set(key, posting);
  };
  for (const posting of postings) {
    offer(posting.roleKey, posting);
    offer(posting.ownRoleKey, posting);
    offer(posting.id, posting);
  }
  return (key) => byKey.get(key) ?? null;
}

/**
 * Every role passed on, newest pass first, as { posting, passedAt, keys }. `keys`
 * are all the saved passes for that role, which bringing it back removes together.
 * Passes whose postings are no longer in the data are left out.
 */
export function passedRoles(passed, find) {
  const roles = new Map();
  // Latest saved first, so passes made at the same moment still list newest first.
  for (const [key, passedAt] of Object.entries(passed).reverse()) {
    const posting = find(key);
    if (!posting) continue;
    const role = roles.get(posting.roleKey);
    if (!role) roles.set(posting.roleKey, { posting, passedAt, keys: [key] });
    else {
      role.keys.push(key);
      if (passedAt > role.passedAt) role.passedAt = passedAt;
    }
  }
  return [...roles.values()].sort((a, b) => b.passedAt.localeCompare(a.passedAt));
}

/** How long ago a pass was, like "today", "yesterday", or "5 days ago". */
export function passedAgo(passedAt, now = new Date()) {
  const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((startOfDay(now) - startOfDay(new Date(passedAt))) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}
