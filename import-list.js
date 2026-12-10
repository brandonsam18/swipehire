// "Import a list": reads applications from rows copied out of Google Sheets or
// Excel, or a CSV file. It works out what each column is, checks every row, and
// spots ones SwipeHire already has. Nothing here changes the player's progress.
import { withStage } from "./game.js";
import { appliedAt, checkOwnPosting, companyKey, linkKey, titleKey } from "./own-postings.js";

// Enough for anyone's hunt, and few enough that an account's saved progress stays small.
export const MAX_ROWS = 300;
const MAX_NOTES = 1000;
// The same role applied to this long apart is next year's application, not a repeat.
const REPEAT_DAYS = 60;
const DAY_MS = 86400000;
// A listing can be dated a little after someone applied to it.
const LISTED_SLACK_DAYS = 7;
const HEADER_SEARCH_ROWS = 5;

/** The details a row can have, in the order the column menus show them. */
export const IMPORT_FIELDS = [
  { id: "company", name: "Company" },
  { id: "title", name: "Role" },
  { id: "date", name: "Applied on" },
  { id: "status", name: "Status or stage" },
  { id: "url", name: "Link" },
  { id: "location", name: "Location" },
  { id: "notes", name: "Notes" },
];

// ---------- Splitting text into cells ----------

/** Cells from CSV or copied-spreadsheet text, as rows. Quoted cells can hold commas, tabs, and line breaks. */
export function parseCells(text) {
  const source = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  // A few lines, since the first may be just a title.
  const firstLines = source.split("\n", HEADER_SEARCH_ROWS).join("\n");
  const counts = [",", ";"].map((mark) => [mark, firstLines.split(mark).length]);
  // Anything copied from a spreadsheet has tabs, even if its cells have commas too.
  const separator = source.includes("\t") ? "\t" : counts.sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    // Downloads put an apostrophe before text that could run as a formula (see export.js).
    row.push(cell.trim().replace(/^'(?=[=+\-@])/, ""));
    cell = "";
  };
  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (source[index + 1] === '"') cell += source[++index];
      else quoted = false;
    } else if (character === '"' && cell === "") quoted = true;
    else if (character === separator) endCell();
    else if (character === "\n") {
      endCell();
      rows.push(row);
      row = [];
    } else cell += character;
  }
  endCell();
  rows.push(row);
  return rows.filter((cells) => cells.some(Boolean));
}

// ---------- Dates ----------

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function dateParts(text) {
  const cleaned = text.trim().toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/, "");
  const iso = cleaned.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/);
  if (iso) return { year: iso[1], month: Number(iso[2]), day: Number(iso[3]) };
  const numbers = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?(?![\d/.-])/);
  if (numbers) return { year: numbers[3], first: Number(numbers[1]), second: Number(numbers[2]) };
  const monthFirst = cleaned.match(/^([a-z]{3,9})\.?[\s-]+(\d{1,2})(?:st|nd|rd|th)?(?!\d)(?:,?[\s-]+(\d{4}))?/);
  const dayFirst = cleaned.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,9})\.?(?:,?[\s-]+(\d{4}|\d{2})(?![\d:]))?/);
  const [name, day, year] = monthFirst ? [monthFirst[1], monthFirst[2], monthFirst[3]] : dayFirst ? [dayFirst[2], dayFirst[1], dayFirst[3]] : [];
  const month = MONTHS.indexOf(name?.slice(0, 3)) + 1;
  return month > 0 ? { year, month, day: Number(day) } : null;
}

/**
 * The day a date cell means, as "YYYY-MM-DD", or null if it isn't a date. With
 * no year, it's the latest one that isn't in the future. 3/4 is March 4 unless `dayFirst`.
 */
