// Internships the player adds themselves (found on Handshake, LinkedIn, at a
// career fair...). Each is saved with the player's progress and turned into a
// posting like any other, so stages, notes, stats, and exports all work on it.
// One is always either saved or applied, so it never drops out of every list.
import { FIELDS } from "./fields.js";
import { oneCardPerRole } from "./role-cards.js";
import { roleIdsOf } from "./roles.js";

export const OWN_SOURCE = "own";
export const FOUND_ON = ["Handshake", "LinkedIn", "Google", "Company website", "Career fair", "Referral", "Somewhere else"];
const MAX_LENGTHS = { company: 80, title: 120, location: 80, url: 2000 };
const MAX_SIMILAR = 3;
const MAX_BACKDATE_DAYS = 365;
const COMPUTING_ROLES = new Set([
  "software", "backend", "frontend", "full-stack", "mobile", "machine-learning",
  "data-engineering", "cloud-infrastructure", "security", "game",
]);

/** A link tidied up ("handshake.com/x" gets https://), "" for none, or null if it isn't a web link. */
export function cleanUrl(text) {
  const trimmed = text.trim();
  if (!trimmed) return "";
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}

/** A location in the form the filters know: "chicago, il" becomes "Chicago, IL", "remote" becomes "Remote in USA". */
export function cleanLocation(text) {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (/^remote( in)?( the)?( usa?)?$/i.test(trimmed)) return "Remote in USA";
  const cityAndState = trimmed.match(/^(.+?),? ?\b([a-z]{2})$/i);
  if (!cityAndState || !trimmed.includes(",")) return trimmed;
  const [, city, state] = cityAndState;
  const tidyCity = city === city.toLowerCase() ? city.replace(/(^|[\s-])[a-z]/g, (letter) => letter.toUpperCase()) : city;
  return `${tidyCity}, ${state.toUpperCase()}`;
}

/** The field a role most likely belongs to, going by its title. */
export function guessFieldId(title) {
  const lower = title.toLowerCase();
  const computing = FIELDS.find((field) => field.id === "computing");
  if (computing.titlePattern.test(lower) || roleIdsOf({ title }).some((id) => COMPUTING_ROLES.has(id))) return computing.id;
  return FIELDS.find((field) => field.titlePattern?.test(lower))?.id ?? "other";
}

/** Checks the form: { details } ready to save, or { error, input } naming the problem and where it is. */
export function checkOwnPosting(form) {
  const company = form.company.trim().slice(0, MAX_LENGTHS.company);
  const title = form.title.trim().slice(0, MAX_LENGTHS.title);
  if (!company) return { error: "Enter the company's name.", input: "company" };
  if (!title) return { error: "Enter the role, like Software Engineering Intern.", input: "title" };
  const url = form.url.length > MAX_LENGTHS.url ? null : cleanUrl(form.url);
  if (url === null) return { error: "That link doesn't look right. Paste the whole web address, or leave it empty.", input: "url" };
  return {
    details: {
      company,
      title,
      url,
      location: cleanLocation(form.location.slice(0, MAX_LENGTHS.location)),
      foundOn: FOUND_ON.includes(form.foundOn) ? form.foundOn : "",
      fieldId: FIELDS.some((field) => field.id === form.fieldId) ? form.fieldId : guessFieldId(title),
    },
  };
}

/**
 * When an application went in, from a "YYYY-MM-DD" date: now for today, midday
 * for an earlier day, or null for a missing date, the future, or over a year ago.
 */
export function appliedAt(day, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const midday = new Date(`${day}T12:00:00`);
  if (Number.isNaN(midday.getTime())) return null;
  if (midday.toDateString() === now.toDateString()) return now.toISOString();
  const daysAgo = (now - midday) / 86400000;
  return daysAgo < 0 || daysAgo > MAX_BACKDATE_DAYS ? null : midday.toISOString();
}

/** The posting the rest of the app works with. Nobody knows when it went up, so its date is when it was added. */
export function ownPosting(id, own) {
  return {
    id,
    source: OWN_SOURCE,
    company_name: own.company,
    title: own.title,
    url: own.url,
    locations: own.location ? [own.location] : [],
    fieldId: own.fieldId,
    foundOn: own.foundOn,
    active: true,
    date_posted: new Date(own.addedAt).getTime() / 1000,
  };
}

// ---------- Spotting postings that are already listed ----------

const COMPANY_FILLER = /\b(inc|llc|ltd|corp|corporation|company|co|group|the)\b/g;
const TITLE_FILLER = /\b(interns?|internships?|co op|coop|summer|fall|winter|spring|20\d\d|the|and|of|for|in|program)\b/g;

function plainWords(text, filler) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(filler, " ").split(" ").filter(Boolean);
}

/** A company's name in a form to compare: "Google", "GOOGLE", and "Google LLC" are the same. */
export const companyKey = (name) => plainWords(name, COMPANY_FILLER).join("");

/** A role in a form to compare: "Software Engineering Intern, Summer 2027" and "Software Engineering Internship" are the same. */
export const titleKey = (title) => plainWords(title, TITLE_FILLER).sort().join(" ");

/** A link in a form to compare, without the parts that only track where it was clicked. Null if it isn't a link. */
export function linkKey(url) {
  try {
    const { hostname, pathname, searchParams } = new URL(url);
    for (const name of [...searchParams.keys()]) if (/^(utm_|ref$|source$|gh_src$)/.test(name)) searchParams.delete(name);
    return `${hostname.replace(/^www\./, "")}${pathname.replace(/\/$/, "")}?${searchParams}`;
  } catch {
    return null;
  }
}

/** Postings that look like the one being added: the same link, or the same company and mostly the same role. */
export function similarPostings(postings, { company, title, url }) {
  const link = url ? linkKey(url) : null;
  const companyWanted = companyKey(company);
  const titleWanted = new Set(plainWords(title, TITLE_FILLER));
  const found = [];
  for (const posting of postings) {
    let likeness = 0;
    if (companyWanted && companyKey(posting.company_name) === companyWanted) {
      const words = new Set(plainWords(posting.title, TITLE_FILLER));
      const shared = [...words].filter((word) => titleWanted.has(word)).length;
      likeness = shared / (Math.max(words.size, titleWanted.size) || 1);
      // Two plain "Intern" postings at one company have no other words to compare.
      if (words.size === 0 && titleWanted.size === 0) likeness = 1;
    }
    if (link && linkKey(posting.url) === link) likeness = 2;
    if (likeness >= 0.6) found.push({ posting, likeness });
  }
  const closestFirst = found
    .sort((a, b) => b.likeness - a.likeness || Number(b.posting.active) - Number(a.posting.active) || b.posting.date_posted - a.posting.date_posted)
    .map(({ posting }) => posting);
  // One per role, so a job posted in many cities doesn't fill the list.
  return oneCardPerRole(closestFirst).slice(0, MAX_SIMILAR);
}
