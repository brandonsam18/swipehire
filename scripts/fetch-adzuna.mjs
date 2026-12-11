// Fetches current US internships in every field from the Adzuna job search
// API and writes them to data/adzuna-internships.json in the same shape as the
// SimplifyJobs list, so the app can show both together. A GitHub Action runs
// this daily (see .github/workflows/fetch-internships.yml).
//
// Usage: ADZUNA_APP_ID=... ADZUNA_APP_KEY=... node scripts/fetch-adzuna.mjs
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { ADZUNA_CATEGORIES } from "../fields.js";
import { DESCRIPTION_SHARDS, MAX_SAVED_DESCRIPTION, descriptionShard, shardFileName } from "../job-details.js";
import { STATE_NAMES } from "../locations.js";

const OUTPUT_FILE = "data/adzuna-internships.json";
// Descriptions are split into small files by posting id (see job-details.js).
const DESCRIPTIONS_DIR = "data/descriptions";
const API_URL = "https://api.adzuna.com/v1/api/jobs/us/search";
// Adzuna's catch-all for entry-level jobs; its internships are sorted into fields by title.
const EXTRA_CATEGORIES = ["graduate-jobs"];
const RESULTS_PER_PAGE = 50;
// The free key allows about 2,500 requests a month, so one run stays under 60.
const MAX_PAGES_PER_CATEGORY = 2;
const MAX_DAYS_OLD = 60;
// The free key also allows 25 requests a minute.
const DELAY_BETWEEN_REQUESTS_MS = 2600;
// Closed postings are kept this long so saved ones can still say "closed".
const KEEP_CLOSED_DAYS = 60;
const SECONDS_PER_DAY = 86400;
// Adzuna sometimes answers with a brief server error (HTTP 5xx); those requests are tried again.
const RETRIES = 2;
const RETRY_DELAY_MS = 10000;

// Adzuna's search matches "internal" and "international" too; only real internships pass this.
const INTERNSHIP_TITLE = /\bintern(s|ship|ships)?\b/i;
const TERM_IN_TITLE = /\b(Summer|Fall|Spring|Winter)\s+(20\d\d)\b/i;
const STATE_CODES_BY_NAME = Object.fromEntries(Object.entries(STATE_NAMES).map(([code, name]) => [name, code]));

function plainText(html) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/** Adzuna's area list (["US", state, county, city]) as "City, ST", like the SimplifyJobs data. */
function locationOf(area) {
  const [, stateName, , city] = area ?? [];
  const stateCode = STATE_CODES_BY_NAME[stateName];
  if (city && stateCode) return `${city}, ${stateCode}`;
  return stateName ?? "United States";
}

/** Adzuna's short description of a job, as plain text, or "". */
export function descriptionFromAdzunaJob(job) {
  return plainText(job.description ?? "").slice(0, MAX_SAVED_DESCRIPTION);
}

/**
 * Splits descriptions into shards, keeping only open postings'. `previous` and
 * `fresh` map posting id -> description; fresh ones replace older ones.
 */
export function descriptionShards(postings, previous, fresh) {
  const shards = Array.from({ length: DESCRIPTION_SHARDS }, () => ({}));
  for (const posting of postings) {
    if (!posting.active) continue;
    const description = fresh.get(posting.id) ?? previous.get(posting.id);
    if (description) shards[descriptionShard(posting.id)][posting.id] = description;
  }
  return shards;
}

async function readPreviousDescriptions() {
  const descriptions = new Map();
  for (let shard = 0; shard < DESCRIPTION_SHARDS; shard++) {
    try {
      const saved = JSON.parse(await readFile(`${DESCRIPTIONS_DIR}/${shardFileName(shard)}`, "utf8"));
      for (const [id, description] of Object.entries(saved)) descriptions.set(id, description);
    } catch {
      // No shard yet (the first run, or a shard with nothing in it).
    }
  }
  return descriptions;
}

/**
 * The pay an employer gave Adzuna, as [least, most], or null. Adzuna fills in its own
 * guess when there's none, marked "1"; those are never kept.
 */
export function advertisedSalary(job) {
  if (String(job.salary_is_predicted) !== "0" || !(job.salary_min > 0)) return null;
  return [job.salary_min, Math.max(job.salary_min, job.salary_max ?? 0)];
}

/** One Adzuna job as a SwipeHire posting, or null if it isn't an internship. */
export function postingFromAdzunaJob(job, nowSeconds) {
  const title = plainText(job.title ?? "");
  if (!INTERNSHIP_TITLE.test(title)) return null;
  const companyName = plainText(job.company?.display_name ?? "");
  if (!companyName || !job.redirect_url?.startsWith("https://")) return null;

  const locations = [locationOf(job.location?.area)];
  if (/\bremote\b/i.test(title)) locations.push("Remote in USA");
  const term = title.match(TERM_IN_TITLE);
  const posted = Math.floor(Date.parse(job.created) / 1000);
  // Only kept in this file for now: it doesn't say whether the pay is hourly or yearly.
  const salary = advertisedSalary(job);
  return {
    id: `adzuna-${job.id}`,
    source: "adzuna",
    company_name: companyName,
    title,
    category: job.category?.tag ?? "unknown",
    locations,
    terms: term ? [`${capitalize(term[1])} ${term[2]}`] : [],
    url: job.redirect_url,
    date_posted: Number.isFinite(posted) ? posted : nowSeconds,
    date_updated: nowSeconds,
    active: true,
    ...(salary ? { salary } : {}),
  };
}

