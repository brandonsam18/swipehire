// Job alerts: a saved search plus how far through the list the player has
// looked. Postings carry `added` (when they joined SwipeHire's list, stamped by
// scripts/build-postings.mjs), so "new" means added since the last look, however
// long ago that was. `seenUpTo` is the newest `added` the player's device had
// then, not the clock, so a copy of the list that's a few hours old misses nothing.
import { fieldById } from "./fields.js";
import { METRO_AREAS, STATE_NAMES } from "./locations.js";
import { ROLES } from "./roles.js";

export const MAX_ALERTS = 5;
const ANY = "all";
const FILTERS = ["field", "role", "location", "degree", "term", "pay"];
/** The Pay filter's choice for internships that say how much they pay. */
export const SHOWS_PAY = "shown";
/** A search that matches every internship. */
export const EMPTY_SEARCH = { query: "", ...Object.fromEntries(FILTERS.map((filter) => [filter, ANY])) };

// Searches saved before a filter existed don't have it, which means any.
const choice = (search, filter) => search[filter] ?? ANY;

/** Whether a posting says how much it pays. Unpaid ones don't count. */
export function showsPay(posting) {
  return Boolean(posting.pay) && posting.pay.per !== "none";
}

/** Whether a posting fits a search: { query, field, role, location, degree, term, pay }, with "all" for any. */
export function matchesSearch(posting, search) {
  const query = search.query.trim().toLowerCase();
  if (query && !`${posting.company_name} ${posting.title}`.toLowerCase().includes(query)) return false;

  // Location values look like "all", "remote", "metro:<id>", or "state:<code>".
  const [locationKind, locationValue] = search.location.split(":");
  if (locationKind === "remote" && !posting.isRemoteUs) return false;
  if (locationKind === "metro" && !posting.metroIds.has(locationValue)) return false;
  if (locationKind === "state" && !posting.stateCodes.has(locationValue)) return false;

  if (search.field !== ANY && posting.fieldId !== search.field) return false;
  if (search.role !== ANY && !posting.roleIds.has(search.role)) return false;
  if (search.term !== ANY && !posting.terms.includes(search.term)) return false;
  if (choice(search, "pay") === SHOWS_PAY && !showsPay(posting)) return false;
  // Postings that don't list a degree aren't ruled out, so they match every degree.
  return search.degree === ANY || posting.degrees.length === 0 || posting.degrees.includes(search.degree);
}

/** Whether a search has nothing picked, which would match every internship. */
export function isEmptySearch(search) {
  return !search.query.trim() && FILTERS.every((filter) => choice(search, filter) === ANY);
}

function locationName(location) {
  const [kind, value] = location.split(":");
  if (kind === "remote") return "Remote";
  return kind === "metro" ? METRO_AREAS.find((metro) => metro.id === value)?.name ?? value : STATE_NAMES[value] ?? value;
}

/** "Data Science & Analytics · Chicagoland" */
export function alertName(search) {
  const parts = [];
  if (search.query.trim()) parts.push(`“${search.query.trim()}”`);
  if (search.role !== ANY) parts.push(ROLES.find((role) => role.id === search.role)?.name ?? search.role);
  else if (search.field !== ANY) parts.push(fieldById(search.field).name);
  if (search.location !== ANY) parts.push(locationName(search.location));
  if (search.degree !== ANY) parts.push(search.degree);
  if (search.term !== ANY) parts.push(search.term);
  if (choice(search, "pay") !== ANY) parts.push("Shows pay");
  return parts.join(" · ");
}

function searchKey(search) {
  return JSON.stringify([search.query.trim().toLowerCase(), ...FILTERS.map((filter) => choice(search, filter))]);
}

export function findAlert(alerts, search) {
  return alerts.find((alert) => searchKey(alert.search) === searchKey(search));
}

/** The newest `added` time in a list of postings, or 0 if none have one. */
export function newestAdded(postings) {
  return postings.reduce((newest, posting) => Math.max(newest, posting.added ?? 0), 0);
}

/** Postings that fit an alert and joined the list since the player last looked. */
export function newForAlert(alert, postings) {
  return postings.filter((posting) => (posting.added ?? 0) > alert.seenUpTo && matchesSearch(posting, alert.search));
}

/** The alert once the player has looked at these postings (an older copy of the list never moves it back). */
export function afterLooking(alert, postings) {
  return { ...alert, seenUpTo: Math.max(alert.seenUpTo, newestAdded(postings)) };
}

/** An account's alerts plus a guest's, without repeats. */
export function mergeAlerts(account, guest) {
  const merged = [...account];
  for (const alert of guest) if (!findAlert(merged, alert.search)) merged.push(alert);
  return merged.slice(0, MAX_ALERTS);
}
