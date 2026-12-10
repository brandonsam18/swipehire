// Puts the swipe deck first on phones: the tabs and Today's plan go right under
// the top bar, and the level, quests, and intro go below the deck. Wider screens
// keep the order in index.html. The sections really move, rather than only
// looking moved with CSS, so screen readers and the Tab key follow along.

// Matches the phone rules in styles.css.
const phoneScreen = window.matchMedia("(max-width: 640px)");

// Space between the top bar and the section scrolled to.
const JUMP_GAP = 12;

const main = document.querySelector("main");
const progressSection = document.getElementById("progress-section");
// Today's plan and the weekly goal, side by side.
const todayRow = document.getElementById("today-row");
const homeScreenCard = document.getElementById("home-screen-card");
const intro = document.querySelector(".intro");
const toolbar = document.getElementById("toolbar");
const tabs = document.querySelector(".mode-switch");

function arrange() {
  if (phoneScreen.matches) {
    main.prepend(tabs, todayRow, homeScreenCard);
    main.append(progressSection, intro);
  } else {
    main.prepend(intro, todayRow, homeScreenCard, progressSection);
    toolbar.after(tabs);
  }
}

function jumpToProgress() {
  // Measured each time, since the top bar is taller while it asks about an application.
  const topbarHeight = document.querySelector(".topbar").offsetHeight;
  const top = progressSection.getBoundingClientRect().top + window.scrollY - topbarHeight - JUMP_GAP;
  progressSection.focus({ preventScroll: true });
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
}

/** On phones, returns to the deck, e.g. after the tour ends down at the shop. */
export function backToDeckOnPhone() {
  if (phoneScreen.matches) window.scrollTo({ top: 0, behavior: "smooth" });
}

export function setUpPhoneLayout() {
  // Phones often reload a page they've set aside; start at the deck, not wherever it was scrolled to.
  if (phoneScreen.matches) history.scrollRestoration = "manual";
  arrange();
  phoneScreen.addEventListener("change", arrange);
  document.getElementById("level-button").addEventListener("click", jumpToProgress);
}