/**
 * Combines this run's postings with the last run's. A posting that vanished from
 * Adzuna is marked closed, unless it was only missed because its category had
 * more postings than one run fetches (`cutoffs` maps such a category to the
 * oldest date fetched for it). Closed postings are dropped after KEEP_CLOSED_DAYS.
 */
export function mergePostings(previous, fetched, cutoffs, nowSeconds) {
  const merged = new Map(fetched.map((posting) => [posting.id, posting]));
  for (const posting of previous) {
    if (merged.has(posting.id)) continue;
    const tooOldToFetch = nowSeconds - posting.date_posted > MAX_DAYS_OLD * SECONDS_PER_DAY;
    const missedByPageLimit = posting.date_posted < (cutoffs.get(posting.category) ?? -Infinity);
    if (posting.active && (tooOldToFetch || !missedByPageLimit)) {
      merged.set(posting.id, { ...posting, active: false, date_updated: nowSeconds });
    } else if (posting.active || nowSeconds - posting.date_updated < KEEP_CLOSED_DAYS * SECONDS_PER_DAY) {
      merged.set(posting.id, posting);
    }
  }
  return [...merged.values()].sort((a, b) => b.date_posted - a.date_posted);
}

async function fetchPage(category, page, credentials) {
  const params = new URLSearchParams({
    ...credentials,
    results_per_page: String(RESULTS_PER_PAGE),
    what_or: "intern internship interns internships",
    category,
    max_days_old: String(MAX_DAYS_OLD),
    sort_by: "date",
    "content-type": "application/json",
  });
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${API_URL}/${page}?${params}`);
    if (response.ok) return (await response.json()).results ?? [];
    const error = new Error(`Adzuna returned HTTP ${response.status} for ${category} page ${page}`);
    // A wrong key (401) or used-up limit (429) won't fix itself by retrying.
    if (response.status < 500 || attempt === RETRIES) throw error;
    console.warn(`${error.message}; trying again.`);
    await wait(RETRY_DELAY_MS);
  }
}

async function readPreviousPostings() {
  try {
    return JSON.parse(await readFile(OUTPUT_FILE, "utf8"));
  } catch {
    return [];
  }
}

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function main() {
  const { ADZUNA_APP_ID, ADZUNA_APP_KEY } = process.env;
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) {
    throw new Error("Set ADZUNA_APP_ID and ADZUNA_APP_KEY (see README).");
  }
  const credentials = { app_id: ADZUNA_APP_ID, app_key: ADZUNA_APP_KEY };
  const nowSeconds = Math.floor(Date.now() / 1000);
  const fetched = [];
  const freshDescriptions = new Map();
  const cutoffs = new Map();

  const failedCategories = [];
  for (const category of [...ADZUNA_CATEGORIES, ...EXTRA_CATEGORIES]) {
    for (let page = 1; page <= MAX_PAGES_PER_CATEGORY; page++) {
      let jobs;
      try {
        jobs = await fetchPage(category, page, credentials);
      } catch (error) {
        if (!error.message.includes("HTTP 5")) throw error;
        // Skip the rest of this category today; an Infinity cutoff keeps its postings from being marked closed.
        console.warn(`${error.message}; skipping ${category} until the next run.`);
        failedCategories.push(category);
        cutoffs.set(category, Infinity);
        break;
      }
      await wait(DELAY_BETWEEN_REQUESTS_MS);
      for (const job of jobs) {
        const posting = postingFromAdzunaJob(job, nowSeconds);
        if (!posting) continue;
        fetched.push(posting);
        const description = descriptionFromAdzunaJob(job);
        if (description) freshDescriptions.set(posting.id, description);
      }
      if (jobs.length < RESULTS_PER_PAGE) break;
      if (page === MAX_PAGES_PER_CATEGORY && jobs.length > 0) {
        const oldestFetched = Math.min(...jobs.map((job) => Date.parse(job.created) / 1000).filter(Number.isFinite));
        cutoffs.set(category, oldestFetched);
      }
    }
  }

  // The same job can come back under two searches; keep one copy.
  const unique = [...new Map(fetched.map((posting) => [posting.id, posting])).values()];
  const postings = mergePostings(await readPreviousPostings(), unique, cutoffs, nowSeconds);
  await mkdir(dirname(OUTPUT_FILE), { recursive: true });
  await writeFile(OUTPUT_FILE, `${JSON.stringify(postings)}\n`);
  const openCount = postings.filter((posting) => posting.active).length;
  console.log(`Wrote ${postings.length} postings (${openCount} open) to ${OUTPUT_FILE}.`);

  const shards = descriptionShards(postings, await readPreviousDescriptions(), freshDescriptions);
  await mkdir(DESCRIPTIONS_DIR, { recursive: true });
  for (const [shard, descriptions] of shards.entries()) {
    await writeFile(`${DESCRIPTIONS_DIR}/${shardFileName(shard)}`, `${JSON.stringify(descriptions)}\n`);
  }
  const described = shards.reduce((total, shard) => total + Object.keys(shard).length, 0);
  console.log(`Wrote descriptions for ${described} open postings to ${DESCRIPTIONS_DIR}.`);
  if (failedCategories.length > 0) console.warn(`Skipped after server errors: ${failedCategories.join(", ")}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
