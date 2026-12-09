// The ⚡ Apply session window: one saved job at a time, with Apply, Answers, and
// Skip, then "Did you finish?" before the next (see apply-session.js).
import { COMBO, MIN_SESSION_JOBS, comboCoins, sessionSummary } from "./apply-session.js";
import { setTextWithCoins } from "./coin-icon.js";

const dialog = document.getElementById("session-dialog");
const startButton = document.getElementById("session-start");
const startRow = document.getElementById("session-row");
const progressText = document.getElementById("session-progress");
const comboText = document.getElementById("session-combo");
const jobPane = document.getElementById("session-job");
const jobCard = document.getElementById("session-job-card");
const applyLink = document.getElementById("session-apply");
const askPane = document.getElementById("session-ask");
const askText = document.getElementById("session-ask-text");
const summaryPane = document.getElementById("session-summary");
const summaryText = document.getElementById("session-summary-text");
const stopButton = document.getElementById("session-stop");

let app = null;
let queue = [];
let index = 0;
let session = null;

const madeInSession = () => Object.values(app.applied()).filter((application) => application.session === session).length;

function show(pane) {
  for (const each of [jobPane, askPane, summaryPane]) each.hidden = each !== pane;
  stopButton.hidden = pane === summaryPane;
}

function renderCombo() {
  const count = madeInSession();
  const bonus = comboCoins(count);
  setTextWithCoins(
    comboText,
    count === 0 ? "" : `🔥 Combo ×${count}${bonus > 0 ? ` · +${bonus} bonus 🪙` : ` · bonus 🪙 from ${COMBO.startsAt} in a row`}`,
  );
}

function showJob() {
  if (index >= queue.length) {
    showSummary();
    return;
  }
  const posting = queue[index];
  progressText.textContent = `Job ${index + 1} of ${queue.length}`;
  jobCard.replaceChildren(app.createJobCard(posting));
  applyLink.href = posting.url;
  applyLink.setAttribute("aria-label", `Apply to ${posting.title} at ${posting.company_name} (opens in a new tab and tracks it as applied)`);
  renderCombo();
  show(jobPane);
}

function next() {
  index += 1;
  showJob();
}

function showSummary() {
  const { applied, xp, coins, minutes } = sessionSummary(Object.values(app.applied()), session, app.earned);
  progressText.textContent = "Session over";
  comboText.textContent = "";
  summaryText.replaceChildren(
    ...(applied === 0
      ? ["No applications this time. Your saved jobs are still in Saved."]
      : [
          `✅ ${applied} applied in ${minutes} minute${minutes === 1 ? "" : "s"}`,
          `+${xp} XP · +${coins} 🪙${comboCoins(applied) > 0 ? ` (with a ${comboCoins(applied)} 🪙 combo bonus)` : ""}`,
        ]
    ).map((text) => {
      const line = document.createElement("p");
      setTextWithCoins(line, text);
      return line;
    }),
  );
  show(summaryPane);
  if (applied > 0) app.celebrate();
}

function start() {
  queue = app.queue();
  if (queue.length === 0) return;
  index = 0;
  session = new Date().toISOString();
  showJob();
  dialog.showModal();
}

/** Shows the start button on Browse → Saved when there are enough saved jobs. */
export function renderSessionStart(onSavedTab) {
  const count = onSavedTab ? app.queue().length : 0;
  startRow.hidden = count < MIN_SESSION_JOBS;
  startButton.textContent = `⚡ Start an apply session · ${count} jobs`;
}

/**
 * Wires up the window. Hooks: queue() the saved jobs in order, createJobCard(posting),
 * apply(posting, session, event), takeBack(id), openAnswers(posting), applied() the
 * applications by id, earned(application) as { xp, coins }, and celebrate().
 */
export function setUpApplySession(hooks) {
  app = hooks;
  startButton.addEventListener("click", start);
  applyLink.addEventListener("click", (event) => {
    const posting = queue[index];
    app.apply(posting, session, event);
    askText.textContent = `Did you finish applying to ${posting.company_name}?`;
    renderCombo();
    show(askPane);
  });
  document.getElementById("session-answers").addEventListener("click", () => app.openAnswers(queue[index]));
  document.getElementById("session-skip").addEventListener("click", next);
  document.getElementById("session-yes").addEventListener("click", next);
  document.getElementById("session-no").addEventListener("click", () => {
    app.takeBack(queue[index].id);
    next();
  });
  stopButton.addEventListener("click", showSummary);
  document.getElementById("session-done").addEventListener("click", () => dialog.close());
  // Escape or ✕ part way through shows what the session earned first.
  dialog.addEventListener("cancel", (event) => {
    if (!summaryPane.hidden) return;
    event.preventDefault();
    showSummary();
  });
  document.getElementById("session-close").addEventListener("click", () => {
    if (summaryPane.hidden) showSummary();
    else dialog.close();
  });
}
