// The practice duel panel: an intro, then for each question think, type an
// answer against the timer, and rate it, then the results.
import { activity, saveActivity } from "./activity.js";
import { bossFor } from "./bosses.js";
import { burstConfetti } from "./celebrate.js";
import { setTextWithCoins } from "./coin-icon.js";
import { ANSWER_SECONDS, DUEL_LENGTH, DUEL_REWARD, MAX_ANSWER_LENGTH, MIN_WORDS, RATINGS, duelHealth, isFullAnswer, pickQuestions, questionText, ratingById, withDuelDone, withRating } from "./duels.js";
import { dayKey } from "./game.js";

const TICK_MS = 200;
const HURRY_SECONDS = 10;

const dialog = document.getElementById("duel-dialog");
const bossIcon = document.getElementById("duel-boss-icon");
const stage = document.getElementById("duel-stage");

let onFinished = () => {};
// The duel on screen: { opponent, boss, questions, ratings, answers, finished }.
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
  dialog.classList.toggle("typing", Boolean(stage.querySelector(".duel-answer")));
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
    createElement("p", "duel-text", `${DUEL_LENGTH} interview questions, ${ANSWER_SECONDS / 60} minutes each. Type your answer, then rate it: better answers hit harder.`),
    createElement("p", "answers-warning", "Be honest: the reward is the same win or lose, and shaky questions come back next time. Your answers are saved, and only you can see them."),
    createButton("⚔️ Start duel", "button applied-button duel-main", showQuestion),
  );
}

function showQuestion() {
  showStep(
    createQuestion(),
    createElement("p", "duel-text", "Take a moment to think. The clock starts when you do."),
    createButton("✍️ Start typing", "button applied-button duel-main", showAnswering),
  );
}

// "1:05"
function clockText(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function showAnswering() {
  const answer = createElement("textarea", "answer-text duel-answer");
  answer.rows = 6;
  answer.maxLength = MAX_ANSWER_LENGTH;
  answer.placeholder = "Type your answer…";
  answer.setAttribute("aria-label", "Your answer");
  const clock = createElement("p", "duel-clock", clockText(ANSWER_SECONDS));
  clock.setAttribute("role", "timer");
  const bar = createElement("div", "duel-time");
  const fill = createElement("div", "duel-time-fill");
  bar.append(fill);
  showStep(createQuestion(), clock, bar, answer, createButton("Done", "button applied-button duel-main", () => showRating(answer.value, false)));
  // Focused during the tap, so phones open the keyboard.
  answer.focus();
  const endsAt = Date.now() + ANSWER_SECONDS * 1000;
  timer = setInterval(() => {
    const left = (endsAt - Date.now()) / 1000;
    if (left <= 0) {
      showRating(answer.value, true);
      return;
    }
    clock.textContent = clockText(Math.ceil(left));
    clock.classList.toggle("hurry", left <= HURRY_SECONDS);
    fill.style.width = `${(left / ANSWER_SECONDS) * 100}%`;
  }, TICK_MS);
}

function createWritten(label, text) {
  const box = createElement("div", "duel-written");
  box.append(createElement("p", "duel-count", label), createElement("p", "duel-written-text", text));
  return box;
}

function showRating(answer, timeIsUp) {
  const question = duel.questions[duel.ratings.length];
  const isFull = isFullAnswer(answer);
  const lastAnswer = question.isBack ? activity.duels.ratings[question.id].answer : "";
  const buttons = createElement("div", "duel-ratings");
  for (const { id, icon, name, damage } of RATINGS) {
    const button = createButton("", "button button-secondary duel-rating", () => rate(id, answer));
    button.disabled = !isFull && id !== "shaky";
    button.append(createElement("span", "duel-rating-icon", icon), createElement("span", "", name), createElement("span", "duel-rating-damage", `−${damage} ❤️`));
    buttons.append(button);
  }
  const heading = createElement("p", "duel-text duel-how", `${timeIsUp ? "⏰ Time's up! " : ""}${isFull ? "How did it go?" : `Under ${MIN_WORDS} words counts as Shaky.`}`);
  // Read out by screen readers, and keeps Enter from rating by accident.
  heading.tabIndex = -1;
  showStep(
    createQuestion(),
    ...(answer.trim() ? [createWritten("Your answer", answer.trim())] : []),
    ...(lastAnswer ? [createWritten("Last time", lastAnswer)] : []),
    createElement("p", "duel-tip", `💡 ${question.tip}`),
    heading,
    buttons,
  );
  heading.focus({ preventScroll: true });
}

function rate(ratingId, answer) {
  activity.duels = withRating(activity.duels, duel.questions[duel.ratings.length].id, ratingId, answer);
  duel.answers.push(answer.trim());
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
    const text = createElement("div", "duel-result-text");
    text.append(createElement("span", "", questionText(question, duel.opponent?.company)), createElement("span", "duel-written-text", duel.answers[index] || "No answer"));
    item.append(text, createElement("strong", "", `${icon} ${name}`));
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
  duel = { opponent, boss, questions: pickQuestions(activity.duels.ratings, opponent.fieldId), ratings: [], answers: [], finished: false };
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

// Closing in the middle of typing would lose the answer, so it asks first.
function mayClose() {
  const typed = stage.querySelector(".duel-answer")?.value.trim();
  return !typed || window.confirm("Leave this duel? The answer you're typing won't be saved.");
}

/** Wires up the panel. `finished()` runs once a finished duel's panel closes, to update XP and coins. */
export function setUpDuels({ finished }) {
  onFinished = finished;
  document.getElementById("duel-close").addEventListener("click", () => {
    if (mayClose()) dialog.close();
  });
  // The Escape key, or the back gesture on Android.
  dialog.addEventListener("cancel", (event) => {
    if (!mayClose()) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    // This arrives a moment after closing, when another duel may already be open.
    if (dialog.open) return;
    clearInterval(timer);
    if (duel?.finished) onFinished();
    duel = null;
  });
}
