// The Details panel for one application: interview prep (at the OA and
// Interview stages), the offer (see offers-view.js), notes, and dated events (interviews, assessments,
// follow-ups). Edits save as the player types.
import { activity, saveActivity } from "./activity.js";
import { EVENT_TYPES, MAX_NOTES_LENGTH, eventType, newEvent } from "./application-details.js";
import { battleKind, withBossBack, withBossBeaten } from "./bosses.js";
import { renderBattle, setUpBattle } from "./bosses-view.js";
import { buildIcs, calendarEvent, googleCalendarUrl, icsFileName } from "./calendar.js";
import { burstConfetti, showToast } from "./celebrate.js";
import { saveFile } from "./download.js";
import { openDuel } from "./duels-view.js";
import { currentStage } from "./game.js";
import { renderOfferSection } from "./offers-view.js";
import { MAX_PREP_NOTES_LENGTH, PREP_CHECKLISTS, PREP_REWARD, prepItems, prepKind, prepProgress, withPrepItem } from "./prep.js";
import { isNewestApplication, versionOf, versionsOf } from "./resume-versions.js";

const detailsDialog = document.getElementById("details-dialog");
const notesInput = document.getElementById("details-notes");
const duelButton = document.getElementById("boss-duel-button");
const versionSelect = document.getElementById("details-version");
const eventList = document.getElementById("details-events");
const prepSection = document.getElementById("details-prep");
const prepList = document.getElementById("prep-items");
const prepNotesInput = document.getElementById("prep-notes");

let currentPostingId = null;
let currentPostingUrl = "";
let onDetailsChange = () => {};
let onPrepChange = () => {};

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function currentApplication() {
  return activity.applied[currentPostingId];
}

function detailsChanged() {
  saveActivity();
  onDetailsChange();
}

// Saves an .ics file, which Calendar (Mac), Outlook, or the iPhone's Calendar opens to add the event.
function downloadIcs(details) {
  saveFile(buildIcs(details), "text/calendar;charset=utf-8", icsFileName(details));
}

/**
 * A small "Add to calendar" menu for one dated event: Apple Calendar or
 * Outlook (an .ics file), or Google Calendar (opens with the event filled in).
 * `label` is the menu button's text; a short one fits the Upcoming card.
 */
export function createCalendarMenu(event, application, { url = "", label = "📅 Add to calendar" } = {}) {
  const menu = createElement("details", "calendar-menu");
  const summary = createElement("summary", "button button-secondary calendar-toggle", label);
  summary.setAttribute("aria-label", `Add this ${eventType(event.type).name.toLowerCase()} to your calendar`);
  const options = createElement("div", "calendar-options");
  const details = () => {
    const type = eventType(event.type);
    return calendarEvent({ event, typeName: type.name, typeIcon: type.icon, application, url });
  };

  const appleButton = createElement("button", "button button-secondary", "Apple / Outlook");
  appleButton.type = "button";
  appleButton.addEventListener("click", () => {
    downloadIcs(details());
    menu.open = false;
  });
  const googleLink = createElement("a", "button button-secondary", "Google Calendar");
  googleLink.target = "_blank";
  googleLink.rel = "noopener";
  // The link is built when it's opened, so it always has the latest date and label.
  googleLink.addEventListener("click", () => {
    googleLink.href = googleCalendarUrl(details());
    menu.open = false;
  });
  googleLink.href = googleCalendarUrl(details());
  options.append(appleButton, googleLink);
  menu.append(summary, options);
  return menu;
}

function createEventRow(event) {
  const application = currentApplication();
  const row = createElement("li", "event-row");

  const typeSelect = createElement("select", "event-type");
  typeSelect.setAttribute("aria-label", "Kind of date");
  for (const type of EVENT_TYPES) typeSelect.append(new Option(`${type.icon} ${type.name}`, type.id));
  typeSelect.value = event.type;
  typeSelect.addEventListener("change", () => {
    event.type = typeSelect.value;
    detailsChanged();
  });

  const timeInput = createElement("input", "event-time");
  timeInput.type = "datetime-local";
  timeInput.value = event.at;
  timeInput.setAttribute("aria-label", "Date and time");
  // The calendar menu shows once the date has a day and time.
  const calendarSlot = createElement("div", "event-calendar");
  const updateCalendar = () => {
    calendarSlot.replaceChildren(...(event.at ? [createCalendarMenu(event, application, { url: currentPostingUrl })] : []));
  };
  timeInput.addEventListener("change", () => {
    event.at = timeInput.value;
    updateCalendar();
    detailsChanged();
  });
  updateCalendar();

  const labelInput = createElement("input", "event-label");
  labelInput.type = "text";
  labelInput.maxLength = 120;
  labelInput.placeholder = "Optional label, like “Round 2 with the hiring manager”";
  labelInput.value = event.label;
  labelInput.setAttribute("aria-label", "Label");
  labelInput.addEventListener("input", () => {
    event.label = labelInput.value;
    detailsChanged();
  });

  const deleteButton = createElement("button", "button button-secondary event-delete", "Delete");
  deleteButton.type = "button";
  deleteButton.setAttribute("aria-label", "Delete this date");
  deleteButton.addEventListener("click", () => {
    // Looked up now: checking off prep or beating the boss replaces the application.
    const latest = currentApplication();
    latest.events = latest.events.filter((candidate) => candidate.id !== event.id);
    detailsChanged();
    renderEvents();
  });

  const topLine = createElement("div", "event-top");
  topLine.append(typeSelect, timeInput, deleteButton);
  row.append(topLine, labelInput, calendarSlot);
  return row;
}

// ---------- Interview prep ----------

