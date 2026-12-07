// The first-time walkthrough: a spotlight that dims the page except one part
// of the app, with a card explaining it. It starts on its own for new players
// and can be replayed from the "?" button in the top bar.

// Bump when steps are added, so players who saw an older tour get the new steps once.
export const TOUR_VERSION = 5;

// `addedIn` marks the tour version a step first appeared in (1 when left out).
export const TOUR_STEPS = [
  {
    targets: ["#deck"],
    title: "Swipe through internships",
    text: "Swipe right to save, up when you've applied, and left to pass. You can also use the buttons just below the cards or your arrow keys.",
  },
  {
    targets: [".toolbar"],
    title: "Find your kind of internship",
    text: "Search, or open Filters to pick your field, location, degree, and term for a deck that fits you.",
  },
  {
    targets: ["#sort-select", "#resume-button"],
    title: "See your best matches first",
    text: "Add your resume (paste it or upload a PDF), then sort by ⭐ Best matches to see the internships that fit your skills first.",
    addedIn: 2,
  },
  {
    targets: ["#alert-button"],
    title: "Catch new internships",
    text: "Set your search or filters, then tap 🔔 Alert me. When you open SwipeHire later, you'll see how many new ones fit.",
    addedIn: 4,
  },
  {
    targets: ["#plan-line"],
    title: "Start with today's plan",
    text: "Tap here for today's short list: interviews, a follow-up to send, and saved internships to apply to. Finish it for bonus XP.",
    addedIn: 5,
  },
  {
    // The card's contents, not the card: on wide screens the card stretches to match the column beside it.
    targets: ["#player-banner", ".player-main", ".player-stats"],
    title: "Level up as you apply",
    text: "Every application earns XP and coins. Level up, unlock trophies, and apply each day to keep your streak alive.",
  },
  {
    targets: [".weekly"],
    title: "Quests and weekly challenges",
    text: "Daily quests (just above) reset every night. Weekly challenges reset on Monday, and finishing all three earns that week's limited item.",
    addedIn: 2,
  },
  {
    targets: [".mode-switch"],
    title: "Track and review",
    text: "Browse lists every internship and tracks each application's stage, notes, and interview dates. Stats shows how your search is going.",
    addedIn: 2,
  },
  {
    targets: ["#browse-tab"],
    title: "Track ones you found elsewhere",
    text: "Applied on Handshake or LinkedIn? In Browse, tap + Add an internship. It earns XP and gets a stage, notes, and dates like any other.",
    addedIn: 4,
  },
  {
    targets: ["#browse-tab"],
    title: "Apply in time",
    text: "In Browse, Saved puts newer postings first under ⏳ Apply soon, since those close fastest.",
    addedIn: 3,
  },
  {
    targets: ["#browse-tab"],
    title: "Beat the interview boss",
    text: "In Browse, move an application to Online Assessment or Interview and a boss appears. Prep steps weaken it, and doing the interview beats it for XP and coins.",
    addedIn: 5,
  },
  {
    targets: ["#friends-tab"],
    title: "Bring your friends",
    text: "Log in and share your friend code to compare scores, race to a goal, and cheer each other on. Friends never see your applications, notes, or answers.",
    addedIn: 3,
  },
  {
    targets: ["#answers-button"],
    title: "Apply faster",
    text: "Save your details and common answers once, then copy them into any application, with {company} and {role} filled in for you.",
    addedIn: 2,
  },
  {
    targets: ["#shop-button"],
    title: "Shop and locker",
    text: "Spend coins on card skins, celebrations, banners, and themes. New items every day, plus a limited item each week. Open your loot chests here too.",
  },
];

/** The steps to show: all of them, or only the ones added after `seenVersion`. */
export function tourSteps(seenVersion = 0) {
  return TOUR_STEPS.filter((step) => (step.addedIn ?? 1) > seenVersion);
}

// Space around the highlighted area, and between it and the step card.
const SPOTLIGHT_PADDING = 8;
const CARD_GAP = 14;
const VIEWPORT_MARGIN = 16;
// How long to wait for smooth scrolling to bring a step into view.
const SCROLL_SETTLE_MS = 400;
// Steps scroll to just under the sticky top bar, leaving room for the card below them.
const SCROLL_TOP_OFFSET = 88;

let overlay = null;
let stepIndex = 0;
// The steps of the tour that's open, and whether it's the "What's new" version.
let steps = TOUR_STEPS;
let whatsNew = false;
let onClose = () => {};
let settleTimer = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/** The smallest rectangle around all of a step's targets that are on screen. */
function targetRect(step) {
  const rects = step.targets
    .map((selector) => document.querySelector(selector))
    .filter((element) => element && element.offsetParent !== null)
    .map((element) => element.getBoundingClientRect());
  if (rects.length === 0) return null;
  const left = Math.min(...rects.map((rect) => rect.left));
  const top = Math.min(...rects.map((rect) => rect.top));
  const right = Math.max(...rects.map((rect) => rect.right));
  const bottom = Math.max(...rects.map((rect) => rect.bottom));
  return { left, top, width: right - left, height: bottom - top, bottom };
}