export function readDay(text, { dayFirst = false, now = new Date() } = {}) {
  const parts = dateParts(text);
  if (!parts) return null;
  const month = parts.month ?? (dayFirst ? parts.second : parts.first);
  const day = parts.day ?? (dayFirst ? parts.first : parts.second);
  let year = Number(parts.year);
  if (!parts.year) year = new Date(now.getFullYear(), month - 1, day) > now ? now.getFullYear() - 1 : now.getFullYear();
  else if (year < 100) year += 2000;
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// 25/11/2026 can only be day first, so the rest of its column is too.
function isDayFirst(cells) {
  const numbers = cells.map(dateParts).filter((parts) => parts?.first);
  return numbers.some(({ first }) => first > 12) && !numbers.some(({ second }) => second > 12);
}

// ---------- Statuses ----------

const SAVED = /\b(not (yet )?(applied|started)|haven'?t applied|(need|want|going|have) to apply|will apply|to[- ]?(do|apply)|plan(ning|ned)?|wish ?list|interested|saved?|bookmark(ed)?|draft)\b|^(no|false|n)$/;
const REJECTED = /reject|denied|turned down|not selected|no longer|unsuccessful|no offer|position filled/;
const GHOSTED = /ghost|never heard|no (response|reply)(?! yet)/;
const OFFER = /\boffer|accepted|hired/;
const INTERVIEW = /interview|phone (screen|call)|screening|on-?site|final round|super ?day/;
const ASSESSMENT = /\boa\b|\boa\d|assessment|hacker ?rank|code ?signal|coding (challenge|test)|hire ?vue|take-?home|online test/;
const APPLIED = /applied|submitted|pending|waiting|review|sent|in progress|no (response|reply) yet|^(yes|true|y|done|complete|completed|x|✓|✅|☑️?)$/;

/**
 * What a status cell means: { stages } to move through (none for just applied),
 * { saved: true } for one not applied to yet, or { unknown: true }. "Rejected after
 * interview" goes through both.
 */
export function readStatus(text) {
  const status = text.trim().toLowerCase().replace(/’/g, "'");
  if (!status) return { stages: [] };
  if (SAVED.test(status)) return { saved: true };
  const happened = status.replace(/\b(no|without an?|before an?|awaiting|waiting (for|on)( an?)?) (interview|oa|online assessment|assessment)\b/g, "waiting");
  const declined = /declin/.test(happened) && !OFFER.test(happened);
  const ending = REJECTED.test(happened) || declined ? "rejected" : GHOSTED.test(happened) ? "ghosted" : null;
  const stages = [];
  if (ASSESSMENT.test(happened)) stages.push("assessment");
  if (INTERVIEW.test(happened)) stages.push("interview");
  if (OFFER.test(happened) && !ending) stages.push("offer");
  if (ending) stages.push(ending);
  return stages.length > 0 || APPLIED.test(happened) ? { stages } : { unknown: true };
}

// ---------- Columns ----------

const HEADERS = {
  company: /^(the )?(compan(y|ies)|employers?|organi[sz]ations?|org|firm)( name)?$/,
  url: /^((job|application|app|posting|apply|company)\s)?(links?|urls?|website)$/,
  date: /^(date|day|when|applied|submitted|(date|day) (applied|submitted|of application)|(applied|submitted) (on|date)|application date|app date)$/,
  status: /^((application|app|current|interview)\s)?(status|stage|progress|outcome|result|response)$|^applied$/,
  location: /^((job|office)\s)?(locations?|city|cities|where|office)$/,
  notes: /^(notes?|comments?|other notes|details)$/,
  title: /^((job|role|roles|position|positions|internship|title|name)\s?)+$/,
};

// Column names that could just as well be someone's role or status.
const ALSO_VALUES = new Set(["internship", "applied", "submitted", "in progress"]);

const headerText = (cell) => cell.toLowerCase().replace(/[^a-z]+/g, " ").trim();

function matchHeaders(cells, body) {
  const columns = {};
  const used = new Set();
  for (const [field, pattern] of Object.entries(HEADERS)) {
    const index = cells.findIndex((cell, column) => {
      if (used.has(column) || !pattern.test(headerText(cell))) return false;
      // A column called "Applied" can hold days or yes and no.
      return field !== "date" || headerText(cell) !== "applied" || mostly(body.map((row) => row[column] ?? ""), (value) => readDay(value) !== null);
    });
    if (index === -1) continue;
    columns[field] = index;
    used.add(index);
  }
  return columns;
}

function mostly(cells, check) {
  const filled = cells.filter(Boolean);
  return filled.length > 0 && filled.filter(check).length > filled.length / 2;
}

// With no header row, goes by what's in each column.
function guessColumns(rows) {
  const columns = {};
  const width = Math.max(...rows.map((row) => row.length));
  const isLink = (cell) => /^(https?:\/\/|www\.)\S+$/i.test(cell);
  const isStatus = (cell) => cell.length < 30 && !readStatus(cell).unknown;
  for (let column = 0; column < width; column++) {
    const cells = rows.map((row) => row[column] ?? "");
    if (!cells.some(Boolean)) continue;
    const field = [
      ["url", () => mostly(cells, isLink)],
      ["date", () => mostly(cells, (cell) => readDay(cell) !== null)],
      ["status", () => mostly(cells, isStatus)],
      ["company", () => true],
      ["title", () => true],
      ["location", () => mostly(cells, (cell) => /,\s*[a-z]{2}$|^remote/i.test(cell))],
    ].find(([name, fits]) => !(name in columns) && fits());
    if (field) columns[field[0]] = column;
  }
  return columns;
}

/**
 * Text as a table: { names, rows, columns }. `names` is what to call each column and
 * `columns` is the best guess at which one each detail is in, like { company: 0, title: 2 }.
 */
export function readTable(text) {
  const cells = parseCells(text);
  // Some sheets have a title above the column names.
  const headerRow = cells.slice(0, HEADER_SEARCH_ROWS).findIndex((row, index) => {
    const found = matchHeaders(row, cells.slice(index + 1));
    return Object.values(found).some((column) => !ALSO_VALUES.has(headerText(row[column])));
  });
  const rows = cells.slice(headerRow + 1);
  const width = Math.max(0, ...cells.map((row) => row.length));
  const header = headerRow === -1 ? [] : cells[headerRow];
  const columns = rows.length === 0 ? {} : headerRow === -1 ? guessColumns(rows) : matchHeaders(header, rows);
  // SwipeHire's own download has both: the stage, and whether it was only saved.
  const [stage, status] = ["stage", "status"].map((name) => header.findIndex((cell) => headerText(cell) === name));
  if (stage !== -1 && status !== -1) {
    columns.status = stage;
    for (const row of rows) row[stage] ||= row[status] ?? "";
  }
  const names = Array.from({ length: width }, (_, index) => header[index] || `Column ${index + 1}${rows[0]?.[index] ? ` (${rows[0][index].slice(0, 20)})` : ""}`);
  return { names, rows: rows.slice(0, MAX_ROWS), leftOut: Math.max(0, rows.length - MAX_ROWS), columns };
}

// ---------- Rows ----------

function readRow(row, columns, { dayFirst, fallbackDay, now }) {
  const cell = (field) => (columns[field] === undefined ? "" : row[columns[field]] ?? "");
  const entry = { company: cell("company"), title: cell("title") || "Internship", remarks: [] };
  const url = cell("url");
  let checked = checkOwnPosting({ ...entry, url, location: cell("location").split(/[;\n]/)[0], foundOn: "", fieldId: "" });
  if (checked.input === "url") {
    entry.remarks.push("its link doesn't work, so it's left out");
    checked = checkOwnPosting({ ...entry, url: "", location: cell("location").split(/[;\n]/)[0], foundOn: "", fieldId: "" });
  }
  if (checked.error) return { ...entry, problem: "No company name" };
  const { company, title } = checked.details;
  Object.assign(entry, { company, title, details: checked.details });
  const notes = cell("notes");
  if (notes) entry.notes = notes.slice(0, MAX_NOTES);
  if (notes.length > MAX_NOTES) entry.remarks.push(`notes cut to ${MAX_NOTES.toLocaleString()} characters`);

  const status = readStatus(cell("status"));
  if (status.saved) return { ...entry, saved: true, at: null };
  if (status.unknown) entry.remarks.push(`“${cell("status").slice(0, 30)}” goes in as Applied`);
  entry.stages = status.stages ?? [];
  const written = cell("date");
  const day = readDay(written, { dayFirst, now });
  // No day to go by, so the player picks one. Guessing today would count toward today's quests.
  if (!day && !fallbackDay) return { ...entry, needsDay: true, problem: written ? `Can't read the date “${written.slice(0, 30)}”` : "No date applied" };
  entry.at = appliedAt(day ?? fallbackDay, now);
  if (entry.at) return entry;
  return { ...entry, problem: new Date(`${day ?? fallbackDay}T00:00`) > now ? "The date is in the future" : "Applied over a year ago" };
}

/**
 * Every row checked: { company, title, details, at, stages, saved, notes, remarks, problem }.
 * `fallbackDay` ("YYYY-MM-DD") is for applications with no readable date.
 */
export function readRows(table, columns, { fallbackDay = "", now = new Date() } = {}) {
  const dayFirst = columns.date !== undefined && isDayFirst(table.rows.map((row) => row[columns.date] ?? ""));
  return table.rows.map((row) => readRow(row, columns, { dayFirst, fallbackDay, now }));
}

const roleOf = (company, title) => `${companyKey(company) || company.toLowerCase()}|${titleKey(title)}`;
const daysApart = (a, b) => (a && b ? Math.abs(new Date(a) - new Date(b)) / DAY_MS : 0);

/**
 * Marks each row `repeat: true` if it's already in SwipeHire (or twice in the list), and
 * gives it the `postingId` of a listed internship if it's the same one.
 * An application to one the player had only saved isn't a repeat: it gets that one's id.
 * @param tracked what's applied to or saved, as { id, company, title, url, at }, with no `at` if only saved
 * @param listed every posting SwipeHire knows
 */
export function matchRows(entries, tracked, listed) {
  const trackedById = new Map(tracked.map((item) => [item.id, item]));
  const listedByLink = new Map();
  const listedByRole = new Map();
  for (const posting of listed) {
    const link = posting.url && linkKey(posting.url);
    if (link && (posting.active || !listedByLink.has(link))) listedByLink.set(link, posting);
    // A closed posting with the same name may be from another year, so only its link counts.
    if (posting.active && titleKey(posting.title)) {
      const role = roleOf(posting.company_name, posting.title);
      if (!listedByRole.has(role)) listedByRole.set(role, posting);
    }
  }
  // Applied before it was listed means it was another year's.
  const couldBe = (posting, at) => !at || new Date(at).getTime() / DAY_MS >= posting.date_posted / 86400 - LISTED_SLACK_DAYS;
  const seen = tracked.map((item) => ({ id: item.id, role: roleOf(item.company, item.title), link: item.url ? linkKey(item.url) : null, at: item.at }));
  const claimed = new Set();
  return entries.map((entry) => {
    if (entry.problem) return entry;
    const { url } = entry.details;
    const [link, role] = [url ? linkKey(url) : null, roleOf(entry.company, entry.title)];
    const same = seen.find((other) => {
      if (link && other.link) return link === other.link;
      return role === other.role && daysApart(entry.at, other.at) < REPEAT_DAYS;
    });
    const asTracked = (item) => {
      if (!item.id || item.at || entry.saved || claimed.has(item.id)) return { ...entry, repeat: true };
      claimed.add(item.id);
      return { ...entry, postingId: item.id };
    };
    if (same) return asTracked(same);
    const sameRole = listedByRole.get(role);
    const posting = (link && listedByLink.get(link)) || (sameRole && couldBe(sameRole, entry.at) ? sameRole : null);
    if (posting && trackedById.has(posting.id)) return asTracked(trackedById.get(posting.id));
    seen.push({ role, link, at: entry.at });
    if (!posting || claimed.has(posting.id)) return entry;
    claimed.add(posting.id);
    return { ...entry, postingId: posting.id };
  });
}

/** The stage an imported application ends at. Stages are dated the day it was sent, since nobody knows when they happened. */
export function withImportedStages(application, stages) {
  const moved = stages.reduce((result, stage) => withStage(result, stage, new Date(application.at)), application);
  return stages.length > 0 ? { ...moved, stageDatesUnknown: true } : moved;
}

/** "28 applications and 2 saved internships", or "28 applications + 2 saved" if it has to be short. */
export function describeCounts(applied, saved, { short = false } = {}) {
  const parts = [];
  if (applied > 0) parts.push(`${applied.toLocaleString()} application${applied === 1 ? "" : "s"}`);
  if (saved > 0) parts.push(`${saved.toLocaleString()} saved${short ? "" : ` internship${saved === 1 ? "" : "s"}`}`);
  return parts.join(short ? " + " : " and ");
}
