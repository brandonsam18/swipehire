// The weekly goal on screen: a 🎯 line beside Today's plan with a progress bar,
// and a dialog to pick or change the goal. The numbers come from goal.js.
import { GOAL_CHOICES, GOAL_REWARD, MAX_GOAL, MIN_GOAL, validGoal } from "./goal.js";

const line = document.getElementById("goal-line");
const lineText = document.getElementById("goal-line-text");
const fill = document.getElementById("goal-fill");
const dialog = document.getElementById("goal-dialog");
const note = document.getElementById("goal-note");
const choices = document.getElementById("goal-choices");
const form = document.getElementById("goal-form");
const ownInput = document.getElementById("goal-own");
const error = document.getElementById("goal-error");
const offButton = document.getElementById("goal-off");

let setGoal = () => {};
let current = null;

// Words left out on phones, so the line fits beside Today's plan.
function labelSpan(text) {
  return Object.assign(document.createElement("span"), { className: "goal-line-label", textContent: text });
}

function noteFor(goal) {
  const bonus = `+${GOAL_REWARD.xp} XP and ${GOAL_REWARD.coins} coins`;
  if (goal.target === null) return `Pick a number you can keep up. Each week you reach it earns ${bonus}.`;
  if (goal.hit) return `Goal reached this week: ${goal.count} of ${goal.target}! You earned ${bonus}. A new week starts Monday.`;
  const left = goal.target - goal.count;
  return `${goal.count} of ${goal.target} this week. ${left} more to earn ${bonus}.`;
}

function renderChoices(target) {
  choices.replaceChildren(
    ...GOAL_CHOICES.map((choice) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "goal-choice";
      button.textContent = String(choice);
      button.setAttribute("aria-pressed", String(choice === target));
      button.addEventListener("click", () => choose(choice));
      return button;
    }),
  );
}

function choose(target) {
  error.textContent = "";
  setGoal(target);
  dialog.close();
}

/** Redraws the line, and the dialog if it's open. `goal` comes from goalProgress in goal.js. */
export function renderGoal(goal) {
  current = goal;
  line.hidden = false;
  line.classList.toggle("unset", goal.target === null);
  line.classList.toggle("done", goal.hit);
  if (goal.target === null) {
    lineText.replaceChildren(document.createTextNode("🎯 Set "), labelSpan("a weekly "), document.createTextNode("goal"));
    line.setAttribute("aria-label", "Set a weekly goal");
    fill.style.width = "0%";
  } else {
    lineText.replaceChildren(
      document.createTextNode("🎯 "),
      labelSpan("This week: "),
      document.createTextNode(`${goal.count}/${goal.target}${goal.hit ? " ✓" : ""}`),
    );
    line.setAttribute("aria-label", `Weekly goal: ${goal.count} of ${goal.target} applications this week${goal.hit ? ", reached" : ""}. Change goal`);
    fill.style.width = `${Math.min(100, (goal.count / goal.target) * 100)}%`;
  }
  note.textContent = noteFor(goal);
  renderChoices(goal.target);
  offButton.hidden = goal.target === null;
}

/** Opens the dialog to pick or change the goal. */
export function openGoalDialog() {
  error.textContent = "";
  ownInput.value = current?.target && !GOAL_CHOICES.includes(current.target) ? String(current.target) : "";
  dialog.showModal();
}

/** Wires up the line and dialog. `onSet(target)` saves a new goal; null turns it off. */
export function setUpGoal(onSet) {
  setGoal = onSet;
  line.addEventListener("click", openGoalDialog);
  document.getElementById("goal-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const target = validGoal(ownInput.value.trim());
    if (target === null) {
      error.textContent = `Pick a whole number from ${MIN_GOAL} to ${MAX_GOAL}.`;
      ownInput.focus();
      return;
    }
    choose(target);
  });
  offButton.addEventListener("click", () => choose(null));
}
