// Draws Today's plan: the line near the top of the app, and the panel it opens.
import { eventType, formatEventTime } from "./application-details.js";
import { PLAN_SAVE_TARGET } from "./daily-plan.js";
import { PLAN_REWARD } from "./game.js";

const dialog = document.getElementById("plan-dialog");
const line = document.getElementById("plan-line");

let app = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function describeDate({ event, prep }, company) {
  const type = eventType(event.type);
  const when = formatEventTime(new Date(event.at));
  if (prep) return { icon: "🎯", title: `Prep for your ${type.name.toLowerCase()} with ${company}`, note: when };
  return { icon: type.icon, title: `${event.label || type.name} · ${company}`, note: when };
}

// What a row says: { icon, title, note }.
function describe(row) {
  if (row.kind === "save") {
    return { icon: "★", title: `Save ${PLAN_SAVE_TARGET} internships you like`, note: `${row.saves} of ${PLAN_SAVE_TARGET} saved today` };
  }
  const { company_name: company, title } = app.postingFor(row);
  if (row.kind === "date") return describeDate(row, company);
  if (row.kind === "follow-up") return { icon: "📨", title: `Follow up with ${company}`, note: title };
  return { icon: "✏️", title: `Apply to ${company}`, note: app.maySoonClose(row) ? `⏳ May close soon · ${title}` : title };
}

function createRow(row) {
  const { icon, title, note } = describe(row);
  const item = createElement("li", `plan-row${row.done ? " done" : ""}`);
  const open = createElement("button", "plan-open");
  open.type = "button";
  open.disabled = !app.canOpen(row);
  const text = createElement("span", "plan-text");
  text.append(createElement("span", "plan-title", title), createElement("span", "plan-note", note));
  open.append(createElement("span", "plan-icon", row.done ? "✅" : icon), text);
  if (row.done) open.append(createElement("span", "visually-hidden", "Done"));
  open.addEventListener("click", () => app.open(row));
  item.append(open);

  if (row.kind === "date" && (row.checked || !row.done)) {
    const doneText = row.boss ? "⚔️ I did it" : "✓ Done";
    const check = createElement("button", `button ${row.checked ? "button-secondary" : "applied-button"}`, row.checked ? "Undo" : doneText);
    check.type = "button";
    check.setAttribute("aria-label", `${row.checked ? "Undo" : "Done"}: ${title}`);
    check.addEventListener("click", () => (row.boss && !row.checked ? app.beatBoss(row) : app.checkDate(row, !row.checked)));
    item.append(check);
  }
  if (row.kind === "follow-up" && !row.done) item.append(app.createFollowUpButtons(row));
  return item;
}

/** Redraws the line and the panel. With an accepted offer, the line says the season is over; dates already set stay on it. */
export function renderPlan(rows, { acceptedCompany = null } = {}) {
  document.getElementById("plan-new-season").hidden = !acceptedCompany;
  if (acceptedCompany && rows.length === 0) {
    line.hidden = false;
    line.classList.add("done");
    line.textContent = `🎓 Season complete: you accepted ${acceptedCompany}!`;
    document.getElementById("plan-note").textContent = "Nothing to do. Swipe anytime if you want to keep looking, or change the offer's stage to start your hunt again.";
    document.getElementById("plan-list").replaceChildren();
    return;
  }
  const left = rows.filter((row) => !row.done).length;
  const things = `${left} ${left === 1 ? "thing" : "things"}`;
  line.hidden = false;
  line.classList.toggle("done", left === 0);
  if (acceptedCompany) line.textContent = `🎓 Season complete · ${left === 0 ? "all done today ✓" : `${things} left today`}`;
  else if (left === 0) line.textContent = "☀️ Today's plan: all done ✓";
  else line.textContent = left === rows.length ? `☀️ Today: ${things} to do` : `☀️ Today: ${things} left`;
  document.getElementById("plan-note").textContent =
    left === 0
      ? `All done! You earned +${PLAN_REWARD.xp} XP and ${PLAN_REWARD.coins} coins. A new plan comes tomorrow.`
      : `${rows.length - left} of ${rows.length} done. Finish them all today for +${PLAN_REWARD.xp} XP and ${PLAN_REWARD.coins} coins.`;
  document.getElementById("plan-list").replaceChildren(...rows.map(createRow));
}

/**
 * Wires up the line and panel. `postingFor(row)` names a row's company and role,
 * `canOpen(row)` and `open(row)` go to it, `maySoonClose(row)` flags saved postings,
 * `checkDate(row, checked)` checks off a date, `beatBoss(row)` finishes one that's a boss battle, and `createFollowUpButtons(row)`
 * makes the same buttons as the Follow up card.
 */
export function setUpPlan(appHooks) {
  app = appHooks;
  line.addEventListener("click", () => dialog.showModal());
  document.getElementById("plan-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}
