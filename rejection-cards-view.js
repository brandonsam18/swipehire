// The rejection cards panel: a card flipping over when an application is marked
// rejected or ghosted, and the album of every card.
import { ghostable } from "./nudges.js";
import { CARDS, RARITIES, cardById, collectedCards } from "./rejection-cards.js";

const GHOSTABLE_SHOWN = 5;

const dialog = document.getElementById("cards-dialog");
const content = document.getElementById("cards-content");

// Set by setUpRejectionCards().
let app = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createButton(text, className, onClick) {
  const button = createElement("button", className, text);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

const formatDate = (time) => new Date(time).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const companyOf = ({ postingId, application }) => app.companyFor(postingId, application);

function show(heading, ...elements) {
  document.getElementById("cards-heading").textContent = heading;
  content.replaceChildren(...elements);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function createCardFace(card, entry) {
  const face = createElement("div", `reject-card rarity-${card.rarity}`);
  const icon = createElement("span", "reject-card-icon", card.icon);
  icon.setAttribute("aria-hidden", "true");
  face.append(
    createElement("span", "reject-card-rarity", RARITIES[card.rarity]),
    icon,
    createElement("h3", "reject-card-name", card.name),
    createElement("p", "reject-card-line", card.line),
    createElement("p", "reject-card-company", `${companyOf(entry)} · ${formatDate(entry.at)}`),
  );
  return face;
}

function createSimilarButton(application) {
  const similar = app.similarTo(application);
  if (!similar) return [];
  const text = `See ${similar.count.toLocaleString()} similar internship${similar.count === 1 ? "" : "s"}`;
  return [createButton(text, "button applied-button", similar.open)];
}

/** Flips over the card an application just turned into. */
export function revealCard(postingId, note) {
  const entries = collectedCards(app.applied());
  const entry = entries.find((other) => other.postingId === postingId);
  if (!entry) return;
  const isNew = !entries.some((other) => other !== entry && other.card === entry.card);

  const flip = createElement("div", "card-flip");
  const back = createElement("div", "reject-card card-back", "🃏");
  back.setAttribute("aria-hidden", "true");
  flip.append(createCardFace(entry.card, entry), back);
  const buttons = createElement("div", "cards-buttons");
  buttons.append(...createSimilarButton(entry.application), createButton("🃏 See my album", "button button-secondary", openAlbum));
  show(isNew ? "New card!" : "Another one for the album", flip, createElement("p", "cards-note", note), buttons);
}

function showCard(cardId) {
  const entries = collectedCards(app.applied()).filter((entry) => entry.card.id === cardId);
  const buttons = createElement("div", "cards-buttons");
  buttons.append(...createSimilarButton(entries[0].application), createButton("← Album", "button button-secondary", openAlbum));
  const others = createElement("ul", "cards-others");
  others.append(...entries.slice(1).map((entry) => createElement("li", "", `Also from ${companyOf(entry)} · ${formatDate(entry.at)}`)));
  show("Your card", createCardFace(cardById(cardId), entries[0]), ...(entries.length > 1 ? [others] : []), buttons);
}

// Applications quiet long enough to call ghosted, with a button for each.
function createGhostableList() {
  const quiet = ghostable(app.applied());
  if (quiet.length === 0) return [];
  const section = createElement("section", "cards-quiet");
  section.append(createElement("h3", "cards-group-name", `👻 No news in 60+ days · ${quiet.length}`));
  const list = createElement("ul", "cards-quiet-list");
  for (const { postingId, application, daysQuiet } of quiet.slice(0, GHOSTABLE_SHOWN)) {
    const company = app.companyFor(postingId, application);
    const item = createElement("li", "cards-quiet-item");
    const button = createButton("Ghosted", "button button-secondary", () => app.markGhosted(postingId));
    button.setAttribute("aria-label", `Mark ${company} as ghosted`);
    item.append(createElement("span", "", `${company} · ${daysQuiet} days`), button);
    list.append(item);
  }
  section.append(list);
  return [section];
}

function createAlbumSlot(card, count) {
  const item = createElement("li");
  if (count === 0) {
    const empty = createElement("div", "card-slot missing");
    empty.append(createElement("span", "card-slot-icon", "?"), createElement("span", "card-slot-name", RARITIES[card.rarity]));
    item.append(empty);
    return item;
  }
  const button = createButton("", `card-slot rarity-${card.rarity}`, () => showCard(card.id));
  button.append(createElement("span", "card-slot-icon", card.icon), createElement("span", "card-slot-name", `${card.name}${count > 1 ? ` ×${count}` : ""}`));
  item.append(button);
  return item;
}

export function openAlbum() {
  const counts = new Map();
  for (const { card } of collectedCards(app.applied())) counts.set(card.id, (counts.get(card.id) ?? 0) + 1);
  const groups = [["rejected", "🌧️ Rejections"], ["ghosted", "👻 Ghosts"]].flatMap(([kind, name]) => {
    const grid = createElement("ul", "card-album");
    grid.append(...CARDS.filter((card) => card.kind === kind).map((card) => createAlbumSlot(card, counts.get(card.id) ?? 0)));
    return [createElement("h3", "cards-group-name", name), grid];
  });
  const intro = `${counts.size} of ${CARDS.length} collected. Every no becomes a card, and getting to an interview first makes it rare or better. Only you can see these.`;
  show("🃏 Rejection cards", createElement("p", "cards-note", intro), ...createGhostableList(), ...groups);
}

/** The Stats card that opens the album. */
export function createAlbumCard() {
  const collected = new Set(collectedCards(app.applied()).map(({ card }) => card.id)).size;
  const quiet = ghostable(app.applied()).length;
  const section = createElement("section", "stats-card");
  section.append(
    createElement("h2", "stats-card-title", "🃏 Rejection cards"),
    createElement("p", "stats-card-subtitle", `${collected} of ${CARDS.length} collected. Mark an application Rejected to flip one over.${quiet ? ` ${quiet} with no news in 60+ days can be marked ghosted.` : ""}`),
    createButton("Open album", "button button-secondary", openAlbum),
  );
  return section;
}

export function closeCards() {
  dialog.close();
}

/**
 * Wires up the panel.
 * @param callbacks `applied()` is the player's applications; `companyFor(postingId, application)`
 *   names the company; `similarTo(application)` is { count, open() } for similar open
 *   internships, or null; `markGhosted(postingId)` marks one, which reveals its card
 */
export function setUpRejectionCards(callbacks) {
  app = callbacks;
  document.getElementById("cards-close").addEventListener("click", closeCards);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeCards();
  });
}
