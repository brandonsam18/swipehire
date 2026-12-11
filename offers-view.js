// Offers on screen: the Offer section in an application's Details panel, and
// the Compare offers panel with two offers side by side (see offers.js).
import { copyText } from "./answers-view.js";
import { acceptedOffer, compareOffers, currentOffers, describeTotal, editOffer, listedPay, offerFields, offerOf, payDifference, readNumber } from "./offers.js";
import { payText } from "./pay.js";

const SIDES = [0, 1];

const section = document.getElementById("details-offer");
const fields = document.getElementById("offer-fields");
const totalText = document.getElementById("offer-total");
const decision = document.getElementById("offer-decision");
const dialog = document.getElementById("compare-dialog");
const picks = document.getElementById("compare-picks");
const summary = document.getElementById("compare-summary");
const companyNames = document.getElementById("compare-names");
const rows = document.getElementById("compare-rows");

let app = null;
// The posting ids being compared.
let picked = [];

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// ---------- The Offer section in Details ----------

function renderTotal(offer) {
  const { amount, detail } = describeTotal(offer);
  totalText.replaceChildren(createElement("strong", "offer-total-amount", amount ? `Total pay: ${amount}` : "Total pay"), createElement("span", "", amount ? `${detail}, before taxes` : detail));
}

function createField(field, offer, save) {
  const label = createElement("label", "auth-field offer-field");
  if (field.options) {
    const select = createElement("select", "event-type");
    for (const option of field.options) select.append(new Option(option.name, option.id));
    select.value = offer[field.id];
    select.addEventListener("change", () => save(field.id, select.value));
    label.append(createElement("span", "", field.label), select);
    return label;
  }
  const input = createElement("input");
  input.type = field.type ?? "text";
  input.value = offer[field.id] ?? "";
  if (field.placeholder) input.placeholder = `Like ${field.placeholder}`;
  if (field.max) input.inputMode = "decimal";
  if (input.type === "text") input.maxLength = field.max ? 12 : 80;
  const problem = createElement("span", "auth-message");
  problem.setAttribute("aria-live", "polite");
  const check = () => {
    const isWrong = Boolean(field.max && input.value.trim() && readNumber(input.value, field.max) === null);
    problem.textContent = isWrong ? `Use one number, up to ${field.max.toLocaleString("en-US")}.` : "";
    input.setAttribute("aria-invalid", String(isWrong));
  };
  check();
  input.addEventListener("input", () => {
    check();
    save(field.id, input.value);
  });
  label.append(createElement("span", "", field.label), input, problem);
  return label;
}

function button(text, className, onClick) {
  const element = createElement("button", `button ${className}`, text);
  element.type = "button";
  element.addEventListener("click", onClick);
  return element;
}

function createCopyButton(text, getMessage, label) {
  const copy = button(text, "button-secondary", async () => {
    const copied = await copyText(getMessage());
    copy.textContent = copied ? "✓ Copied" : "Couldn't copy";
    setTimeout(() => {
      copy.textContent = text;
    }, 2000);
  });
  copy.setAttribute("aria-label", label);
  return copy;
}

// A message turning down an offer, which can be changed before copying.
function createDeclineBox(postingId) {
  const box = createElement("div", "offer-decline");
  const { company_name: company } = app.postingFor(postingId, app.applied()[postingId]);
  const message = createElement("textarea", "answer-text");
  message.rows = 8;
  message.value = app.declineMessageFor(postingId);
  message.setAttribute("aria-label", `Message turning down ${company}`);
  box.append(
    createElement("p", "offer-decision-title", "Turn this one down kindly"),
    createElement("p", "answers-warning", "Change anything you like, then copy it into an email to your recruiter."),
    message,
    createCopyButton("📋 Copy message", () => message.value, `Copy the message turning down ${company}`),
  );
  return box;
}

// Accepting this offer, or (once another is accepted) turning this one down.
function renderDecision(postingId, rerender) {
  const accepted = acceptedOffer(app.applied());
  const accept = (isAccepting) => {
    app.accept(postingId, isAccepting);
    rerender();
  };
  if (accepted?.postingId === postingId) {
    const others = currentOffers(app.applied()).filter((offer) => offer.postingId !== postingId);
    const done = createElement("div", "offer-accepted");
    done.append(
      createElement("p", "offer-decision-title", "🎓 You accepted this offer!"),
      button("Undo accepting", "button-secondary", () => accept(false)),
      button("🌱 Start a new season", "applied-button", app.startNewSeason),
    );
    const copies = others.map(({ postingId: otherId, application }) => {
      const { company_name: company } = app.postingFor(otherId, application);
      return createCopyButton(`📋 Message turning down ${company}`, () => app.declineMessageFor(otherId), `Copy a message turning down ${company}`);
    });
    decision.replaceChildren(done, ...(copies.length > 0 ? [createElement("p", "answers-warning", "Let your other offers know:"), ...copies] : []));
    return;
  }
  // Once another offer is accepted, turning this one down comes first.
  const acceptText = accepted ? "Accept this one instead" : "✅ I accepted this offer";
  const acceptButton = button(acceptText, accepted ? "button-secondary" : "applied-button", () => {
    if (accepted) {
      const { company_name: company } = app.postingFor(accepted.postingId, accepted.application);
      if (!window.confirm(`You accepted ${company}. Accept this one instead?`)) return;
    }
    accept(true);
  });
  decision.replaceChildren(...(accepted ? [createDeclineBox(postingId), acceptButton] : [acceptButton]));
}

