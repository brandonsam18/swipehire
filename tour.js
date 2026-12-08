// The walkthrough: a spotlight that dims the page except one part of the app,
// with a card explaining it. New players get a short tour of the basics, and
// each other feature explains itself with a one-time tip when they reach it
// (see tips.js). The "?" button in the top bar plays every step.

// `core` steps make up the short tour. `tip` says where a step's one-time tip
// goes, with `ready` for when it's useful (see readyTips) and `canWait` for ones
// that suggest something to try next. An `action` adds a button that opens something. Steps with neither are explained on the
// page itself. `addedIn` is the tour version a step first appeared in (1 when
// left out); players who took a long tour before get tips only for newer steps.
export const TOUR_STEPS = [
  {
    id: "swipe",
    core: true,
    targets: ["#deck"],
    title: "Swipe through internships",
    text: "Swipe right to save one for later, or left to pass. You can also use the buttons below the cards or your arrow keys.",
  },
  {
    id: "apply",
    core: true,
    targets: [".deck-controls"],
    title: "Apply to the ones you like",
    text: "Tap Apply ↗ on a card to open the real application. Once you've sent it, swipe up or tap ✓ to count it.",
  },
  {
    id: "level",
    core: true,
    // The card's contents, not the card: on wide screens the card stretches to match the column beside it.
    targets: ["#player-banner", ".player-main", ".player-stats"],
    title: "Level up as you apply",
    text: "Every application earns XP and coins. Apply each day to keep your streak alive.",
  },
  {
    id: "plan",
    core: true,
    targets: ["#plan-line"],
    title: "Start with today's plan",
    text: "Tap here for today's short list: interviews, a follow-up to send, and saved internships to apply to. Finish it for bonus XP.",
    addedIn: 5,
  },
  {
    id: "tabs",
    core: true,
    targets: [".mode-switch"],
    title: "Find your way around",
    text: "Discover is the swipe deck. Browse tracks your applications, Stats shows how it's going, and Friends is for racing them. Tap ? up top for the full tour.",
    addedIn: 2,
  },
  {
    id: "feedback",
    targets: ["#feedback-button"],
    title: "Tell us what you think",
    text: "Something confusing or missing? Tap 💬 Feedback and pick a face. It's anonymous.",
    addedIn: 7,
    tip: {
      targets: ["#feedback-button", ".mode-switch"],
      title: "What was confusing or missing?",
      text: "Tell us in a few seconds, and it'll help decide what gets fixed. It's anonymous.",
      action: { label: "💬 Tell us", opens: "#feedback-button" },
      canWait: true,
      ready: ({ view, swipes }) => view === "discover" && swipes >= 5,
    },
  },
  {
    id: "filters",
    targets: [".toolbar"],
    title: "Find your kind of internship",
    text: "Search, or open Filters to pick your field, location, degree, and term for a deck that fits you.",
    tip: { targets: ["#filters-toggle", ".toolbar"], canWait: true, ready: ({ view, swipes, isSearching }) => view === "discover" && swipes >= 5 && !isSearching },
  },
  {
    id: "matches",
    targets: ["#sort-select", "#resume-button"],
    title: "See your best matches first",
    text: "Add your resume (paste it or upload a PDF), then sort by ⭐ Best matches to see the internships that fit your skills first.",
    addedIn: 2,
    tip: { targets: ["#resume-button"], canWait: true, ready: ({ view, swipes, hasResume }) => view === "discover" && swipes >= 15 && !hasResume },
  },
  {
    id: "alerts",
    targets: ["#alert-button"],
    title: "Catch new internships",
    text: "Set your search or filters, then tap 🔔 Alert me. When you open SwipeHire later, you'll see how many new ones fit.",
    addedIn: 4,
    tip: {
      targets: ["#alert-button"],
      text: "Tap 🔔 Alert me to save this search. When you open SwipeHire later, you'll see how many new ones fit.",
      canWait: true,
      ready: ({ hasAlerts, isSearching }) => isSearching && !hasAlerts,
    },
  },
  {
    id: "weekly",
    targets: [".weekly"],
    title: "Quests and weekly challenges",
    text: "Daily quests (just above) reset every night. Weekly challenges reset on Monday, and finishing all three earns that week's limited item.",
    addedIn: 2,
    tip: {
      targets: [".weekly"],
      text: "Daily quests reset every night. Weekly challenges reset on Monday, and finishing all three earns that week's limited item.",
      canWait: true,
      ready: ({ applied }) => applied >= 2,
    },
  },
  {
    id: "own",
    targets: ["#browse-tab"],
    title: "Track ones you found elsewhere",
    text: "Applied on Handshake or LinkedIn? In Browse, tap + Add an internship. It earns XP and gets a stage, notes, and dates like any other.",
    addedIn: 4,
  },
  {
    id: "apply-soon",
    targets: ["#browse-tab"],
    title: "Apply in time",
    text: "In Browse, Saved puts newer postings first under ⏳ Apply soon, since those close fastest.",
    addedIn: 3,
  },
  {
    id: "boss",
    targets: ["#browse-tab"],
    title: "Beat the interview boss",
    text: "In Browse, move an application to Online Assessment or Interview and a boss appears. Prep steps weaken it, and doing the interview beats it for XP and coins.",
    addedIn: 5,
    tip: {
      targets: ["#boss-battle", ".fight-boss-button", "#bosses"],
      text: "This boss guards your interview or assessment. Check off prep steps in the application's details to weaken it, then tap I did it once you've done the real thing.",
    },
  },
  {
    id: "duel",
    targets: ["#duel-button"],
    title: "Practice with a duel",
    text: "A boss asks five interview questions. Answer out loud before time runs out, then rate yourself. Questions you struggle with come back next time.",
    addedIn: 8,
    tip: { targets: ["#duel-button"], canWait: true, ready: ({ applied }) => applied >= 3 },
  },
  {
    id: "recap",
    targets: [".mode-switch"],
    title: "Play your season recap",
    text: "In Stats, tap 🎬 My recap to see your season in a few quick cards and save it as a picture. It never shows company names.",
    addedIn: 6,
    tip: {
      targets: ["#recap-button"],
      text: "Tap here to see your season in a few quick cards and save it as a picture. It never shows company names.",
    },
  },
  {
    id: "friends",
    targets: ["#friends-tab"],
    title: "Bring your friends",
    text: "Log in and share your friend code to compare scores, race to a goal, and cheer each other on. Friends never see your applications, notes, or answers.",
    addedIn: 3,
    tip: { targets: ["#friends-tab"], ready: ({ view }) => view === "friends" },
  },
  {
    id: "answers",
    targets: ["#answers-button"],
    title: "Apply faster",
    text: "Save your details and common answers once, then copy them into any application, with {company} and {role} filled in for you.",
    addedIn: 2,
    tip: { targets: ["#answers-button"], canWait: true, ready: ({ applied }) => applied >= 1 },
  },
  {
    id: "shop",
    targets: ["#shop-button"],
    title: "Shop and locker",
    text: "Spend coins on card skins, celebrations, banners, and themes. New items every day, plus a limited item each week. Open your loot chests here too.",
    tip: { targets: [".shop-tabs"] },
  },
];

