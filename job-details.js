// Where a posting's description can come from, and turning job-board HTML into
// plain text. Adzuna descriptions are saved daily in small shards (so opening one
// posting downloads only its shard); Greenhouse, Lever, and Ashby postings have
// public APIs that the app reads live. Other sites (like Workday) don't allow it.

export const DESCRIPTION_SHARDS = 64;
export const MAX_SAVED_DESCRIPTION = 600;

/** Which shard file (0 to 63) holds a posting's saved description. */
export function descriptionShard(postingId) {
  let hash = 0;
  for (const character of postingId) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash % DESCRIPTION_SHARDS;
}

/** The shard's file name, like "07.json". */
export function shardFileName(shard) {
  return `${String(shard).padStart(2, "0")}.json`;
}

/**
 * Where to read a posting's description live, from its Apply link, or null.
 * Returns { kind, url, jobId } for Greenhouse, Lever, or Ashby.
 */
export function liveDescriptionSource(applyUrl = "") {
  let url;
  try {
    url = new URL(applyUrl);
  } catch {
    return null;
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (/(^|\.)greenhouse\.io$/.test(url.hostname)) {
    const board = url.searchParams.get("for") ?? parts[0];
    const jobId = url.searchParams.get("token") ?? url.searchParams.get("gh_jid") ?? parts[parts.indexOf("jobs") + 1];
    if (board && board !== "embed" && /^\d+$/.test(jobId ?? "")) {
      return { kind: "greenhouse", jobId, url: `https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${jobId}` };
    }
  }
  if (url.hostname === "jobs.lever.co" && parts.length >= 2) {
    return { kind: "lever", jobId: parts[1], url: `https://api.lever.co/v0/postings/${parts[0]}/${parts[1]}` };
  }
  if (url.hostname === "jobs.ashbyhq.com" && parts.length >= 2) {
    return { kind: "ashby", jobId: parts[1], url: `https://api.ashbyhq.com/posting-api/job-board/${parts[0]}` };
  }
  return null;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", bull: "•", middot: "·", trade: "™", reg: "®", copy: "©", eacute: "é" };

function decodeEntities(text) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code[0] === "#") {
      const number = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(number) ? String.fromCodePoint(number) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/**
 * Job-board HTML as readable plain text: paragraphs and list items on their own
 * lines, bullets kept, tags and scripts removed. The result is only ever shown
 * as text, never as HTML.
 */
export function htmlToText(html) {
  // Greenhouse sends its HTML escaped (&lt;p&gt;), so it's decoded once before the tags are read.
  const markup = /&lt;\/?[a-z]/i.test(html) ? decodeEntities(html) : html;
  const text = markup
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|ul|ol|h[1-6]|section)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return tidyText(decodeEntities(text));
}

// Single spaces (including non-breaking ones), no blank-looking lines made of
// spaces, at most one empty line in a row, and bullets on consecutive lines.
function tidyText(text) {
  return text
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n+• /g, "\n• ")
    .trim();
}

/** The description text from a live API's response, or "" if it has none. */
export function descriptionFromResponse(source, body) {
  if (source.kind === "greenhouse") return htmlToText(body.content ?? "");
  if (source.kind === "lever") {
    const lists = (body.lists ?? []).map((list) => `${list.text}\n${htmlToText(list.content ?? "")}`);
    const parts = [body.descriptionPlain ?? htmlToText(body.description ?? ""), ...lists, body.additionalPlain ?? ""];
    return tidyText(parts.filter(Boolean).join("\n\n"));
  }
  if (source.kind === "ashby") {
    const job = (body.jobs ?? []).find((candidate) => candidate.id === source.jobId);
    return job ? tidyText(job.descriptionPlain ?? htmlToText(job.descriptionHtml ?? "")) : "";
  }
  return "";
}
