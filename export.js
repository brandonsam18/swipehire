// "Download spreadsheet": the player's applications and saved postings as a
// CSV file, which Excel, Numbers, and Google Sheets all open. Built entirely in
// the browser, so the data isn't sent anywhere.
import { eventType } from "./application-details.js";
import { currentStage, stageById } from "./game.js";

export const COLUMNS = [
  "Status",
  "Company",
  "Role",
  "Stage",
  "Applied on",
  "Last update",
  "Field",
  "Location",
  "Term",
  "Match",
  "Next date",
  "All dates",
  "Notes",
  "Link",
];

function pad(number) {
  return String(number).padStart(2, "0");
}

/** "2026-11-20" in local time, or "" for a missing date. */
function formatDay(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "2026-12-10 2:00 PM" for an event time like "2026-12-10T14:00". */
function formatDateTime(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  return `${formatDay(date)} ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

function describeEvent(event) {
  const label = event.label?.trim();
  return `${eventType(event.type).name}${label ? ` (${label})` : ""} · ${formatDateTime(event.at)}`;
}

/**
 * One row (an object keyed by COLUMNS) per application, then per saved posting
 * that wasn't applied to. Postings no longer in the data fall back to the
 * company and role saved with the application; saved ones are left out.
 * @param lookup { postingFor(id), fieldName(fieldId), matchFor(posting) }
 */
export function exportRows({ applied, saved, now = new Date() }, lookup) {
  const rows = [];
  const applications = Object.entries(applied).sort(([, a], [, b]) => new Date(b.at) - new Date(a.at));
  for (const [id, application] of applications) {
    const posting = lookup.postingFor(id);
    const events = (application.events ?? []).filter((event) => event.at).sort((a, b) => new Date(a.at) - new Date(b.at));
    const next = events.find((event) => new Date(event.at) >= now);
    const stageTimes = Object.values(application.reached ?? {});
    const lastUpdate = [application.at, ...stageTimes].sort((a, b) => new Date(b) - new Date(a))[0];
    const match = posting ? lookup.matchFor(posting) : null;
    rows.push({
      Status: "Applied",
      Company: posting?.company_name ?? application.company ?? "",
      Role: posting?.title ?? application.title ?? "",
      Stage: stageById(currentStage(application)).name,
      "Applied on": formatDay(application.at),
      "Last update": formatDay(lastUpdate),
      Field: lookup.fieldName(posting?.fieldId ?? application.fieldId),
      Location: (posting?.locations ?? []).join("; "),
      Term: (posting?.terms ?? []).filter((term) => term !== "N/A").join("; "),
      Match: match ? `${match.score}%` : application.match ? `${application.match}%` : "",
      "Next date": next ? describeEvent(next) : "",
      "All dates": events.map(describeEvent).join("; "),
      Notes: application.notes?.trim() ?? "",
      Link: posting?.url ?? "",
    });
  }
  const savedOnly = Object.entries(saved)
    .filter(([id]) => !(id in applied))
    .sort(([, a], [, b]) => new Date(b) - new Date(a));
  for (const [id, savedAt] of savedOnly) {
    const posting = lookup.postingFor(id);
    if (!posting) continue;
    const match = lookup.matchFor(posting);
    rows.push({
      Status: posting.active === false ? "Saved (closed)" : "Saved",
      Company: posting.company_name,
      Role: posting.title,
      Stage: "",
      "Applied on": "",
      "Last update": formatDay(savedAt),
      Field: lookup.fieldName(posting.fieldId),
      Location: (posting.locations ?? []).join("; "),
      Term: (posting.terms ?? []).filter((term) => term !== "N/A").join("; "),
      Match: match ? `${match.score}%` : "",
      "Next date": "",
      "All dates": "",
      Notes: "",
      Link: posting.url ?? "",
    });
  }
  return rows;
}

/**
 * One CSV cell. Cells starting with =, +, -, or @ are stored as text (with a
 * leading apostrophe), so text from postings or notes can never run as a
 * spreadsheet formula.
 */
export function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * The whole CSV file: a header row, then the rows. It starts with a byte-order
 * mark so Excel reads it as UTF-8 (keeping emoji and accented names).
 */
export function buildCsv(rows) {
  const lines = [COLUMNS, ...rows.map((row) => COLUMNS.map((column) => row[column]))].map((cells) => cells.map(csvCell).join(","));
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** "swipehire-applications-2026-12-05.csv" */
export function exportFileName(now = new Date()) {
  return `swipehire-applications-${formatDay(now)}.csv`;
}
