// One card per role: companies often post the same internship once per city
// (CVS Health has listed "Pharmacy Intern" 92 times). Postings with the same
// company, title, terms, and degrees share a `roleKey` and show as one card.
// Passing is remembered by that key, so a role stays gone even when the company
// posts it again; saving and applying still belong to one particular posting.

// A short, stable code for a piece of text (the cyrb53 hash), to keep saved progress small.
function shortHash(text) {
  let high = 0xdeadbeef;
  let low = 0x41c6ce57;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  }
  high = Math.imul(high ^ (high >>> 16), 2246822507) ^ Math.imul(low ^ (low >>> 13), 3266489909);
  low = Math.imul(low ^ (low >>> 16), 2246822507) ^ Math.imul(high ^ (high >>> 13), 3266489909);
  return (4294967296 * (2097151 & low) + (high >>> 0)).toString(36);
}

const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const sorted = (list = []) => list.filter((item) => item !== "N/A").sort().join(",");

/** The code shared by every posting of the same role. */
export function roleKeyOf(posting) {
  const company = plain(posting.company_name).replaceAll(" ", "");
  return `role-${shortHash([company, plain(posting.title), sorted(posting.terms), sorted(posting.degrees)].join("|"))}`;
}

/** Every posting of each role, by role key. */
export function groupByRole(postings) {
  const roles = new Map();
  for (const posting of postings) {
    if (roles.has(posting.roleKey)) roles.get(posting.roleKey).push(posting);
    else roles.set(posting.roleKey, [posting]);
  }
  return roles;
}

// A job listed by both sources shows as its SimplifyJobs posting (see repeats.js).
const isRepeat = (posting) => Boolean(posting.ownRoleKey) && posting.ownRoleKey !== posting.roleKey;

/**
 * One posting per role, in the list's order: the first that fits, unless
 * `prefer(posting)` picks out another from the list, or the first is a repeat.
 */
export function oneCardPerRole(postings, prefer = () => false) {
  const cards = new Map();
  for (const posting of postings) {
    const current = cards.get(posting.roleKey);
    const better = prefer(posting) || (isRepeat(current ?? {}) && !isRepeat(posting));
    if (!current || (!prefer(current) && better)) cards.set(posting.roleKey, posting);
  }
  return [...cards.values()];
}

/**
 * The role keys the player is done with: passed on, applied to, or with a posting
 * they've saved that's still open. Being done with a repeat means being done with the job.
 */
export function handledRoles({ applied, saved, passed }, postingsById) {
  const handled = new Set(Object.keys(passed));
  for (const id of [...Object.keys(applied), ...Object.keys(passed)]) {
    // An application saved the key from when it was made, which a repeat has since changed.
    for (const key of [applied[id]?.roleKey, postingsById.get(id)?.roleKey]) if (key) handled.add(key);
  }
  for (const posting of postingsById.values()) {
    if (isRepeat(posting) && handled.has(posting.ownRoleKey)) handled.add(posting.roleKey);
  }
  for (const id of Object.keys(saved)) {
    const posting = postingsById.get(id);
    if (posting?.active) handled.add(posting.roleKey);
  }
  return handled;
}

/** Everywhere a role is open, starting with this posting's own locations. */
export function roleLocations(posting, openings) {
  return [...new Set([posting, ...openings].flatMap((opening) => opening.locations))];
}
