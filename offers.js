// Internship offers: what the player typed about each one, and comparing two.
// Saved on the application as `offer`, with every field as typed text. Only the
// player can see it: offers never go on the score card friends see.
import { currentStage } from "./game.js";

const DEFAULT_HOURS = "40";
const WEEKS_PER_MONTH = 52 / 12;

// How an offer pays. `rate` is the field that holds the amount, so switching keeps
// what was typed for each kind, and `needs` is what the total is worked out from.
// Offers saved before there was a choice are hourly.
const PAY_KINDS = [
  { id: "hour", name: "By the hour", rate: "pay", unit: " an hour", needs: ["pay", "hours", "weeks"] },
  { id: "month", name: "By the month", rate: "monthly", unit: " a month", needs: ["monthly", "weeks"] },
  { id: "flat", name: "Flat amount", rate: "flat", unit: " flat", needs: ["flat"] },
];

// Fields with `paid` are only for offers that pay that way.
const OFFER_FIELDS = [
  { id: "paid", label: "Paid", options: PAY_KINDS },
  { id: "pay", label: "Pay per hour ($)", max: 1000, placeholder: "32", paid: "hour" },
  { id: "monthly", label: "Pay per month ($)", max: 100000, placeholder: "6000", paid: "month" },
  { id: "flat", label: "Flat amount ($)", max: 1000000, placeholder: "5000", paid: "flat" },
  { id: "hours", label: "Hours a week", max: 168, placeholder: "40", paid: "hour" },
  { id: "weeks", label: "Number of weeks", max: 104, placeholder: "12" },
  { id: "housing", label: "Total housing ($)", max: 1000000, placeholder: "3000" },
  { id: "location", label: "Location", type: "text", placeholder: "Chicago, IL" },
  { id: "start", label: "Start date", type: "date" },
  { id: "answerBy", label: "Answer by", type: "date" },
];

const payKind = (offer) => PAY_KINDS.find((kind) => kind.id === offer.paid) ?? PAY_KINDS[0];

/** The fields to ask about for an offer, given how it pays. */
export function offerFields(offer) {
  return OFFER_FIELDS.filter((field) => !field.paid || field.paid === payKind(offer).id);
}

const dollars = (amount) =>
  amount.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 });

