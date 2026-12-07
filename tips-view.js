// Shows one-time tips: a small card next to a feature the first time the player
// reaches it. The page stays usable behind it, and only one shows at a time.
import { placeCard } from "./tour.js";

const CHECK_EVERY_MS = 700;
// Tips about what to try next wait this long after the app opens, the tour, or the last tip.
const QUIET_MS = 20000;

// The tip on screen: { card, target }.
let current = null;
// A tip has to be ready two checks in a row, so none flash by while scrolling.
let waitingId = null;
let quietSince = Date.now();

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

const middleOf = (rect) => [rect.left + rect.width / 2, rect.top + rect.height / 2];

// Whether the player can see the middle of it: not scrolled away, and not under
// a panel, the top bar, a message, or the tour.
function isInView(element) {
  return element.contains(document.elementFromPoint(...middleOf(element.getBoundingClientRect())));
}

// Whether an open tip still belongs. The tip itself may cover its target, so
// this only checks for scrolling away, changing tabs, and opening or closing panels.
function isStillThere(element) {
  const [x, y] = middleOf(element.getBoundingClientRect());
  const openDialog = [...document.querySelectorAll("dialog[open]")].at(-1) ?? null;
  return element.getClientRects().length > 0 && x > 0 && x < window.innerWidth && y > 0 && y < window.innerHeight && element.closest("dialog") === openDialog;
}

function findTarget(step) {
  return step.tip.targets.flatMap((selector) => [...document.querySelectorAll(selector)]).find((element) => element.getClientRects().length > 0 && isInView(element));
}

/** Holds off "try this next" tips for a little while. */
export function startQuietTime() {
  quietSince = Date.now();
}

function closeTip() {
  current?.card.remove();
  current = null;
  startQuietTime();
}

function updateCurrent() {
  if (!current) return;
  if (isStillThere(current.target)) placeCard(current.card, current.target.getBoundingClientRect());
  else closeTip();
}

function openTip(step, target) {
  const card = createElement("div", "tour-card tip-card", "");
  card.setAttribute("role", "status");
  const { action } = step.tip;
  const closeButton = createElement("button", `button ${action ? "button-secondary" : "applied-button"}`, action ? "Not now" : "Got it");
  closeButton.type = "button";
  closeButton.addEventListener("click", closeTip);
  const buttons = createElement("div", "tour-buttons", "");
  buttons.append(closeButton);
  if (action) {
    const actionButton = createElement("button", "button applied-button", action.label);
    actionButton.type = "button";
    actionButton.addEventListener("click", () => {
      closeTip();
      document.querySelector(action.opens).click();
    });
    buttons.append(actionButton);
  }
  card.append(createElement("p", "tour-count", "💡 Tip"), createElement("p", "tour-title", step.tip.title ?? step.title), createElement("p", "tour-text", step.tip.text ?? step.text), buttons);
  // Panels sit above the page, so a tip about something in one goes inside it.
  (target.closest("dialog") ?? document.body).append(card);
  current = { card, target };
  placeCard(card, target.getBoundingClientRect());
}

/**
 * Starts watching for tips to show.
 * @param readySteps returns the tips that make sense right now
 * @param shown called with a tip's id as soon as it shows, so it never comes back
 */
export function setUpTips({ readySteps, shown }) {
  setInterval(() => {
    if (current) {
      updateCurrent();
      return;
    }
    if (document.hidden || document.querySelector(".deck-card.dragging, .deck-card.flying")) return;
    const isQuiet = Date.now() - quietSince < QUIET_MS;
    for (const step of readySteps()) {
      if (isQuiet && step.tip.canWait) continue;
      const target = findTarget(step);
      if (!target) continue;
      if (waitingId !== step.id) {
        waitingId = step.id;
        return;
      }
      waitingId = null;
      openTip(step, target);
      shown(step.id);
      return;
    }
    waitingId = null;
  }, CHECK_EVERY_MS);
  window.addEventListener("scroll", updateCurrent, true);
  window.addEventListener("resize", updateCurrent);
}
