// The practice duel panel: an intro, then for each question think, answer out
// loud against the timer, and rate it, then the results. Nothing is recorded.
import { activity, saveActivity } from "./activity.js";
import { bossFor } from "./bosses.js";
import { burstConfetti } from "./celebrate.js";
import { setTextWithCoins } from "./coin-icon.js";
import { ANSWER_SECONDS, DUEL_LENGTH, DUEL_REWARD, RATINGS, duelHealth, pickQuestions, questionText, ratingById, withDuelDone, withRating } from "./duels.js";
import { dayKey } from "./game.js";

const TICK_MS = 200;
const HURRY_SECONDS = 10;

const dialog = document.getElementById("duel-dialog");
const bossIcon = document.getElementById("duel-boss-icon");
const stage = document.getElementById("duel-stage");

let onFinished = () => {};
// The duel on screen: { opponent, boss, questions, ratings, finished }.
let duel = null;
let timer = null;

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

// Shows one step, with the main button ready for Enter or Space.
function showStep(...elements) {
  clearInterval(timer);
  stage.replaceChildren(...elements);
  dialog.scrollTop = 0;
  (stage.querySelector(".applied-button") ?? stage.querySelector("button")).focus({ preventScroll: true });
}

function showHealth(animation = "") {
  const health = duelHealth(duel.ratings);
  document.getElementById("duel-health-fill").style.width = `${health}%`;
  document.getElementById("duel-health-text").textContent = health === 0 ? "💥 Defeated!" : `❤️ ${health} / 100`;
  bossIcon.classList.remove("hit", "beaten");
  // Reading the size restarts an animation that's already playing.
  void bossIcon.offsetWidth;
  if (animation) bossIcon.classList.add(animation);
}

function createQuestion() {
  const question = duel.questions[duel.ratings.length];
  const box = createElement("div", "duel-question");
  const count = `Question ${duel.ratings.length + 1} of ${DUEL_LENGTH}${question.isBack ? " · 🔁 Back for a rematch" : ""}`;
  box.append(createElement("p", "duel-count", count), createElement("p", "duel-question-text", questionText(question, duel.opponent?.company)));
  return box;
}

function showIntro() {
  showStep(
    createElement("p", "duel-text", `${DUEL_LENGTH} interview questions, ${ANSWER_SECONDS} seconds each. Answer out loud, then rate yourself: better answers hit harder.`),
    createElement("p", "answers-warning", "SwipeHire doesn't listen or record. Be honest: the reward is the same win or lose, and shaky questions come back next time."),
    createButton("⚔️ Start duel", "button applied-button duel-main", showQuestion),
  );
}

function showQuestion() {
  showStep(
    createQuestion(),
    createElement("p", "duel-text", "Take a moment to think. The clock starts when you do."),
    createButton("🎤 Start answering", "button applied-button duel-main", showAnswering),
  );
}

function showAnswering() {
  const clock = createElement("p", "duel-clock", String(ANSWER_SECONDS));
  clock.setAttribute("role", "timer");
  const bar = createElement("div", "duel-time");
  const fill = createElement("div", "duel-time-fill");
  bar.append(fill);
  showStep(createQuestion(), clock, bar, createButton("Done answering", "button applied-button duel-main", () => showRating(false)));
  const endsAt = Date.now() + ANSWER_SECONDS * 1000;
  timer = setInterval(() => {
    const left = (endsAt - Date.now()) / 1000;
    if (left <= 0) {
      showRating(true);
      return;
    }
    clock.textContent = String(Math.ceil(left));
    clock.classList.toggle("hurry", left <= HURRY_SECONDS);
    fill.style.width = `${(left / ANSWER_SECONDS) * 100}%`;
  }, TICK_MS);
}

function showRating(timeIsUp) {
  const buttons = createElement("div", "duel-ratings");
  for (const { id, icon, name, damage } of RATINGS) {
    const button = createButton("", "button button-secondary duel-rating", () => rate(id));
    button.append(createElement("span", "duel-rating-icon", icon), createElement("span", "", name), createElement("span", "duel-rating-damage", `−${damage} ❤️`));
    buttons.append(button);
  }
  const heading = createElement("p", "duel-text duel-how", timeIsUp ? "⏰ Time's up! How did it go?" : "How did it go?");
  // Read out by screen readers, and keeps Enter from rating by accident.
  heading.tabIndex = -1;
  showStep(createQuestion(), createElement("p", "duel-tip", `💡 ${duel.questions[duel.ratings.length].tip}`), heading, buttons);
  heading.focus({ preventScroll: true });
}

function rate(ratingId) {
  activity.duels = withRating(activity.duels, duel.questions[duel.ratings.length].id, ratingId);
  duel.ratings.push(ratingId);
  if (duel.ratings.length < DUEL_LENGTH) {
    saveActivity();
    showHealth("hit");
    showQuestion();
  } else {
    showResults();
  }
}

function showResults() {
  const before = activity.duels.days.length;
  activity.duels = withDuelDone(activity.duels, dayKey(new Date()));
  saveActivity();
  duel.finished = true;
  const paid = activity.duels.days.length > before;
  const health = duelHealth(duel.ratings);
  const won = health === 0;
  showHealth(won ? "beaten" : "hit");

  const list = createElement("ul", "duel-results");
  duel.questions.forEach((question, index) => {
    const { icon, name } = ratingById(duel.ratings[index]);
    const item = createElement("li");
    item.append(createElement("span", "", questionText(question, duel.opponent?.company)), createElement("strong", "", `${icon} ${name}`));
    list.append(item);
  });
  const reward = createElement("p", "duel-text");
  setTextWithCoins(reward, paid ? `+${DUEL_REWARD.xp} XP · +${DUEL_REWARD.coins} 🪙` : "You already earned today's duel reward, so this one was pure practice.");
  const shaky = duel.ratings.filter((ratingId) => ratingId === "shaky").length;
  const buttons = createElement("div", "answer-buttons");
  const opponent = duel.opponent;
  buttons.append(
    createButton("Duel again", "button button-secondary", () => startDuel(opponent)),
    createButton("Done", "button applied-button", () => dialog.close()),
  );
  showStep(
    createElement("p", "duel-question-text", won ? "You won the duel!" : `The boss got away with ${health} health. Rematch?`),
    reward,
    list,
    ...(shaky ? [createElement("p", "answers-warning", `🔁 ${shaky === 1 ? "The shaky one comes" : `The ${shaky} shaky ones come`} back next time.`)] : []),
    buttons,
  );
  if (won) burstConfetti();
}

function startDuel(opponent) {
  if (duel?.finished) onFinished();
  const id = opponent.postingId ?? `practice ${Math.random()}`;
  const boss = bossFor(id, "interview", opponent.company);
  duel = { opponent, boss, questions: pickQuestions(activity.duels.ratings, opponent.fieldId), ratings: [], finished: false };
  bossIcon.textContent = boss.icon;
  document.getElementById("duel-boss-name").textContent = boss.name;
  showHealth();
  if (!dialog.open) dialog.showModal();
  showIntro();
}

/**
 * Opens a practice duel.
 * @param opponent { fieldId }, plus { postingId, company } to face an application's own boss
 */
export function openDuel(opponent) {
  duel = null;
  startDuel(opponent);
}

/** Wires up the panel. `finished()` runs once a finished duel's panel closes, to update XP and coins. */
export function setUpDuels({ finished }) {
  onFinished = finished;
  document.getElementById("duel-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    // This arrives a moment after closing, when another duel may already be open.
    if (dialog.open) return;
    clearInterval(timer);
    if (duel?.finished) onFinished();
    duel = null;
  });
}
