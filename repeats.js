// Jobs listed by both sources: SimplifyJobs and Adzuna sometimes list the very same
// internship. An Adzuna posting with the same company and title as a SimplifyJobs
// one, in the same city or metro area, joins that posting's role, so the two show
// as one card (the SimplifyJobs one, whose link goes straight to the company).
// Near matches stay apart: missing a repeat is better than hiding a real job.
import { OWN_SOURCE, companyKey } from "./own-postings.js";

const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const cityOf = (location) => plain(location.split(",")[0]);
const jobKey = (posting) => `${companyKey(posting.company_name) || plain(posting.company_name)}|${plain(posting.title)}`;

function samePlace(a, b) {
  const cities = new Set(a.locations.map(cityOf));
  if (b.locations.some((location) => cities.has(cityOf(location)))) return true;
  return [...(a.metroIds ?? [])].some((metroId) => b.metroIds?.has(metroId));
}

/**
 * Puts each Adzuna repeat in its SimplifyJobs posting's role. The repeat keeps its
 * own key as `ownRoleKey`, since passing on it was saved under that key.
 * @param postings postings with `roleKey` and `metroIds` (see enrichPosting in app.js)
 * @returns how many repeats were found
 */
export function linkRepeats(postings) {
  const simplifyByJob = new Map();
  for (const posting of postings) {
    if (posting.source === "adzuna" || posting.source === OWN_SOURCE || !posting.company_name) continue;
    const key = jobKey(posting);
    if (simplifyByJob.has(key)) simplifyByJob.get(key).push(posting);
    else simplifyByJob.set(key, [posting]);
  }
  let found = 0;
  for (const posting of postings) {
    if (posting.source !== "adzuna" || !posting.company_name) continue;
    const twin = simplifyByJob.get(jobKey(posting))?.find((candidate) => samePlace(posting, candidate));
    if (!twin) continue;
    posting.ownRoleKey ??= posting.roleKey;
    posting.roleKey = twin.roleKey;
    // It's the same job, so if only one of them says what it pays, both do.
    if (twin.pay ?? posting.pay) twin.pay = posting.pay = twin.pay ?? posting.pay;
    found += 1;
  }
  return found;
}
