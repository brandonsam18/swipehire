// The Job details panel: everything SwipeHire knows about a posting, plus its
// description when one is available (a short Adzuna preview, or the full text
// from a Greenhouse, Lever, or Ashby job board), with Apply, Save, and Answers.
import { descriptionFromResponse, descriptionShard, liveDescriptionSource, shardFileName } from "./job-details.js";
import { payText, readPay } from "./pay.js";

const DESCRIPTIONS_URL = "https://raw.githubusercontent.com/brandonsam18/swipehire/main/data/descriptions";
const REQUEST_TIMEOUT_MS = 8000;

const dialog = document.getElementById("job-dialog");
const descriptionBox = document.getElementById("job-description");
const descriptionNote = document.getElementById("job-description-note");

// Loaded shards and descriptions are kept for the visit, so reopening is instant.
const shardCache = new Map();
const descriptionCache = new Map();
let helpers = null;
let currentPosting = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function adzunaDescription(posting) {
  const shard = descriptionShard(posting.id);
  if (!shardCache.has(shard)) {
    shardCache.set(shard, fetchJson(`${DESCRIPTIONS_URL}/${shardFileName(shard)}`).catch((error) => {
      shardCache.delete(shard);
      throw error;
    }));
  }
  return (await shardCache.get(shard))[posting.id] ?? "";
}

/**
 * The posting's description and where it came from: { text, source }, with
 * source "adzuna", "live", or "none". Throws if a source couldn't be reached.
 */
async function loadDescription(posting) {
  if (descriptionCache.has(posting.id)) return descriptionCache.get(posting.id);
  let result = { text: "", source: "none" };
  if (posting.source === "adzuna") {
    result = { text: await adzunaDescription(posting), source: "adzuna" };
  } else {
    const live = liveDescriptionSource(posting.url);
    if (live) result = { text: descriptionFromResponse(live, await fetchJson(live.url)), source: "live" };
  }
  descriptionCache.set(posting.id, result);
  return result;
}

// What it pays, in the employer's own words, so a wrong reading is easy to spot.
function renderPay(posting, pay) {
  const box = document.getElementById("job-pay");
  // An internship the player added has no listing to read.
  box.hidden = posting.source === "own";
  if (!pay) {
    box.replaceChildren(createElement("p", "job-pay-missing", "💵 Pay not listed"));
    return;
  }
  const lines = [createElement("p", "job-pay-amount", `💵 ${payText(pay)}`)];
  // The title is already at the top of the panel.
  if (pay.quote && pay.quote !== posting.title) lines.push(createElement("p", "job-pay-quote", `The listing says: “${pay.quote}”`));
  box.replaceChildren(...lines);
}

function showDescription(posting, { text, source }) {
  descriptionBox.textContent = text;
  descriptionBox.hidden = !text;
  // A posting too new to have been read ahead of time.
  if (text && !posting.pay) renderPay(posting, readPay(posting.title, text));
  if (!text) {
    const notes = {
      none: posting.source === "own" ? "You added this internship, so there's no description here." : `${posting.company_name}'s job site doesn't share descriptions with other apps. Tap Apply to read it there.`,
      adzuna: "There's no preview saved for this posting yet (newer postings have one). Tap Apply to read it on the company's site.",
      live: "No description was found for this posting. Tap Apply to read it on the company's site.",
    };
    descriptionNote.textContent = notes[source];
  } else {
    descriptionNote.textContent =
      source === "adzuna"
        ? "A short preview from Adzuna. Tap Apply for the full description."
        : `From ${posting.company_name}'s job board.`;
  }
}

async function renderDescription(posting) {
  descriptionBox.hidden = true;
  descriptionNote.textContent = "Loading the description…";
  try {
    const result = await loadDescription(posting);
    if (currentPosting === posting) showDescription(posting, result);
  } catch {
    if (currentPosting !== posting) return;
    descriptionNote.textContent = "Couldn't load the description. Check your connection, or tap Apply to read it on the company's site.";
  }
}

