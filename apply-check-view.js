// Asks "Did you finish applying?" in the top bar when the player comes back
// after tapping Apply. Waiting questions are kept for this browser tab, so they
// survive phones reloading the page; closing the tab counts as ignoring them.
import { openChecks } from "./apply-check.js";

const STORAGE_KEY = "applyChecks";

const bar = document.getElementById("apply-check");
const question = document.getElementById("apply-check-question");
const role = document.getElementById("apply-check-role");

let app = null;
let checks = loadChecks();
// Whether the player has been away since tapping Apply, so it never asks before they've seen the job site.
let hasLeft = checks.length > 0;

function loadChecks() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function setChecks(nextChecks) {
  checks = nextChecks;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(checks));
  } catch {
    // Still asked, unless the page reloads first.
  }
}

/**
 * Shows the next question, or hides the bar when there's nothing to ask. Checks
 * are only dropped once answered: at startup this runs before the player's
 * applications load, when every one of them looks gone.
 */
export function renderApplyCheck() {
  const [next] = openChecks(checks, app.applied());
  bar.hidden = !hasLeft || !next;
  if (bar.hidden) return;
  const { company, title } = app.applied()[next.id];
  question.textContent = `Did you finish applying to ${company}?`;
  role.textContent = title;
}

/** Remembers to ask about an application that tapping Apply just marked. */
export function askAfterApplying(id, at) {
  if (bar.hidden) hasLeft = false;
  setChecks([...checks, { id, at }]);
}

/** Forgets every waiting question (another player logged in). */
export function clearApplyChecks() {
  setChecks([]);
  renderApplyCheck();
}

function handleReturn() {
  if (!hasLeft || document.visibilityState === "hidden") return;
  renderApplyCheck();
  if (!bar.hidden) app.beforeAsking();
}

function answer(finished) {
  const [{ id }, ...rest] = openChecks(checks, app.applied());
  setChecks(rest);
  if (!finished) app.notFinished(id);
  renderApplyCheck();
}

/**
 * Wires up the question. `applied()` returns the applications, `notFinished(id)`
 * takes one back, and `beforeAsking()` clears anything covering the top bar.
 */
export function setUpApplyCheck(appHooks) {
  app = appHooks;
  document.getElementById("apply-check-yes").addEventListener("click", () => answer(true));
  document.getElementById("apply-check-no").addEventListener("click", () => answer(false));
  // Job sites usually open in another tab, but can open in another window beside this one.
  window.addEventListener("blur", () => {
    hasLeft = true;
  });
  window.addEventListener("focus", handleReturn);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hasLeft = true;
    handleReturn();
  });
}
