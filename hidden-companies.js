// Companies the player has hidden, so none of their internships are dealt, listed,
// or counted in job alerts. Saved as { key: { name, hiddenAt } }, keyed by company
// so "NBCUniversal" and "NBC Universal, Inc." are hidden together.
import { companyKey } from "./own-postings.js";

const keyCache = new Map();

/** What a company is saved under, or null if it has no name. */
export function hiddenKey(company) {
  if (!keyCache.has(company)) {
    // Names with nothing left to compare, like "The Company", are compared as typed.
    const key = companyKey(company) || company.trim().toLowerCase();
    // The prefix keeps a company called "Constructor" from matching something every object has.
    keyCache.set(company, key ? `co-${key}` : null);
  }
  return keyCache.get(company);
}

export function isHiddenCompany(hidden, company) {
  return hiddenKey(company) in hidden;
}

/** Hides a company. Hiding it again changes nothing. */
export function hideCompany(hidden, company, now = new Date()) {
  const key = hiddenKey(company);
  if (key) hidden[key] ??= { name: company, hiddenAt: now.toISOString() };
}

export function unhideCompany(hidden, company) {
  delete hidden[hiddenKey(company)];
}

/** Every hidden company's name, most recently hidden first. */
export function hiddenCompanyNames(hidden) {
  return Object.values(hidden)
    .sort((a, b) => b.hiddenAt.localeCompare(a.hiddenAt))
    .map(({ name }) => name);
}

/** Postings left after hiding companies. Ones the player is tracking always stay. */
export function withoutHidden(postings, hidden, isTracked) {
  if (Object.keys(hidden).length === 0) return postings;
  return postings.filter((posting) => !isHiddenCompany(hidden, posting.company_name) || isTracked(posting));
}

/** What hiding a company did: "Hid 70 Tesla internships. The ones you saved or applied to stay." */
export function hiddenMessage(company, hiddenCount, keepsTracked) {
  const what = hiddenCount === 0 ? company : `${hiddenCount.toLocaleString()} ${company} ${hiddenCount === 1 ? "internship" : "internships"}`;
  return `🚫 Hid ${what}${keepsTracked ? ". The ones you saved or applied to stay" : ""}`;
}
