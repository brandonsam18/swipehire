// The Details panel for one application: notes and dated events (interviews,
// assessments, follow-ups). Edits save as the player types.
import { activity, saveActivity } from "./activity.js";
import { EVENT_TYPES, MAX_NOTES_LENGTH, newEvent } from "./application-details.js";

const detailsDialog = document.getElementById("details-dialog");
const notesInput = document.getElementById("details-notes");
const eventList = document.getElementById("details-events");

let currentPostingId = null;
let onDetailsChange = () => {};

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
  timeInput.addEventListener("change", () => {
    event.at = timeInput.value;
    detailsChanged();
  });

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
    application.events = application.events.filter((candidate) => candidate.id !== event.id);
    detailsChanged();
    renderEvents();
  });

  const topLine = createElement("div", "event-top");
  topLine.append(typeSelect, timeInput, deleteButton);
  row.append(topLine, labelInput);
  return row;
}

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
  application.company = posting.company_name;
  application.title = posting.title;
  application.events ??= [];
  document.getElementById("details-heading").textContent = `📝 ${posting.company_name}`;
  document.getElementById("details-subtitle").textContent = posting.title;
  notesInput.value = application.notes ?? "";
  renderEvents();
  detailsDialog.showModal();
}

/** Wires up the panel. `changed()` runs after every edit, to redraw the Upcoming card. */
export function setUpDetails({ changed }) {
  onDetailsChange = changed;
  notesInput.maxLength = MAX_NOTES_LENGTH;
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
