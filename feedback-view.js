// The feedback form anyone can send, and the page where the owner reads it.
import { deleteFeedback, isOwner, loadFeedback, sendFeedback } from "./feedback-api.js";
import { FACES, MAX_TEXT_LENGTH, buildFeedback, faceCounts } from "./feedback.js";

const formDialog = document.getElementById("feedback-dialog");
const form = document.getElementById("feedback-form");
const faceRow = document.getElementById("feedback-faces");
const textBox = document.getElementById("feedback-text");
const message = document.getElementById("feedback-message");
const sendButton = document.getElementById("feedback-send");
const thanks = document.getElementById("feedback-thanks");

const readDialog = document.getElementById("feedback-read-dialog");
const readButton = document.getElementById("feedback-read-button");
const readNote = document.getElementById("feedback-read-note");
const readList = document.getElementById("feedback-read-list");

let app = null;
let chosenFace = null;
let entries = [];

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// ---------- Sending ----------

function chooseFace(face) {
  chosenFace = face;
  for (const button of faceRow.children) button.setAttribute("aria-pressed", String(button.dataset.face === face));
  sendButton.disabled = face === null;
}

function openForm() {
  // A message that didn't send is still there; after a sent one, start fresh.
  if (form.hidden) {
    textBox.value = "";
    chooseFace(null);
  }
  form.hidden = false;
  thanks.hidden = true;
  message.textContent = "";
  formDialog.showModal();
}

async function submit(event) {
  event.preventDefault();
  const feedback = buildFeedback({ face: chosenFace, text: textBox.value, screenWidth: window.innerWidth, ...app.context() });
  if (!feedback) return;
  sendButton.disabled = true;
  message.textContent = "Sending…";
  try {
    await sendFeedback(feedback);
    form.hidden = true;
    thanks.hidden = false;
    document.getElementById("feedback-done").focus();
  } catch {
    message.textContent = "That didn't send. Check your connection and try again.";
    sendButton.disabled = false;
  }
}

// ---------- Reading (owner only) ----------

function createEntry(entry) {
  const item = createElement("li", "feedback-entry");
  const face = FACES.find(({ id }) => id === entry.face);
  const icon = createElement("span", "feedback-entry-face", face.emoji);
  icon.setAttribute("role", "img");
  icon.setAttribute("aria-label", face.label);
  const body = createElement("div", "feedback-entry-body");
  const when = entry.sentAt.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  body.append(
    createElement("p", entry.text ? "feedback-entry-text" : "feedback-entry-text feedback-entry-empty", entry.text || "No message"),
    createElement("p", "feedback-entry-info", `${when} · ${entry.device} · ${entry.view} tab · level ${entry.level}`),
  );
  const remove = createElement("button", "link-button", "Delete");
  remove.type = "button";
  remove.addEventListener("click", async () => {
    if (!window.confirm("Delete this feedback for good?")) return;
    remove.disabled = true;
    try {
      await deleteFeedback(entry.id);
      entries = entries.filter(({ id }) => id !== entry.id);
      renderEntries();
    } catch {
      remove.disabled = false;
      readNote.textContent = "Couldn't delete that. Check your connection and try again.";
    }
  });
  item.append(icon, body, remove);
  return item;
}

function renderEntries() {
  readNote.textContent = entries.length
    ? faceCounts(entries)
        .map(({ emoji, count }) => `${emoji} ${count}`)
        .join("   ")
    : "No feedback yet. Share your link and ask someone to try SwipeHire.";
  readList.replaceChildren(...entries.map(createEntry));
}

async function openReader() {
  readNote.textContent = "Loading…";
  readList.replaceChildren();
  readDialog.showModal();
  try {
    entries = await loadFeedback();
    renderEntries();
  } catch {
    readNote.textContent = "Couldn't load the feedback. Check your connection and open this again.";
  }
}

/** Shows the "Read feedback" button in the account panel if this account is an owner's. */
export async function showOwnerTools(uid) {
  readButton.hidden = true;
  try {
    const owner = await isOwner(uid);
    readButton.hidden = !(owner && app.currentUid() === uid);
  } catch {
    // Offline: the button shows up the next time the panel opens.
  }
}

/**
 * Wires up the form and the owner's page.
 * @param appHooks { context() → { view, level }, currentUid() }
 */
export function setUpFeedback(appHooks) {
  app = appHooks;
  textBox.maxLength = MAX_TEXT_LENGTH;
  for (const { id, emoji, label } of FACES) {
    const button = createElement("button", "feedback-face");
    button.type = "button";
    button.dataset.face = id;
    button.append(createElement("span", "feedback-face-emoji", emoji), createElement("span", "", label));
    button.addEventListener("click", () => chooseFace(id));
    faceRow.append(button);
  }
  chooseFace(null);
  form.addEventListener("submit", submit);
  document.getElementById("feedback-button").addEventListener("click", openForm);
  readButton.addEventListener("click", openReader);
  document.getElementById("feedback-done").addEventListener("click", () => formDialog.close());
  for (const [dialog, closeId] of [
    [formDialog, "feedback-close"],
    [readDialog, "feedback-read-close"],
  ]) {
    document.getElementById(closeId).addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
}
