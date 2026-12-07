// Draws boss battles: the battle in an application's Details, the card of
// waiting bosses with the quests, and the wall of beaten ones with the trophies.
import { BOSS_REWARDS, activeBosses, beatenBosses, bossFor, bossHealth } from "./bosses.js";

const CARD_LIMIT = 3;
const battle = document.getElementById("boss-battle");
const battleIcon = document.getElementById("boss-icon");
const battleButton = document.getElementById("boss-button");

// What the battle showed last, to animate hits and the win but not simply opening it.
let shown = { key: null, health: null };

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function healthBar(health) {
  const bar = createElement("span", "boss-health");
  const fill = createElement("span", "boss-health-fill");
  fill.style.width = `${health}%`;
  bar.append(fill);
  return bar;
}

function animate(className) {
  battleIcon.classList.remove("hit", "beaten");
  // Reading the size restarts an animation that's already playing.
  void battleIcon.offsetWidth;
  battleIcon.classList.add(className);
}

/** Draws the battle for one application, or hides it if there's none. */
export function renderBattle(postingId, application, kind) {
  battle.hidden = !kind;
  if (!kind) return;
  const boss = bossFor(postingId, kind, application.company);
  const health = bossHealth(application, kind);
  const win = application.battles?.[kind];
  const reward = BOSS_REWARDS[kind];
  const event = kind === "interview" ? "interview" : "assessment";

  battle.classList.toggle("won", Boolean(win));
  battleIcon.textContent = boss.icon;
  document.getElementById("boss-name").textContent = boss.name;
  document.getElementById("boss-health-fill").style.width = `${health}%`;
  document.getElementById("boss-health-text").textContent = win ? "💥 Defeated!" : `❤️ ${health} / 100`;
  let text = `Each prep step is a hit. After the ${event}, tap “I did it” to win +${reward.xp} XP and ${reward.coins} coins. Do all the prep first for a loot chest too.`;
  if (win) text = `You won +${reward.xp} XP and ${reward.coins} coins${win.flawless ? ", plus a 🎁 loot chest for a flawless victory" : ""}.`;
  document.getElementById("boss-text").textContent = text;
  battleButton.textContent = win ? "Undo" : "⚔️ I did it";
  battleButton.classList.toggle("button-secondary", Boolean(win));
  battleButton.classList.toggle("applied-button", !win);

  const key = `${postingId} ${kind}`;
  battleIcon.classList.remove("hit", "beaten");
  if (shown.key === key && health < shown.health) animate(win ? "beaten" : "hit");
  shown = { key, health };
}

/**
 * Redraws the card of waiting bosses and the wall of beaten ones. `open(postingId)`
 * shows a battle; `companyOf(postingId)` names the company (old applications didn't save it).
 */
export function renderBosses(appliedPostings, { open, companyOf }) {
  const waiting = activeBosses(appliedPostings);
  document.getElementById("bosses").hidden = waiting.length === 0;
  document.getElementById("boss-count").textContent = waiting.length > CARD_LIMIT ? `${CARD_LIMIT} of ${waiting.length}` : "";
  document.getElementById("boss-list").replaceChildren(
    ...waiting.slice(0, CARD_LIMIT).map(({ postingId, application, kind }) => {
      const boss = bossFor(postingId, kind, companyOf(postingId));
      const health = bossHealth(application, kind);
      const item = createElement("li");
      const button = createElement("button", "upcoming-item boss-item");
      button.type = "button";
      const middle = createElement("span", "boss-item-text");
      middle.append(createElement("span", "boss-item-name", boss.name), healthBar(health));
      button.append(createElement("span", "upcoming-icon", boss.icon), middle, createElement("span", "upcoming-when", `❤️ ${health}`));
      button.addEventListener("click", () => open(postingId));
      item.append(button);
      return item;
    }),
  );

  const beaten = beatenBosses(appliedPostings);
  document.getElementById("boss-wall-count").textContent = beaten.length > 0 ? String(beaten.length) : "";
  const wall = document.getElementById("boss-wall");
  wall.replaceChildren(
    ...beaten.map(({ postingId, kind, at, flawless }) => {
      const boss = bossFor(postingId, kind, companyOf(postingId));
      const item = createElement("li", "trophy unlocked");
      const date = new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      item.append(
        createElement("span", "trophy-icon", boss.icon),
        createElement("span", "trophy-name", boss.name),
        createElement("span", "trophy-description", `${kind === "interview" ? "Interview" : "Online assessment"} · ${date}`),
        createElement("span", "trophy-reward", flawless ? "⭐ Flawless" : "Defeated"),
      );
      return item;
    }),
  );
  if (beaten.length === 0) wall.append(createElement("li", "locker-empty boss-wall-empty", "No bosses beaten yet. One appears when an application reaches an online assessment or interview."));
}

/** `toggle()` beats the boss on screen, or brings it back. */
export function setUpBattle(toggle) {
  battleButton.addEventListener("click", toggle);
}
