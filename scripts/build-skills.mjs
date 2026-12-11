// Notes which skills each job description names, for skill gaps, in
// data/job-skills.json: { list, skills: { <posting id>: ["python", "sql"] } }.
// Reads descriptions from the public job board APIs of Greenhouse, Lever, and
// Ashby. Only the skill names are kept. Postings already read are skipped, until
// skill-list.js changes. Runs after build-postings.mjs.
//
// Usage: node scripts/build-skills.mjs
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { descriptionFromResponse, liveDescriptionSource } from "../job-details.js";
import { JOB_SKILLS } from "../skill-list.js";

const SKILLS_FILE = "data/job-skills.json";
const REQUESTS_AT_ONCE = 6;
const TIMEOUT_MS = 15000;

/** Changes whenever the skills or their patterns do, so every posting is read again. */
export const LIST_KEY = JOB_SKILLS.map((skill) => `${skill.id}=${skill.pattern}`).join(" ");

/** Ids of the skills a job description names. */
export function skillsIn(description) {
  return JOB_SKILLS.filter((skill) => skill.pattern.test(description)).map((skill) => skill.id);
}

/**
 * Reads postings' descriptions from their job boards, running `use(posting, description)` for each one found.
 * @returns how many pages couldn't be read
 */
export async function readDescriptions(postings, fetchJson, use) {
  // An Ashby company's jobs all come from one address, so each address is loaded once.
  const byUrl = new Map();
  for (const posting of postings) {
    const source = liveDescriptionSource(posting.url);
    if (source) byUrl.set(source.url, [...(byUrl.get(source.url) ?? []), { posting, source }]);
  }
  const waiting = [...byUrl];
  let failed = 0;
  const readNext = async () => {
    while (waiting.length > 0) {
      const [url, entries] = waiting.pop();
      try {
        const body = await fetchJson(url);
        for (const { posting, source } of entries) {
          const description = descriptionFromResponse(source, body);
          if (description) use(posting, description);
        }
      } catch {
        failed += 1;
      }
    }
  };
  await Promise.all(Array.from({ length: REQUESTS_AT_ONCE }, readNext));
  return failed;
}

/**
 * The skills of every open posting that can be read, plus recently closed ones read before.
 * @param previous the last file, or null
 * @param fetchJson loads a URL; a failure leaves its postings for the next run
 */
export async function buildSkills({ open, closed, previous, fetchJson }) {
  const known = previous?.list === LIST_KEY ? previous.skills : {};
  const skills = {};
  for (const { id } of [...open, ...closed]) if (known[id]) skills[id] = known[id];
  const unread = open.filter((posting) => !skills[posting.id]);
  const failed = await readDescriptions(unread, fetchJson, (posting, description) => {
    skills[posting.id] = skillsIn(description);
  });
  return { file: { list: LIST_KEY, skills }, failed };
}

export async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export async function fetchJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function main() {
  const [open, closed] = [await readJson("data/postings-open.json"), await readJson("data/postings-closed.json")];
  // The first run has no file yet.
  const previous = await readJson(SKILLS_FILE).catch(() => null);
  const { file, failed } = await buildSkills({ open, closed, previous, fetchJson });
  const count = Object.keys(file.skills).length;
  if (count === 0) throw new Error("No descriptions could be read; keeping the previous file.");
  await writeFile(SKILLS_FILE, `${JSON.stringify(file)}\n`);
  console.log(`Wrote skills for ${count} postings to ${SKILLS_FILE}. ${failed} pages couldn't be read.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
