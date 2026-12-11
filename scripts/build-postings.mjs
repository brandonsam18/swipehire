// Builds the trimmed posting files the app loads, so it opens faster:
//   data/postings-open.json   - open postings from SimplifyJobs and Adzuna, only the fields the app uses
//   data/postings-closed.json - postings closed in the last 120 days, loaded after the deck
//                               appears (only needed for Saved and Applied history)
// A GitHub Action runs this every few hours (see .github/workflows/build-postings.yml).
//
// Usage: node scripts/build-postings.mjs
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const SIMPLIFY_LISTINGS_URL =
  "https://raw.githubusercontent.com/SimplifyJobs/Summer2027-Internships/dev/.github/scripts/listings.json";
const ADZUNA_FILE = "data/adzuna-internships.json";
const OPEN_FILE = "data/postings-open.json";
const CLOSED_FILE = "data/postings-closed.json";
// Closed postings older than this are left out: saved or applied ones keep their company
// and title in the player's own data, and the closed list would otherwise keep growing.
const KEEP_CLOSED_DAYS = 120;
const SECONDS_PER_DAY = 86400;
// Only postings this recent count as newly added, so an old one that drops out and comes back isn't news.
const NEW_POSTING_DAYS = 14;

// Every field the app reads from a posting; everything else is dropped.
const KEPT_FIELDS = ["id", "company_name", "title", "active", "terms", "date_posted", "url", "locations", "category", "sponsorship", "degrees", "source"];

/** A posting with only the fields the app uses (empty ones left out too). */
export function trimPosting(posting) {
  const trimmed = {};
  for (const field of KEPT_FIELDS) {
    const value = posting[field];
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) continue;
    trimmed[field] = value;
  }
  return trimmed;
}

/**
 * Splits both sources into open postings (newest first) and recently closed ones,
 * dropping hidden postings and duplicates.
 */
export function splitPostings(simplify, adzuna, nowSeconds) {
  const seen = new Set();
  const open = [];
  const closed = [];
  for (const posting of [...simplify, ...adzuna]) {
    if (posting.is_visible === false || seen.has(posting.id)) continue;
    seen.add(posting.id);
    if (posting.active) {
      open.push(trimPosting(posting));
    } else if (nowSeconds - (posting.date_updated ?? posting.date_posted) < KEEP_CLOSED_DAYS * SECONDS_PER_DAY) {
      closed.push(trimPosting(posting));
    }
  }
  open.sort((a, b) => b.date_posted - a.date_posted);
  return { open, closed };
}

/**
 * Stamps postings with `added`, when they first joined the open list, for job
 * alerts. Ones already in the previous file keep its stamp (or lack of one), and their pay.
 */
export function stampAdded(open, previousOpen, nowSeconds) {
  const previousById = new Map(previousOpen.map((posting) => [posting.id, posting]));
  for (const posting of open) {
    const previous = previousById.get(posting.id);
    const isNew = !previous && nowSeconds - posting.date_posted < NEW_POSTING_DAYS * SECONDS_PER_DAY;
    const added = isNew ? nowSeconds : previous?.added;
    if (added) posting.added = added;
    // build-pay.mjs works this out again next; until then, the last answer stands.
    if (previous?.pay) posting.pay = previous.pay;
  }
}

async function readPreviousOpen() {
  try {
    return JSON.parse(await readFile(OPEN_FILE, "utf8"));
  } catch {
    return null; // The first build has nothing to compare with.
  }
}

async function main() {
  const response = await fetch(SIMPLIFY_LISTINGS_URL);
  if (!response.ok) throw new Error(`SimplifyJobs returned HTTP ${response.status}`);
  const simplify = await response.json();
  const adzuna = JSON.parse(await readFile(ADZUNA_FILE, "utf8"));
  const nowSeconds = Math.floor(Date.now() / 1000);
  const { open, closed } = splitPostings(simplify, adzuna, nowSeconds);
  if (open.length === 0) throw new Error("No open postings; keeping the previous files.");
  const previousOpen = await readPreviousOpen();
  if (previousOpen) stampAdded(open, previousOpen, nowSeconds);
  await mkdir("data", { recursive: true });
  await writeFile(OPEN_FILE, `${JSON.stringify(open)}\n`);
  await writeFile(CLOSED_FILE, `${JSON.stringify(closed)}\n`);
  console.log(`Wrote ${open.length} open postings to ${OPEN_FILE} and ${closed.length} recently closed to ${CLOSED_FILE}.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