function formatDate(day) {
  return day ? new Date(`${day}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
}

/** A typed number like "$1,500", or null if it's blank, not a number, or out of range. */
export function readNumber(text, max) {
  const digits = (text ?? "").replace(/[$,\s]/g, "");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(digits)) return null;
  const number = Number(digits);
  return number <= max ? number : null;
}

/** What the listing said an application pays (see pay.js), or null. */
export function listedPay(application, posting) {
  const pay = application?.pay ?? posting?.pay;
  return pay && pay.per !== "none" ? pay : null;
}

/** Changes one field of an offer. What it's counted on from the listing is kept too, in case the listing goes away. */
export function editOffer(application, posting, fieldId, value) {
  const { paid } = offerOf(application, posting);
  application.offer = { paid, ...application.offer, [fieldId]: value };
  const listed = listedPay(application, posting);
  if (listed) application.pay = { per: listed.per, low: listed.low, high: listed.high };
}

// The listed pay as offer fields. A range only says how it's paid, since the offer
// could be anywhere in it, and weekly or yearly pay has no field of its own.
function fromListing(pay) {
  const kind = PAY_KINDS.find(({ id }) => id === pay?.per);
  if (!kind) return {};
  return { paid: kind.id, ...(pay.low === pay.high ? { [kind.rate]: String(pay.low) } : {}) };
}

/** An application's offer, with the listed pay, the usual 40 hours, and the posting's location (if it has just one) until the player changes them. */
export function offerOf(application, posting) {
  const location = posting?.locations?.length === 1 ? posting.locations[0] : "";
  const typed = application.offer ?? {};
  // Offers typed before there was a choice are hourly, whatever the listing says.
  const listed = typed.pay && !typed.paid ? {} : fromListing(listedPay(application, posting));
  return { paid: PAY_KINDS[0].id, hours: DEFAULT_HOURS, location, ...listed, ...typed };
}

/** Whether the player typed anything about an offer, or accepted it. */
export function hasOfferDetails(application) {
  return Boolean(application?.accepted) || Object.entries(application?.offer ?? {}).some(([id, value]) => id !== "paid" && value.trim());
}

function offerNumbers(offer) {
  const numbers = OFFER_FIELDS.filter((field) => field.max).map(({ id, max }) => [id, readNumber(offer[id], max)]);
  return Object.fromEntries(numbers);
}

/** Pay for the whole internship before taxes, plus any housing money, to the dollar, or null until there's enough to work it out. */
export function totalPay(offer) {
  const { id, needs } = payKind(offer);
  const numbers = offerNumbers(offer);
  if (needs.some((field) => numbers[field] === null)) return null;
  const { pay, hours, weeks, monthly, flat, housing } = numbers;
  const earned = { hour: pay * hours * weeks, month: (monthly / WEEKS_PER_MONTH) * weeks, flat }[id];
  return Math.round(earned + (housing ?? 0));
}

/** Pay for one week without housing money, to the dollar, so offers that pay differently can be compared, or null. */
export function weeklyPay(offer) {
  const { pay, hours, weeks, monthly, flat } = offerNumbers(offer);
  const { id } = payKind(offer);
  if (id === "hour") return pay === null || hours === null ? null : Math.round(pay * hours);
  if (id === "month") return monthly === null ? null : Math.round(monthly / WEEKS_PER_MONTH);
  return flat === null || !weeks ? null : Math.round(flat / weeks);
}

// "$30 an hour", "$6,000 a month", or "$5,000 flat", or "" if it isn't filled in.
function describeRate(offer) {
  const { rate, unit } = payKind(offer);
  const amount = offerNumbers(offer)[rate];
  return amount === null ? "" : `${dollars(amount)}${unit}`;
}

/** The total and how it's worked out, or what's still needed, as { amount, detail }. */
export function describeTotal(offer) {
  const total = totalPay(offer);
  const { id, rate, needs } = payKind(offer);
  const numbers = offerNumbers(offer);
  if (total === null) {
    const missing = needs.filter((field) => numbers[field] === null).map((field) => (field === rate ? "pay" : field));
    return { amount: "", detail: `Add ${missing.join(" and ")} to see this` };
  }
  const { hours, weeks, housing } = numbers;
  const earned = {
    hour: `${dollars(numbers[rate])} × ${hours} hours × ${weeks} weeks`,
    month: `${describeRate(offer)} for ${weeks} weeks (about ${Number((weeks / WEEKS_PER_MONTH).toFixed(1))} months)`,
    flat: describeRate(offer),
  }[id];
  return { amount: dollars(total), detail: `${earned}${housing ? ` + ${dollars(housing)} housing` : ""}` };
}

/** Applications with an offer right now, newest offer first, as { postingId, application }. */
export function currentOffers(applied) {
  return Object.entries(applied)
    .filter(([, application]) => currentStage(application) === "offer")
    .map(([postingId, application]) => ({ postingId, application }))
    .sort((a, b) => new Date(b.application.reached?.offer ?? 0) - new Date(a.application.reached?.offer ?? 0));
}

// Which of two numbers is higher (0 or 1), or null if they're equal or one is missing.
function higher([first, second]) {
  if (first === null || second === null || first === second) return null;
  return first > second ? 0 : 1;
}

/**
 * Two offers side by side, total pay first. Only money has a better side: whether
 * a place, a start date, or more weeks is better is up to the player.
 * @returns rows of { label, cells: [{ text, detail }, …], better: 0, 1, or null }
 */
export function compareOffers(offers) {
  const numbers = offers.map(offerNumbers);
  const row = (label, id, format) => ({ label, cells: offers.map((offer, side) => ({ text: format(offer[id], numbers[side][id]) })), better: null });
  const moneyRow = (label, id) => ({ ...row(label, id, (_, number) => (number === null ? "" : dollars(number))), better: higher(numbers.map((side) => side[id])) });
  const numberRow = (label, id) => row(label, id, (_, number) => (number === null ? "" : String(number)));
  // Only hourly offers are asked about hours.
  const hourly = offers.map((offer) => payKind(offer).id === "hour");
  const hoursRow = numberRow("Hours a week", "hours");
  hoursRow.cells = hoursRow.cells.map((cell, side) => (hourly[side] ? cell : { text: "Not paid by the hour" }));
  return [
    {
      label: "Total pay",
      cells: offers.map(describeTotal).map(({ amount, detail }) => ({ text: amount, detail })),
      better: higher(offers.map(totalPay)),
    },
    {
      label: "Pay per week",
      cells: offers.map((offer) => {
        const weekly = weeklyPay(offer);
        return { text: weekly === null ? "" : dollars(weekly), detail: describeRate(offer) };
      }),
      better: higher(offers.map(weeklyPay)),
    },
    moneyRow("Housing money", "housing"),
    ...(hourly.includes(true) ? [hoursRow] : []),
    numberRow("Weeks", "weeks"),
    row("Location", "location", (text) => text?.trim() ?? ""),
    row("Starts", "start", formatDate),
    row("Answer by", "answerBy", formatDate),
  ];
}

/** "Acme pays $2,400 more in total.", or null until both totals are known. Monthly pay makes it "about". */
export function payDifference(offers, names) {
  const totals = offers.map(totalPay);
  if (totals.includes(null)) return null;
  const better = higher(totals);
  const about = offers.some((offer) => payKind(offer).id === "month") ? "about " : "";
  return better === null ? `Both pay ${about}the same in total.` : `${names[better]} pays ${about}${dollars(Math.abs(totals[0] - totals[1]))} more in total.`;
}

/** Whether this is the offer the player accepted. Moving it off the Offer stage takes that back too. */
export function isAcceptedOffer(application) {
  return Boolean(application?.accepted) && currentStage(application) === "offer";
}

/** The accepted offer as { postingId, application }, or null while the player is still looking. */
export function acceptedOffer(applied) {
  const found = Object.entries(applied).find(([, application]) => isAcceptedOffer(application));
  return found ? { postingId: found[0], application: found[1] } : null;
}

/** A polite message turning down an offer, ready to paste into an email. */
export function declineMessage({ company, role, name }) {
  return [
    "Hi,",
    `Thank you so much for the offer for the ${role} position at ${company}. After a lot of thought, I've decided to accept another offer, so I'm respectfully declining this one.`,
    "I really enjoyed getting to know the team, and I hope our paths cross again.",
    `Best,\n${name?.trim() || "[Your name]"}`,
  ].join("\n\n");
}
