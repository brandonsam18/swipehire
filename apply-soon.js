// "Apply soon": saved postings still in the stretch when internships close
// fastest. Postings don't list deadlines, so this comes from SimplifyJobs'
// own history (checked 2026-12-05 on about 7,300 postings that were open at
// least a day): about 15% closed in their first week and 20% within two
// weeks, then only 2-3% a week after that. So a saved posting under three
// weeks old is the one most likely to disappear before you apply.

export const APPLY_SOON_DAYS = 21;
export const APPLY_SOON_REASON = "About 1 in 5 internships close in their first 2 weeks.";
const SECONDS_PER_DAY = 86400;

/** Whole days since a posting went up. */
export function postingAgeInDays(posting, now = new Date()) {
  return Math.max(0, Math.floor((now.getTime() / 1000 - posting.date_posted) / SECONDS_PER_DAY));
}

/** Whether a saved, not-yet-applied posting should be applied to soon. */
export function isApplySoon(posting, { saved, applied }, now = new Date()) {
  return Boolean(saved) && !applied && posting.active && postingAgeInDays(posting, now) < APPLY_SOON_DAYS;
}

/** "Posted today", "1 day old", "9 days old". */
export function ageText(days) {
  if (days === 0) return "posted today";
  return days === 1 ? "1 day old" : `${days} days old`;
}

/**
 * Saved postings in the order the Saved list shows them: apply-soon ones
 * first (newest first, since the first week is riskiest), then other open
 * ones, then closed ones, each group keeping the list's own order otherwise.
 */
export function savedListOrder(postings, isSoon) {
  const soon = postings.filter(isSoon).sort((a, b) => b.date_posted - a.date_posted);
  const open = postings.filter((posting) => posting.active && !isSoon(posting));
  const closed = postings.filter((posting) => !posting.active);
  return { soon, rest: [...open, ...closed] };
}
