// Filters that take more than one choice (Field, Role, and Location): a button that
// says what's picked, and one panel, shared by all of them, with a checkbox for each choice.
// Ticking a box takes effect right away, so there's nothing to save or cancel.
import { ANY, choicesOf, shortSummary, valueOf } from "./choices.js";

const dialog = document.getElementById("picker-dialog");
const heading = document.getElementById("picker-heading");
const searchRow = document.getElementById("picker-search-row");
const searchBox = document.getElementById("picker-search");
const list = document.getElementById("picker-list");
const emptyNote = document.getElementById("picker-empty");
const countText = document.getElementById("picker-count");
const clearButton = document.getElementById("picker-clear");

let openPicker = null;
let countMatches = () => 0;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const matchesWords = ({ name, code }, words) => name.toLowerCase().includes(words) || code?.toLowerCase() === words;

function renderCount() {
  const picked = choicesOf(openPicker.value).length;
  const matches = countMatches();
  countText.textContent = `${picked === 0 ? openPicker.anyText : `${picked} picked`} · ${matches.toLocaleString()} ${matches === 1 ? "internship" : "internships"}`;
  clearButton.disabled = picked === 0;
}

function createChoice(option) {
  const row = createElement("label", "picker-choice");
  const box = createElement("input");
  box.type = "checkbox";
  box.value = option.id;
  box.checked = choicesOf(openPicker.value).includes(option.id);
  box.addEventListener("change", () => {
    const others = choicesOf(openPicker.value).filter((id) => id !== option.id);
    openPicker.pick(valueOf(box.checked ? [...others, option.id] : others));
    renderCount();
  });
  row.append(box, createElement("span", "picker-name", option.name), createElement("span", "picker-amount", option.count.toLocaleString()));
  return row;
}

function renderList() {
  const words = openPicker.hasSearch ? searchBox.value.trim().toLowerCase() : "";
  const groups = openPicker.groups
    .map(({ label, options }) => ({ label, options: options.filter((option) => matchesWords(option, words)) }))
    .filter(({ options }) => options.length > 0);
  list.replaceChildren(
    ...groups.map(({ label, options }) => {
      const group = createElement("div", "picker-group");
      if (label) {
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", label);
        group.append(createElement("p", "picker-group-name", label));
      }
      group.append(...options.map(createChoice));
      return group;
    }),
  );
  emptyNote.hidden = groups.length > 0;
  emptyNote.textContent = `Nothing matches “${searchBox.value.trim()}”. Try a city or state name.`;
}

function open(picker) {
  openPicker = picker;
  heading.textContent = picker.title;
  searchRow.hidden = !picker.hasSearch;
  searchBox.value = "";
  renderList();
  renderCount();
  dialog.showModal();
  list.scrollTop = 0;
}

/**
 * A filter that takes several choices, used like a menu: read or set `value`.
 * @param button the button that opens it
 * @param title the panel's heading
 * @param anyText what the button says when nothing is picked
 * @param hasSearch whether the panel has a search box, for long lists
 * @param changed runs when the player picks or clears something
 */
export function createFilterPicker({ button, title, anyText, hasSearch = false, changed }) {
  const picker = {
    title,
    anyText,
    hasSearch,
    groups: [],
    value: ANY,
    setValue(value) {
      picker.value = value;
      const picked = choicesOf(value);
      const names = picker.groups.flatMap(({ options }) => options).filter(({ id }) => picked.includes(id)).map(({ name }) => name);
      const { first, more } = shortSummary(names.length > 0 ? names : [anyText]);
      button.replaceChildren(createElement("span", "picker-first", first), createElement("span", "picker-more", more));
      // Read aloud in full.
      button.setAttribute("aria-label", `${button.dataset.label}: ${names.length > 0 ? names.join(", ") : anyText}`);
      button.classList.toggle("has-choice", names.length > 0);
    },
    pick(value) {
      picker.setValue(value);
      changed();
    },
    /** Replaces the choices, keeping what's picked if it's still there. Each is { id, name, count, code }. */
    setGroups(groups) {
      picker.groups = groups;
      const ids = new Set(groups.flatMap(({ options }) => options.map(({ id }) => id)));
      picker.setValue(valueOf(choicesOf(picker.value).filter((id) => ids.has(id))));
      if (openPicker !== picker || !dialog.open) return;
      // Fresh postings arrived while the panel was open.
      const focused = list.contains(document.activeElement) ? document.activeElement.value : null;
      renderList();
      if (focused) list.querySelector(`input[value="${CSS.escape(focused)}"]`)?.focus();
    },
  };
  button.addEventListener("click", () => open(picker));
  picker.setValue(ANY);
  return picker;
}

/** Wires up the panel. `count()` is how many internships fit the filters right now. */
export function setUpFilterPickers({ count }) {
  countMatches = count;
  searchBox.addEventListener("input", renderList);
  clearButton.addEventListener("click", () => {
    openPicker.pick(ANY);
    renderList();
    renderCount();
    // The button just turned itself off, so the keyboard needs somewhere to go.
    document.getElementById("picker-done").focus();
  });
  for (const id of ["picker-close", "picker-done"]) document.getElementById(id).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}
