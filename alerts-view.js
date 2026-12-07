// Draws job alerts: the card on the main screen, or one line above the deck on
// phones (both only while something is new), and the panel that lists every alert, to look through or delete.
import { MAX_ALERTS, alertName } from "./alerts.js";

const dialog = document.getElementById("alerts-dialog");
const card = document.getElementById("alerts-card");

let app = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(text, className, label, onClick) {
  const element = createElement("button", className, text);
  element.type = "button";
  if (label) element.setAttribute("aria-label", label);
  element.addEventListener("click", onClick);
  return element;
}

function createCardItem({ alert, count }) {
  const name = alertName(alert.search);
  const item = createElement("li", "upcoming-row");
  const open = button("", "upcoming-item soon alert-item", `See ${count} new for ${name}`, () => app.open(alert));
  open.append(createElement("span", "upcoming-icon", "🔔"), createElement("span", "upcoming-what", name), createElement("span", "upcoming-when", `${count.toLocaleString()} new`));
  item.append(open);
  return item;
}

function createPanelItem({ alert, count }) {
  const name = alertName(alert.search);
  const item = createElement("li", "alert-row");
  const text = createElement("div", "alert-text");
  text.append(createElement("strong", "", name), createElement("span", "", count > 0 ? `${count.toLocaleString()} new` : "Nothing new yet"));
  item.append(text);
  if (count > 0) {
    item.append(button("See them", "button applied-button", `See ${count} new for ${name}`, () => {
      dialog.close();
      app.open(alert);
    }));
  }
  item.append(button("Delete", "button button-secondary", `Delete the alert for ${name}`, () => app.remove(alert)));
  return item;
}

// Phones get one line however many alerts have news; with several, it opens the panel to pick one.
function renderAlertLine(withNews) {
  const line = document.getElementById("alert-line");
  line.hidden = withNews.length === 0;
  if (line.hidden) return;
  const [{ alert, count }] = withNews;
  const onlyOne = withNews.length === 1;
  line.textContent = onlyOne ? `🔔 ${count.toLocaleString()} new for ${alertName(alert.search)}` : `🔔 ${withNews.length} of your alerts have new internships`;
  line.onclick = () => (onlyOne ? app.open(alert) : openAlerts());
}

/** Redraws the card, the phone line, the "Your alerts" button, and the panel. */
export function renderAlerts() {
  const alerts = app.alerts();
  const withNews = alerts.filter(({ count }) => count > 0);
  card.hidden = withNews.length === 0;
  document.getElementById("alerts-card-list").replaceChildren(...withNews.map(createCardItem));
  renderAlertLine(withNews);
  const manage = document.getElementById("alerts-manage");
  manage.hidden = alerts.length === 0;
  manage.textContent = `Your alerts (${alerts.length})`;
  document.getElementById("alerts-list").replaceChildren(...alerts.map(createPanelItem));
  document.getElementById("alerts-note").textContent =
    alerts.length === 0
      ? "No alerts yet. Set a search or filters, then tap 🔔 Alert me."
      : `Counts are what's been added since you last looked. You can keep up to ${MAX_ALERTS}.`;
}

export function openAlerts() {
  renderAlerts();
  dialog.showModal();
}

/**
 * Wires up the card and panel. `alerts()` lists { alert, count }, with how many
 * postings are new; `open(alert)` shows those; `remove(alert)` deletes it.
 */
export function setUpAlerts(appHooks) {
  app = appHooks;
  for (const id of ["alerts-manage", "alerts-card-manage"]) document.getElementById(id).addEventListener("click", openAlerts);
  document.getElementById("alerts-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}
