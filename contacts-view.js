// The Contacts panel (add, edit, and delete people) and the referral panel,
// which shows who the player knows at a posting's company, with a message to copy.
import { activity, saveActivity } from "./activity.js";
import { copyText } from "./answers-view.js";
import { MAX_LENGTHS, checkContact, contactsAt, knowText, referralMessage, sortedContacts, suggestCompanies } from "./contacts.js";

const dialog = document.getElementById("contacts-dialog");
const form = document.getElementById("contact-form");
const errorText = document.getElementById("contact-error");
const statusText = document.getElementById("contact-status");
const referralDialog = document.getElementById("referral-dialog");

let app = null;
// The contact being edited, or null when adding one.
let editingId = null;
// The posting the form was opened from, to go on to its message after adding someone.
let fromPosting = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createButton(text, className, label, onClick) {
  const button = createElement("button", className, text);
  button.type = "button";
  if (label) button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

// ---------- The Contacts panel ----------

function startForm(contact = null) {
  editingId = contact?.id ?? null;
  form.reset();
  errorText.textContent = "";
  for (const field of Object.keys(MAX_LENGTHS)) form.elements[field].value = contact?.[field] ?? "";
  document.getElementById("contact-submit").textContent = editingId ? "Save changes" : "Add contact";
  document.getElementById("contact-cancel").hidden = !editingId;
}

function removeContact({ id, name }) {
  if (!window.confirm(`Delete ${name} from your contacts? This can't be undone.`)) return;
  delete activity.contacts[id];
  saveActivity();
  if (editingId === id) startForm();
  statusText.textContent = `Deleted ${name}`;
  renderContacts();
}

function createContactRow(contact) {
  const { name, company, how } = contact;
  const row = createElement("li", "alert-row");
  const text = createElement("div", "alert-text contact-text");
  text.append(createElement("strong", "", name), createElement("span", "", [company, how].filter(Boolean).join(" · ")));
  const edit = createButton("Edit", "button button-secondary", `Edit ${name}`, () => {
    startForm(contact);
    statusText.textContent = "";
    form.scrollIntoView({ block: "nearest" });
    form.elements.name.focus();
  });
  row.append(text, edit, createButton("Delete", "button button-secondary", `Delete ${name}`, () => removeContact(contact)));
  return row;
}

function renderContacts() {
  const contacts = sortedContacts(activity.contacts);
  document.getElementById("contact-list").replaceChildren(...contacts.map(createContactRow));
  document.getElementById("contact-empty").hidden = contacts.length > 0;
}

function submit(event) {
  event.preventDefault();
  errorText.textContent = "";
  const { details, error, input } = checkContact(Object.fromEntries(new FormData(form)), activity.contacts, editingId);
  if (error) {
    // Shown right under the field it's about.
    form.elements[input].closest("label").append(errorText);
    errorText.textContent = error;
    form.elements[input].focus();
    return;
  }
  const id = editingId ?? crypto.randomUUID();
  const wasEditing = Boolean(editingId);
  activity.contacts[id] = { addedAt: new Date().toISOString(), ...activity.contacts[id], ...details };
  saveActivity();
  const posting = fromPosting;
  if (posting && !wasEditing && contactsAt(activity.contacts, posting.company_name).some((contact) => contact.id === id)) {
    dialog.close();
    openReferral(posting);
    return;
  }
  const openings = app.openRolesAt(details.company);
  const news = openings
    ? `${openings} open internship${openings === 1 ? "" : "s"} at ${details.company} right now.`
    : `SwipeHire has no open internships listed under “${details.company}” right now.`;
  statusText.textContent = `✓ Saved ${details.name}. ${news}`;
  startForm();
  renderContacts();
}

/** Opens the Contacts panel, ready to add someone at `posting`'s company if given. */
export function openContacts(posting = null) {
  fromPosting = posting;
  startForm();
  statusText.textContent = "";
  if (posting) form.elements.company.value = posting.company_name;
  renderContacts();
  dialog.showModal();
}

// ---------- The referral panel ----------

function createReferral(contact, posting) {
  const item = createElement("li", "answer-card");
  const message = createElement("textarea", "answer-text referral-message");
  message.rows = 9;
  message.value = referralMessage(contact, posting, { applied: posting.id in activity.applied, playerName: activity.answers.profile.name });
  message.setAttribute("aria-label", `Message to ${contact.name}`);
  const copyButton = createButton("Copy message", "button applied-button", `Copy the message to ${contact.name}`, async () => {
    const copied = await copyText(message.value);
    copyButton.textContent = copied ? "✓ Copied" : "Couldn't copy. Select the text instead.";
  });
  message.addEventListener("input", () => {
    copyButton.textContent = "Copy message";
  });
  const buttons = createElement("div", "answer-buttons");
  buttons.append(copyButton);
  item.append(createElement("strong", "contact-text", contact.name));
  if (contact.how) item.append(createElement("span", "answers-warning contact-text", contact.how));
  item.append(message, buttons);
  return item;
}

function openReferral(posting) {
  const people = contactsAt(activity.contacts, posting.company_name);
  document.getElementById("referral-heading").textContent = `👋 ${knowText(people)} here`;
  document.getElementById("referral-posting").textContent = `${posting.company_name} · ${posting.title}`;
  document.getElementById("referral-list").replaceChildren(...people.map((contact) => createReferral(contact, posting)));
  document.getElementById("referral-edit").onclick = () => {
    referralDialog.close();
    openContacts(posting);
  };
  referralDialog.showModal();
}

/**
 * A button for a posting at a company where the player knows someone, or null.
 * `beforeOpening` can close the panel it's in.
 */
export function createReferralButton(posting, beforeOpening = () => {}) {
  const people = contactsAt(activity.contacts, posting.company_name);
  if (people.length === 0) return null;
  return createButton(`👋 ${knowText(people)}`, "referral-button", `${knowText(people)} here. Ask for a referral`, () => {
    beforeOpening();
    openReferral(posting);
  });
}

/**
 * Wires up both panels. `openRolesAt(company)` counts open roles, `companyNames()`
 * lists the companies with postings, and `closed()` runs when Contacts closes, to redraw the cards.
 */
export function setUpContacts(appHooks) {
  app = appHooks;
  for (const [field, limit] of Object.entries(MAX_LENGTHS)) form.elements[field].maxLength = limit;
  form.addEventListener("submit", submit);
  form.elements.company.addEventListener("input", () => {
    const names = suggestCompanies(app.companyNames(), form.elements.company.value);
    document.getElementById("contact-companies").replaceChildren(...names.map((name) => new Option(name)));
  });
  document.getElementById("contact-cancel").addEventListener("click", () => startForm());
  document.getElementById("contacts-button").addEventListener("click", () => openContacts());
  dialog.addEventListener("close", () => app.closed());
  for (const [panel, closeId] of [[dialog, "contacts-close"], [referralDialog, "referral-close"]]) {
    document.getElementById(closeId).addEventListener("click", () => panel.close());
    panel.addEventListener("click", (event) => {
      if (event.target === panel) panel.close();
    });
  }
}