function renderActions(posting) {
  const actions = document.getElementById("job-actions");
  const saveButton = createElement("button", "button button-secondary", helpers.isSaved(posting) ? "★ Saved" : "☆ Save");
  saveButton.type = "button";
  saveButton.addEventListener("click", () => {
    helpers.toggleSaved(posting);
    renderActions(posting);
  });
  const answersButton = createElement("button", "button button-secondary", "📋 Answers");
  answersButton.type = "button";
  answersButton.addEventListener("click", () => {
    dialog.close();
    helpers.openAnswers(posting);
  });
  // An internship the player added may have no link, and Edit is where it's deleted.
  const buttons = posting.source === "own" ? [helpers.createEditButton(posting, () => dialog.close()), answersButton] : [saveButton, answersButton];
  if (!posting.active) buttons.unshift(createElement("span", "button button-secondary closed-label", "Posting closed"));
  else if (posting.url) buttons.unshift(helpers.createApplyLink(posting, "button applied-button"));
  actions.replaceChildren(...buttons);
}

// Hiding the company, or showing it again from one of its saved or applied internships.
function renderHideCompany(posting) {
  const row = document.getElementById("job-hide");
  row.hidden = posting.source === "own";
  if (row.hidden) return;
  const isHidden = helpers.isCompanyHidden(posting);
  const button = createElement("button", "link-button", isHidden ? "👁️ Show this company again" : "🚫 Hide this company");
  button.type = "button";
  button.addEventListener("click", () => {
    // Closed first, since the message would be behind the panel.
    dialog.close();
    if (isHidden) helpers.showCompany(posting.company_name);
    else helpers.hideCompany(posting.company_name);
  });
  const note = isHidden ? `You've hidden ${posting.company_name}.` : `Don't want to see ${posting.company_name}?`;
  row.replaceChildren(createElement("span", "", note), button);
}

// Who the player knows at the company, or a way to add someone.
function renderJobContacts(posting) {
  const close = () => dialog.close();
  const addButton = createElement("button", "link-button", "👋 Know someone here?");
  addButton.type = "button";
  addButton.addEventListener("click", () => {
    close();
    helpers.openContacts(posting);
  });
  document.getElementById("job-contacts").replaceChildren(helpers.createReferralButton(posting, close) ?? addButton);
}

// When a role is open in several places, lists each opening with its own Apply link.
function renderOpenings(posting) {
  const openings = helpers.openingsOf(posting);
  const section = document.getElementById("job-openings");
  section.hidden = openings.length < 2;
  section.open = false;
  document.getElementById("job-openings-count").textContent = `See all ${openings.length} openings for this role`;
  const where = (opening) => opening.locations.join(" · ") || "Location not listed";
  document.getElementById("job-openings-list").replaceChildren(
    ...[...openings]
      .sort((a, b) => where(a).localeCompare(where(b)))
      .map((opening) => {
        const item = createElement("li", "job-opening");
        const apply = helpers.createApplyLink(opening, "button button-secondary");
        apply.setAttribute("aria-label", `${apply.getAttribute("aria-label")}: ${where(opening)}`);
        item.append(createElement("span", "", where(opening)), apply);
        return item;
      }),
  );
}

/** Opens the Job details panel for a posting. */
export function openJobDetails(posting) {
  currentPosting = posting;
  document.getElementById("job-company").textContent = posting.company_name;
  document.getElementById("job-title").textContent = posting.title;
  document.getElementById("job-tags").replaceChildren(helpers.createTags(posting));
  // "Posted today" / "Posted yesterday", but dates keep their capital: "Posted Apr 13".
  const age = helpers.formatPostedAge(posting);
  document.getElementById("job-posted").textContent = `${posting.source === "own" ? "Added" : "Posted"} ${/^(Today|Yesterday)$/.test(age) ? age.toLowerCase() : age}`;
  renderPay(posting, posting.pay);
  renderJobContacts(posting);
  renderOpenings(posting);
  renderActions(posting);
  renderHideCompany(posting);
  dialog.showModal();
  renderDescription(posting);
}

/** A button that opens a posting's details, for cards and list items. */
export function createJobDetailsButton(posting, text = "ℹ️") {
  const button = createElement("button", "button button-secondary job-details-button", text);
  button.type = "button";
  button.title = "Job details";
  button.setAttribute("aria-label", `Job details for ${posting.title} at ${posting.company_name}`);
  button.addEventListener("click", () => openJobDetails(posting));
  return button;
}

/** Wires up the panel with the app's own pieces (tags, Apply link, saving, Answers). */
export function setUpJobDetails(appHelpers) {
  helpers = appHelpers;
  document.getElementById("job-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