// Puts the spotlight over the step's targets and the card below them (or
// above, if there's more room there), kept inside the screen.
function position() {
  if (!overlay) return;
  const spotlight = overlay.querySelector(".tour-spotlight");
  const card = overlay.querySelector(".tour-card");
  const rect = targetRect(steps[stepIndex]);
  if (!rect) {
    spotlight.hidden = true;
    card.style.left = `${(window.innerWidth - card.offsetWidth) / 2}px`;
    card.style.top = `${(window.innerHeight - card.offsetHeight) / 2}px`;
    return;
  }
  spotlight.hidden = false;
  spotlight.style.left = `${rect.left - SPOTLIGHT_PADDING}px`;
  spotlight.style.top = `${rect.top - SPOTLIGHT_PADDING}px`;
  spotlight.style.width = `${rect.width + SPOTLIGHT_PADDING * 2}px`;
  spotlight.style.height = `${rect.height + SPOTLIGHT_PADDING * 2}px`;

  const spaceBelow = window.innerHeight - rect.bottom;
  const spaceAbove = rect.top;
  const cardHeight = card.offsetHeight;
  let top =
    spaceBelow >= cardHeight + CARD_GAP + SPOTLIGHT_PADDING || spaceBelow >= spaceAbove
      ? rect.bottom + SPOTLIGHT_PADDING + CARD_GAP
      : rect.top - SPOTLIGHT_PADDING - CARD_GAP - cardHeight;
  top = Math.min(Math.max(top, VIEWPORT_MARGIN), window.innerHeight - cardHeight - VIEWPORT_MARGIN);
  const centeredLeft = rect.left + rect.width / 2 - card.offsetWidth / 2;
  const left = Math.min(Math.max(centeredLeft, VIEWPORT_MARGIN), window.innerWidth - card.offsetWidth - VIEWPORT_MARGIN);
  card.style.top = `${top}px`;
  card.style.left = `${left}px`;
}

function showStep(index) {
  stepIndex = index;
  const step = steps[index];
  const isLast = index === steps.length - 1;
  overlay.querySelector(".tour-count").textContent = `${whatsNew ? "What's new · " : ""}${index + 1} of ${steps.length}`;
  overlay.querySelector(".tour-title").textContent = step.title;
  overlay.querySelector(".tour-text").textContent = step.text;
  overlay.querySelector(".tour-back").disabled = index === 0;
  const nextButton = overlay.querySelector(".tour-next");
  nextButton.textContent = isLast ? (whatsNew ? "Got it" : "Start swiping") : "Next";

  // Bring the step into view, then place the spotlight once scrolling settles.
  // Measured from the visible targets only (a step's banner, say, may be hidden).
  const rect = targetRect(step);
  if (rect) {
    window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - SCROLL_TOP_OFFSET), behavior: "smooth" });
  }
  position();
  clearTimeout(settleTimer);
  settleTimer = setTimeout(position, SCROLL_SETTLE_MS);
  nextButton.focus({ preventScroll: true });
}

function closeTour() {
  if (!overlay) return;
  clearTimeout(settleTimer);
  window.removeEventListener("resize", position);
  window.removeEventListener("scroll", position, true);
  document.removeEventListener("keydown", handleKey, true);
  overlay.remove();
  overlay = null;
  document.body.classList.remove("tour-open");
  onClose();
}

function goTo(index) {
  if (index >= steps.length) closeTour();
  else if (index >= 0) showStep(index);
}

// Arrow keys and Enter move through the tour (and don't swipe cards behind it); Escape skips it.
function handleKey(event) {
  const actions = {
    Escape: () => closeTour(),
    ArrowRight: () => goTo(stepIndex + 1),
    Enter: () => goTo(stepIndex + 1),
    ArrowLeft: () => goTo(stepIndex - 1),
  };
  const action = actions[event.key];
  if (!action) return;
  event.preventDefault();
  event.stopPropagation();
  action();
}

function buildOverlay() {
  const root = createElement("div", "tour");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "tour-title");
  root.setAttribute("aria-describedby", "tour-text");

  const card = createElement("div", "tour-card");
  const header = createElement("div", "tour-header");
  const skipButton = createElement("button", "tour-skip", "Skip tour");
  skipButton.type = "button";
  skipButton.addEventListener("click", closeTour);
  header.append(createElement("span", "tour-count"), skipButton);

  const title = createElement("h2", "tour-title");
  title.id = "tour-title";
  const text = createElement("p", "tour-text");
  text.id = "tour-text";

  const buttons = createElement("div", "tour-buttons");
  const backButton = createElement("button", "button button-secondary tour-back", "Back");
  backButton.type = "button";
  backButton.addEventListener("click", () => goTo(stepIndex - 1));
  const nextButton = createElement("button", "button applied-button tour-next", "Next");
  nextButton.type = "button";
  nextButton.addEventListener("click", () => goTo(stepIndex + 1));
  buttons.append(backButton, nextButton);

  card.append(header, title, text, buttons);
  root.append(createElement("div", "tour-spotlight"), card);
  return root;
}

export function isTourOpen() {
  return overlay !== null;
}

/**
 * Starts the tour from its first step: every step, or with `seenVersion` only
 * the steps added since (a "What's new" tour). `closed()` runs when it's
 * finished or skipped, so the app can remember the player has seen it.
 */
export function startTour({ closed = () => {}, seenVersion = 0 } = {}) {
  if (overlay) return;
  steps = tourSteps(seenVersion);
  if (steps.length === 0) return;
  whatsNew = seenVersion > 0;
  onClose = closed;
  overlay = buildOverlay();
  document.body.append(overlay);
  document.body.classList.add("tour-open");
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, true);
  document.addEventListener("keydown", handleKey, true);
  showStep(0);
}
