// Internship offers: what the player typed about each one, and comparing two.
// Saved on the application as `offer`, with every field as typed text. Only the
// player can see it: offers never go on the score card friends see.
import { currentStage } from "./game.js";

const DEFAULT_HOURS = "40";

export const OFFER_FIELDS = [
  { id: "pay", label: "Pay per hour ($)", max: 1000, placeholder: "32" },
  { id: "hours", label: "Hours a week", max: 168, placeholder: "40" },
  { id: "weeks", label: "Number of weeks", max: 104, placeholder: "12" },
  { id: "housing", label: "Total housing ($)", max: 1000000, placeholder: "3000" },
  { id: "location", label: "Location", type: "text", placeholder: "Chicago, IL" },
  { id: "start", label: "Start date", type: "date" },
  { id: "answerBy", label: "Answer by", type: "date" },
];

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

/** An application's offer, with the usual 40 hours and the posting's location (if it has just one) until the player changes them. */
export function offerOf(application, posting) {
  const location = posting?.locations?.length === 1 ? posting.locations[0] : "";
  return { hours: DEFAULT_HOURS, location, ...application.offer };
}

/** Whether the player typed anything about an offer. */
export function hasOfferDetails(application) {
  return Object.values(application?.offer ?? {}).some((value) => value.trim());
}

function offerNumbers(offer) {
  const numbers = OFFER_FIELDS.filter((field) => field.max).map(({ id, max }) => [id, readNumber(offer[id], max)]);
  return Object.fromEntries(numbers);
}

/** Pay for the whole internship before taxes, plus any housing money, or null until pay, hours, and weeks are filled in. */
export function totalPay(offer) {
  const { pay, hours, weeks, housing } = offerNumbers(offer);
  return pay === null || hours === null || weeks === null ? null : pay * hours * weeks + (housing ?? 0);
}

/** The total and how it's worked out, or what's still needed, as { amount, detail }. */
export function describeTotal(offer) {
  const total = totalPay(offer);
  const { pay, hours, weeks, housing } = offerNumbers(offer);
  if (total === null) {
    const missing = [pay === null && "pay", hours === null && "hours", weeks === null && "weeks"].filter(Boolean);
    return { amount: "", detail: `Add ${missing.join(" and ")} to see this` };
  }
  return { amount: dollars(total), detail: `${dollars(pay)} × ${hours} hours × ${weeks} weeks${housing ? ` + ${dollars(housing)} housing` : ""}` };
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
  return [
    {
      label: "Total pay",
      cells: offers.map(describeTotal).map(({ amount, detail }) => ({ text: amount, detail })),
      better: higher(offers.map(totalPay)),
    },
    moneyRow("Pay per hour", "pay"),
    moneyRow("Housing money", "housing"),
    numberRow("Hours a week", "hours"),
    numberRow("Weeks", "weeks"),
    row("Location", "location", (text) => text?.trim() ?? ""),
    row("Starts", "start", formatDate),
    row("Answer by", "answerBy", formatDate),
  ];
}

/** "Acme pays $2,400 more in total.", or null until both totals are known. */
export function payDifference(offers, names) {
  const totals = offers.map(totalPay);
  if (totals.includes(null)) return null;
  const better = higher(totals);
  return better === null ? "Both pay the same in total." : `${names[better]} pays ${dollars(Math.abs(totals[0] - totals[1]))} more in total.`;
}
