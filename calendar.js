// Calendar events for application dates: an .ics file (Apple Calendar,
// Outlook, and most others) and a Google Calendar link. Times are the
// player's local wall time ("2026-12-10T14:00"), written without a time zone
// so each calendar shows them in the device's own zone, matching the app.

export const EVENT_LENGTH_MINUTES = 60;
// Reminders in the .ics file: a day before and an hour before.
const REMINDERS = ["-P1D", "-PT1H"];
const MAX_NOTES_IN_EVENT = 1000;
// Lines are limited to 75 bytes (not characters: an emoji like 🎤 is 4 bytes).
const ICS_LINE_LIMIT = 75;
const encoder = new TextEncoder();

function pad(number) {
  return String(number).padStart(2, "0");
}

/** "2026-12-10T14:00" -> "20261210T140000" (local, no time zone). */
function icsLocal(date) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

function icsUtc(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Escapes text for an .ics field: backslashes, commas, semicolons, and line breaks. */
export function escapeIcsText(text) {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// Long lines are folded: continued on the next line after a space (the .ics
// rule), counting bytes and never splitting a character in two.
function foldLine(line) {
  const parts = [];
  let current = "";
  let currentBytes = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (currentBytes + bytes > ICS_LINE_LIMIT) {
      parts.push(current);
      current = " ";
      currentBytes = 1;
    }
    current += character;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join("\r\n");
}

/**
 * The details of one calendar event, from an application's dated event.
 * @param event { id, at, label } with `at` like "2026-12-10T14:00"
 * @param typeName e.g. "Interview"
 * @param application { company, title, notes }
 * @param url the posting's link, if known
 */
export function calendarEvent({ event, typeName, typeIcon = "", application, url = "" }) {
  const start = new Date(event.at);
  const end = new Date(start.getTime() + EVENT_LENGTH_MINUTES * 60000);
  const company = application.company ?? "Internship";
  const title = `${typeIcon ? `${typeIcon} ` : ""}${event.label?.trim() || typeName} · ${company}`;
  const notes = (application.notes ?? "").trim().slice(0, MAX_NOTES_IN_EVENT);
  const description = [application.title, notes && `Notes: ${notes}`, url && `Posting: ${url}`, "Added from SwipeHire"]
    .filter(Boolean)
    .join("\n\n");
  return { uid: `${event.id}@swipehire-app.web.app`, start, end, title, description, url };
}

/** The text of an .ics file for one event, with two reminders. */
export function buildIcs(details, now = new Date()) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SwipeHire//Application dates//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${details.uid}`,
    `DTSTAMP:${icsUtc(now)}`,
    `DTSTART:${icsLocal(details.start)}`,
    `DTEND:${icsLocal(details.end)}`,
    `SUMMARY:${escapeIcsText(details.title)}`,
    `DESCRIPTION:${escapeIcsText(details.description)}`,
  ];
  if (details.url) lines.push(`URL:${details.url}`);
  for (const trigger of REMINDERS) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeIcsText(details.title)}`, `TRIGGER:${trigger}`, "END:VALARM");
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

/** A link that opens Google Calendar with the event filled in. */
export function googleCalendarUrl(details) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: details.title,
    dates: `${icsLocal(details.start)}/${icsLocal(details.end)}`,
    details: details.description,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** A file name like "interview-google.ics". */
export function icsFileName(details) {
  const slug = details.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  return `${slug || "swipehire-event"}.ics`;
}
