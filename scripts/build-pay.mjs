// Adds what each open posting pays (see pay.js) to data/postings-open.json, from
// its title and description. SimplifyJobs descriptions are read from the job boards
// once each, so what they said is kept in data/job-pay.json:
// { rules, read: { <posting id>: pay, or null if it didn't say } }. Everything is read
// again when pay.js changes. Runs after build-postings.mjs.
//
// Usage: node scripts/build-pay.mjs
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { DESCRIPTION_SHARDS, shardFileName } from "../job-details.js";
import { readPay } from "../pay.js";
import { fetchJson, readDescriptions, readJson } from "./build-skills.mjs";

const PAY_FILE = "data/job-pay.json";
const OPEN_FILE = "data/postings-open.json";

/**
 * Sets or clears `pay` on every open posting.
 * @param previous the last job-pay.json, or null
 * @param previews saved Adzuna descriptions, by posting id
 * @param rules changes whenever pay.js does
 * @returns the new job-pay.json, and how many pages couldn't be read
 */
export async function addPay({ open, previous, previews, rules, fetchJson: load }) {
  const known = previous?.rules === rules ? previous.read : {};
  const read = {};
  for (const { id } of open) if (id in known) read[id] = known[id];
  const unread = open.filter((posting) => posting.source !== "adzuna" && !(posting.id in read));
  const failed = await readDescriptions(unread, load, (posting, description) => {
    read[posting.id] = readPay(posting.title, description);
  });
  for (const posting of open) {
    const pay = read[posting.id] ?? readPay(posting.title, previews[posting.id]);
    if (pay) posting.pay = pay;
    else delete posting.pay;
  }
  return { file: { rules, read }, failed };
}

async function main() {
  const open = await readJson(OPEN_FILE);
  // The first run has no file yet.
  const previous = await readJson(PAY_FILE).catch(() => null);
  const rules = createHash("sha256").update(await readFile(new URL("../pay.js", import.meta.url))).digest("hex").slice(0, 12);
  const shards = Array.from({ length: DESCRIPTION_SHARDS }, (_, shard) => readJson(`data/descriptions/${shardFileName(shard)}`).catch(() => ({})));
  const previews = Object.assign({}, ...(await Promise.all(shards)));
  const { file, failed } = await addPay({ open, previous, previews, rules, fetchJson });
  await writeFile(PAY_FILE, `${JSON.stringify(file)}\n`);
  await writeFile(OPEN_FILE, `${JSON.stringify(open)}\n`);
  console.log(`Found pay for ${open.filter((posting) => posting.pay).length} of ${open.length} open postings. ${failed} pages couldn't be read.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