function renderPrep() {
  const application = currentApplication();
  renderBattle(currentPostingId, application, battleKind(application));
  const kind = prepKind(currentStage(application));
  duelButton.hidden = kind !== "interview" || Boolean(application.battles?.interview);
  prepSection.hidden = !kind;
  if (!kind) return;
  const progress = prepProgress(application, kind);
  document.getElementById("prep-heading").textContent = `🎯 ${PREP_CHECKLISTS[kind].title}`;
  document.getElementById("prep-count").textContent = progress.complete ? `✓ ${progress.done}/${progress.total} done` : `${progress.done}/${progress.total}`;
  const checked = new Set(application.prep?.[kind] ?? []);
  prepList.replaceChildren(
    ...prepItems(kind, application).map((item) => {
      const row = createElement("li", "prep-item");
      const label = createElement("label", "prep-label");
      const checkbox = createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = checked.has(item.id);
      const text = createElement("span", "prep-text");
      text.append(createElement("span", "", item.text));
      if (item.tip) text.append(createElement("span", "prep-tip", `Try: ${item.tip}`));
      label.append(checkbox, text);
      checkbox.addEventListener("change", () => togglePrepItem(kind, item.id, checkbox.checked));
      row.append(label);
      return row;
    }),
  );
}

function togglePrepItem(kind, itemId, checked) {
  const wasComplete = prepProgress(currentApplication(), kind).complete;
  activity.applied[currentPostingId] = withPrepItem(currentApplication(), kind, itemId, checked);
  const nowComplete = prepProgress(currentApplication(), kind).complete;
  saveActivity();
  onPrepChange();
  renderPrep();
  if (nowComplete && !wasComplete) {
    showToast(`🎯 Prep complete! +${PREP_REWARD.xp} XP · +${PREP_REWARD.coins} coins. Good luck!`, "trophy");
  }
}

/** Beats the open application's boss, or brings it back if it was already beaten. */
export function toggleBoss() {
  const application = currentApplication();
  const kind = battleKind(application);
  const won = !application.battles?.[kind];
  activity.applied[currentPostingId] = won ? withBossBeaten(application, kind) : withBossBack(application, kind);
  saveActivity();
  onPrepChange();
  renderPrep();
  if (won) burstConfetti();
}

// ---------- Resume version ----------

function renderVersion() {
  const versions = versionsOf(activity.resume);
  document.getElementById("details-resume").hidden = versions.length === 0;
  versionSelect.replaceChildren(new Option("Not set", ""), ...versions.map((version) => new Option(version.name, version.id)));
  versionSelect.value = versionOf(currentApplication(), activity.resume)?.id ?? "";
}

function changeVersion() {
  const application = currentApplication();
  application.resumeVersion = versionSelect.value;
  // Correcting an older application doesn't change which resume is being sent now.
  if (versionSelect.value && isNewestApplication(application, activity.applied)) activity.resume.currentVersion = versionSelect.value;
  detailsChanged();
}

// ---------- Dates ----------

function renderEvents() {
  const events = currentApplication().events ?? [];
  eventList.replaceChildren(...events.map(createEventRow));
  if (events.length === 0) {
    eventList.append(createElement("li", "locker-empty", "No dates yet. Add an interview, assessment, or follow-up to see it under Upcoming."));
  }
}

/**
 * Opens the Details panel for an application. The posting's company and title
 * are kept with the application so its dates still read correctly if the
 * posting later leaves the internship data.
 */
export function openDetails(posting) {
  const application = activity.applied[posting.id];
  if (!application) return;
  currentPostingId = posting.id;
  currentPostingUrl = posting.url ?? "";
  application.company = posting.company_name;
  application.title = posting.title;
  application.events ??= [];
  document.getElementById("details-heading").textContent = `📝 ${posting.company_name}`;
  document.getElementById("details-subtitle").textContent = posting.title;
  notesInput.value = application.notes ?? "";
  prepNotesInput.value = application.prepNotes ?? "";
  renderOfferSection({ postingId: posting.id, posting, application: currentApplication, changed: detailsChanged });
  renderPrep();
  renderVersion();
  renderEvents();
  detailsDialog.showModal();
}

/**
 * Wires up the panel. `changed()` runs after every edit, to redraw the
 * Upcoming card; `prepChanged()` after a prep item or boss changes,
 * to update XP, coins, and the prep count on the application.
 */
export function setUpDetails({ changed, prepChanged }) {
  onDetailsChange = changed;
  onPrepChange = prepChanged;
  setUpBattle(toggleBoss);
  duelButton.addEventListener("click", () => {
    const { company, fieldId } = currentApplication();
    detailsDialog.close();
    openDuel({ postingId: currentPostingId, company, fieldId });
  });
  versionSelect.addEventListener("change", changeVersion);
  notesInput.maxLength = MAX_NOTES_LENGTH;
  prepNotesInput.maxLength = MAX_PREP_NOTES_LENGTH;
  prepNotesInput.addEventListener("input", () => {
    currentApplication().prepNotes = prepNotesInput.value;
    detailsChanged();
  });
  notesInput.addEventListener("input", () => {
    currentApplication().notes = notesInput.value;
    detailsChanged();
  });
  document.getElementById("add-event-button").addEventListener("click", () => {
    const application = currentApplication();
    application.events.push(newEvent());
    detailsChanged();
    renderEvents();
    eventList.querySelector(".event-row:last-child .event-time")?.focus();
  });
  for (const id of ["details-close", "details-done"]) {
    document.getElementById(id).addEventListener("click", () => detailsDialog.close());
  }
  detailsDialog.addEventListener("click", (event) => {
    if (event.target === detailsDialog) detailsDialog.close();
  });
}