/**
 * Fills in the Offer section, shown only while the application is at the Offer stage.
 * @param application returns the latest copy of the open application
 * @param changed runs after every edit
 */
export function renderOfferSection({ postingId, posting, application, changed }) {
  const offers = currentOffers(app.applied());
  section.hidden = !offers.some((offer) => offer.postingId === postingId);
  if (section.hidden) return;
  const save = (fieldId, value) => {
    const latest = application();
    editOffer(latest, posting, fieldId, value);
    renderTotal(offerOf(latest, posting));
    changed();
    // Each way of being paid asks for different things.
    if (fieldId === "paid") {
      renderFields();
      fields.querySelector("select").focus();
    }
  };
  const renderFields = () => {
    const offer = offerOf(application(), posting);
    fields.replaceChildren(...offerFields(offer).map((field) => createField(field, offer, save)));
  };
  renderFields();
  const listed = listedPay(application(), posting);
  const note = document.getElementById("offer-listed");
  note.hidden = !listed;
  if (listed) note.textContent = `💵 The listing said ${payText(listed)}. Change the pay if your offer is different.`;
  renderTotal(offerOf(application(), posting));
  renderDecision(postingId, () => renderOfferSection({ postingId, posting, application, changed }));
  const canCompare = offers.length > 1;
  document.getElementById("offer-compare-button").hidden = !canCompare;
  document.getElementById("offer-compare-hint").hidden = canCompare;
  document.getElementById("offer-compare-button").onclick = () => {
    app.closeDetails();
    openCompare(postingId);
  };
}

// ---------- Compare offers ----------

function createPick(side, offers) {
  const box = createElement("div", "compare-pick");
  const select = createElement("select", "event-type compare-select");
  select.setAttribute("aria-label", side === 0 ? "First offer" : "Second offer");
  for (const { postingId, application } of offers) {
    const { company_name: company, title } = app.postingFor(postingId, application);
    select.append(new Option(`${company} · ${title}`, postingId));
  }
  select.value = picked[side];
  select.addEventListener("change", () => {
    const before = picked[side];
    picked[side] = select.value;
    // Picking the other side's offer swaps the two.
    if (picked[0] === picked[1]) picked[1 - side] = before;
    renderCompare();
    picks.querySelectorAll("select")[side].focus();
  });
  const edit = createElement("button", "link-button", "Edit");
  edit.type = "button";
  edit.setAttribute("aria-label", `Edit the ${side === 0 ? "first" : "second"} offer`);
  edit.addEventListener("click", () => {
    dialog.close();
    app.openApplication(picked[side]);
  });
  box.append(select, edit);
  return box;
}

function createRow({ label, cells, better }, names) {
  const row = createElement("tr", "compare-row");
  const heading = createElement("th", "compare-label", label);
  heading.scope = "row";
  const boxes = cells.map(({ text, detail }, side) => {
    const isBetter = better === side;
    const cell = createElement("td", `compare-cell${isBetter ? " better" : ""}`);
    // Read aloud only: on screen, the name above the column says whose number this is.
    cell.append(createElement("span", "visually-hidden", `${names[side]}: `));
    if (text || !detail) cell.append(createElement("span", text ? "compare-value" : "compare-blank", text || "Not added"));
    if (isBetter) cell.append(createElement("span", "compare-badge", "✓ Higher"));
    if (detail) cell.append(createElement("span", "compare-detail", detail));
    return cell;
  });
  row.append(heading, ...boxes);
  return row;
}

function renderCompare() {
  const offers = currentOffers(app.applied());
  const chosen = picked.map((postingId) => {
    const application = app.applied()[postingId];
    const posting = app.postingFor(postingId, application);
    return { name: posting.company_name, title: posting.title, offer: offerOf(application, posting) };
  });
  const sameCompany = chosen[0].name === chosen[1].name;
  const names = chosen.map(({ name, title }) => (sameCompany ? `${name} (${title})` : name));
  const both = chosen.map(({ offer }) => offer);
  picks.replaceChildren(...SIDES.map((side) => createPick(side, offers)));
  summary.textContent = payDifference(both, names) ?? "Finish the pay for both offers to compare total pay.";
  companyNames.replaceChildren(...names.map((name) => createElement("th", "compare-name", name)));
  rows.replaceChildren(...compareOffers(both).map((row) => createRow(row, names)));
}

/** Opens Compare offers with the two newest, or the given one and the newest other. */
export function openCompare(firstId) {
  const ids = currentOffers(app.applied()).map((offer) => offer.postingId);
  const first = firstId ?? ids[0];
  picked = [first, ids.find((id) => id !== first)];
  renderCompare();
  dialog.showModal();
}

/**
 * Wires up offers. `applied()` returns the applications by posting id;
 * `postingFor(id, application)` the posting, even one that has left the data;
 * `openApplication(id)` and `closeDetails()` open and close the Details panel;
 * `accept(id, accepted)` accepts an offer or takes it back; `declineMessageFor(id)`
 * is a message turning that offer down; `startNewSeason()` starts next year's hunt.
 */
export function setUpOffers(appHooks) {
  app = appHooks;
  document.getElementById("compare-button").addEventListener("click", () => openCompare());
  for (const id of ["compare-close", "compare-done"]) document.getElementById(id).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}