/** The steps new players start with. */
export const SHORT_TOUR = TOUR_STEPS.filter((step) => step.core);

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
// The steps of the tour that's open, and how many of them the player got to.
let steps = TOUR_STEPS;
let shownCount = 0;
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

/** Puts a card below the given area (or above, if there's more room there), kept inside the screen. */
export function placeCard(card, rect) {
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

// Puts the spotlight over the step's targets and the card beside it.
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
  placeCard(card, rect);
}

function showStep(index) {
  stepIndex = index;
  shownCount = Math.max(shownCount, index + 1);
  const step = steps[index];
  const isLast = index === steps.length - 1;
  overlay.querySelector(".tour-count").textContent = `${index + 1} of ${steps.length}`;
  overlay.querySelector(".tour-title").textContent = step.title;
  overlay.querySelector(".tour-text").textContent = step.text;
  overlay.querySelector(".tour-back").disabled = index === 0;
  const nextButton = overlay.querySelector(".tour-next");
  nextButton.textContent = isLast ? "Start swiping" : "Next";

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
  onClose(steps.slice(0, shownCount).map((step) => step.id));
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
 * Starts a tour of the given steps. `closed(shownIds)` runs when it's finished
 * or skipped, with the steps the player got to, so the app can remember them.
 */
export function startTour(tourSteps, closed) {
  if (overlay) return;
  steps = tourSteps;
  shownCount = 0;
  onClose = closed;
  overlay = buildOverlay();
  document.body.append(overlay);
  document.body.classList.add("tour-open");
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, true);
  document.addEventListener("keydown", handleKey, true);
  showStep(0);
}
