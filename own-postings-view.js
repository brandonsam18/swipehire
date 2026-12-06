// The "Add an internship" form: adds an internship the player found elsewhere,
// or edits or deletes one. Before adding, it points out postings SwipeHire
// already lists, so the same job isn't tracked twice.
import { FIELDS } from "./fields.js";
import { dayKey } from "./game.js";
import { FOUND_ON, appliedAt, checkOwnPosting } from "./own-postings.js";

const dialog = document.getElementById("own-dialog");
const form = document.getElementById("own-form");
const errorText = document.getElementById("own-error");
const similarBox = document.getElementById("own-similar");
const dateRow = document.getElementById("own-date-row");

let app = null;
// The posting being edited ({ id, own, application }), or null when adding one.
let editing = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// Shows the problem right under the field it's about.
function showError(message, inputName) {
  const input = form.elements[inputName];
  input.closest("label").append(errorText);
  errorText.textContent = message;
  input.focus();
}

function hideSimilar() {
  similarBox.hidden = true;
  similarBox.replaceChildren();
}

// The date only matters for applications.
function updateDateRow() {
  dateRow.hidden = editing ? !editing.application : form.elements.status.value !== "applied";
}

function showSimilar(postings, at, addAnyway) {
  const list = createElement("ul", "own-similar-list");
  for (const posting of postings) {
    const item = createElement("li", "own-similar-item");
    const text = createElement("div", "own-similar-text");
    const where = [app.statusOf(posting), ...posting.locations.slice(0, 2)].filter(Boolean).join(" · ");
    text.append(createElement("strong", "", posting.title), createElement("span", "", [posting.company_name, where].filter(Boolean).join(" · ")));
    const use = createElement("button", "button applied-button", "Use this one");
    use.type = "button";
    use.setAttribute("aria-label", `Use ${posting.title} at ${posting.company_name}`);
    use.addEventListener("click", () => {
      dialog.close();
      app.useListed(posting, at);
    });
    item.append(text, use);
    list.append(item);
  }
  const add = createElement("button", "button button-secondary", "None of these, add mine");
  add.type = "button";
  add.addEventListener("click", addAnyway);
  similarBox.replaceChildren(createElement("h3", "own-similar-title", "Is it one of these?"), list, add);
  similarBox.hidden = false;
  similarBox.scrollIntoView({ block: "nearest" });
  similarBox.querySelector("button").focus({ preventScroll: true });
}

function submit(event) {
  event.preventDefault();
  errorText.textContent = "";
  hideSimilar();
  updateDateRow();
  const values = Object.fromEntries(new FormData(form));
  const { details, error, input } = checkOwnPosting(values);
  if (error) {
    showError(error, input);
    return;
  }
  let at = null;
  if (!dateRow.hidden) {
    at = appliedAt(values.appliedOn);
    if (!at) {
      showError("Pick the day you applied: today or earlier, up to a year ago.", "appliedOn");
      return;
    }
  }
  if (editing) {
    // Keeps the exact time unless the day changed.
    const sameDay = editing.application && dayKey(new Date(editing.application.at)) === values.appliedOn;
    dialog.close();
    app.update(editing.id, details, sameDay ? null : at);
    return;
  }
  const add = () => {
    dialog.close();
    app.add(details, at);
  };
  const similar = app.findSimilar(details);
  if (similar.length > 0) showSimilar(similar, at, add);
  else add();
}

/** Opens the form: empty to add an internship, or filled in with { id, own, application } to edit one. */
export function openOwnPosting(existing = null) {
  editing = existing;
  form.reset();
  errorText.textContent = "";
  hideSimilar();
  const today = dayKey(new Date());
  form.elements.appliedOn.max = today;
  form.elements.appliedOn.value = existing?.application ? dayKey(new Date(existing.application.at)) : today;
  if (existing) {
    for (const name of ["company", "title", "url", "location", "foundOn", "fieldId"]) form.elements[name].value = existing.own[name];
  }
  document.getElementById("own-heading").textContent = existing ? "Edit internship" : "Add an internship";
  document.getElementById("own-intro").hidden = Boolean(existing);
  document.getElementById("own-status-row").hidden = Boolean(existing);
  document.getElementById("own-submit").textContent = existing ? "Save changes" : "Add internship";
  document.getElementById("own-delete").hidden = !existing;
  updateDateRow();
  dialog.showModal();
}

/**
 * Wires up the form. `findSimilar(details)` lists matching postings and
 * `statusOf(posting)` says if one is applied, saved, or closed. `add(details, at)`,
 * `update(id, details, at)`, `useListed(posting, at)`, and `remove(id)` make the
 * change; `at` is when the player applied, or null (saved, or unchanged).
 * `remove` returns whether it was deleted.
 */
export function setUpOwnPostings(appHooks) {
  app = appHooks;
  for (const name of FOUND_ON) form.elements.foundOn.append(new Option(name, name));
  for (const field of FIELDS) form.elements.fieldId.append(new Option(`${field.emoji} ${field.name}`, field.id));
  form.addEventListener("submit", submit);
  // Changing anything makes the "Is it one of these?" list out of date.
  form.addEventListener("input", () => {
    hideSimilar();
    updateDateRow();
  });
  document.getElementById("own-delete").addEventListener("click", () => {
    if (app.remove(editing.id)) dialog.close();
  });
  document.getElementById("own-close").addEventListener("click", () => dialog.close());
}
