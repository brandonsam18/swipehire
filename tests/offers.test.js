import assert from "node:assert/strict";
import { test } from "node:test";
import { upcomingEvents } from "../application-details.js";
import { computeProgress } from "../game.js";
import { acceptedOffer, compareOffers, currentOffers, declineMessage, describeTotal, hasOfferDetails, offerFields, offerOf, payDifference, readNumber, totalPay, weeklyPay } from "../offers.js";

const ACORN = { pay: "30", hours: "40", weeks: "12", housing: "3,000", location: "Chicago, IL", start: "2027-05-24", answerBy: "2026-12-18" };
const BISCUIT = { pay: "$34.50", hours: "40", weeks: "10" };
const rowNamed = (rows, label) => rows.find((row) => row.label === label);

test("typed amounts can have $ and commas; anything else isn't a number", () => {
  assert.equal(readNumber("$3,000", 1000000), 3000);
  assert.equal(readNumber(" 34.50 ", 1000), 34.5);
  for (const text of ["", undefined, "30-35", "30/hr", "-5", "1e3", "."]) assert.equal(readNumber(text, 1000), null, String(text));
  assert.equal(readNumber("5000", 1000), null, "over the limit");
});

test("total pay is pay times hours times weeks, plus housing money", () => {
  assert.equal(totalPay(ACORN), 30 * 40 * 12 + 3000);
  assert.equal(totalPay(BISCUIT), 13800);
  assert.deepEqual(describeTotal(ACORN), { amount: "$17,400", detail: "$30 × 40 hours × 12 weeks + $3,000 housing" });
});

test("without pay, hours, or weeks there's no total, and it says what's missing", () => {
  assert.equal(totalPay({ pay: "30", hours: "40" }), null);
  assert.equal(describeTotal({ hours: "40" }).detail, "Add pay and weeks to see this");
});

const MONTHLY = { paid: "month", monthly: "6,000", hours: "40", weeks: "12" };
const FLAT = { paid: "flat", flat: "5000", hours: "40", housing: "1000" };

test("monthly pay counts a month as 52/12 weeks, and a flat amount is the total, plus housing", () => {
  assert.equal(totalPay(MONTHLY), 16615);
  assert.equal(describeTotal(MONTHLY).detail, "$6,000 a month for 12 weeks (about 2.8 months)");
  assert.equal(totalPay({ ...MONTHLY, weeks: "52" }), 72000, "a year is 12 months");
  assert.equal(totalPay(FLAT), 6000);
  assert.deepEqual(describeTotal(FLAT), { amount: "$6,000", detail: "$5,000 flat + $1,000 housing" });
  assert.equal(describeTotal({ paid: "month" }).detail, "Add pay and weeks to see this");
});

test("offers that pay differently are compared by total and by week", () => {
  assert.deepEqual([ACORN, MONTHLY, { ...FLAT, weeks: "10" }, FLAT].map(weeklyPay), [1200, 1385, 500, null]);
  const rows = compareOffers([ACORN, MONTHLY]);
  assert.equal(rows[0].better, 0);
  assert.equal(rowNamed(rows, "Pay per week").better, 1);
  assert.equal(payDifference([ACORN, MONTHLY], ["Acorn", "Moose"]), "Acorn pays about $785 more in total.");
  assert.equal(rowNamed(compareOffers([MONTHLY, FLAT]), "Hours a week"), undefined);
});

test("the form asks only for what each kind of pay needs", () => {
  const asks = (offer) => offerFields(offer).map((field) => field.id).filter((id) => ["pay", "monthly", "flat", "hours"].includes(id));
  assert.deepEqual([{}, MONTHLY, FLAT].map(asks), [["pay", "hours"], ["monthly"], ["flat"]]);
});

test("total pay comes first, and only higher money is marked", () => {
  const rows = compareOffers([ACORN, BISCUIT]);
  assert.equal(rows[0].label, "Total pay");
  assert.equal(rows[0].better, 0);
  assert.equal(rowNamed(rows, "Pay per week").better, 1);
  assert.equal(rowNamed(rows, "Housing money").better, null, "the other offer's housing isn't known");
  assert.equal(rowNamed(rows, "Weeks").better, null);
  assert.deepEqual(rowNamed(rows, "Starts").cells.map((cell) => cell.text), ["May 24, 2027", ""]);
});

test("the difference in total pay names the higher offer, or says they're equal", () => {
  assert.equal(payDifference([ACORN, BISCUIT], ["Acorn", "Biscuit"]), "Acorn pays $3,600 more in total.");
  assert.equal(payDifference([BISCUIT, BISCUIT], ["Acorn", "Biscuit"]), "Both pay the same in total.");
  assert.equal(payDifference([ACORN, {}], ["Acorn", "Biscuit"]), null);
});

test("hours and a single location are filled in until the player changes them", () => {
  assert.deepEqual(offerOf({}, { locations: ["Chicago, IL"] }), { paid: "hour", hours: "40", location: "Chicago, IL" });
  assert.equal(offerOf({}, { locations: ["Chicago, IL", "Remote"] }).location, "");
  assert.equal(offerOf({ offer: { location: "" } }, { locations: ["Chicago, IL"] }).location, "");
  assert.equal(hasOfferDetails({}), false);
  assert.equal(hasOfferDetails({ offer: { pay: " " } }), false);
  assert.equal(hasOfferDetails({ offer: { paid: "month" } }), false, "only how it pays was picked");
  assert.equal(hasOfferDetails({ offer: BISCUIT }), true);
});

test("only applications at the Offer stage now count as offers, newest first", () => {
  const offerAt = (day) => ({ stage: "offer", reached: { offer: day } });
  const applied = { older: offerAt("2026-12-01"), newer: offerAt("2026-12-05"), declined: { stage: "rejected", reached: { offer: "2026-12-06" } }, waiting: {} };
  assert.deepEqual(currentOffers(applied).map((offer) => offer.postingId), ["newer", "older"]);
});

test("an offer's answer-by date is in Upcoming through the end of that day", () => {
  const applied = { acorn: { stage: "offer", offer: ACORN }, over: { stage: "rejected", offer: ACORN }, undated: { stage: "offer", offer: BISCUIT } };
  const lastEvening = upcomingEvents(applied, new Date(2026, 11, 18, 22, 0));
  assert.deepEqual(lastEvening.map((item) => [item.postingId, item.event.type]), [["acorn", "answer-by"]]);
  assert.equal(upcomingEvents(applied, new Date(2026, 11, 19, 0, 5)).length, 0);
});

test("accepting an offer counts only while it's at the Offer stage", () => {
  const applied = { acorn: { stage: "offer", accepted: "2026-12-09T12:00:00.000Z" }, biscuit: { stage: "offer" } };
  assert.equal(acceptedOffer(applied).postingId, "acorn");
  assert.equal(acceptedOffer({ ...applied, acorn: { ...applied.acorn, stage: "rejected" } }), null);
  assert.equal(acceptedOffer({}), null);
});

test("accepting earns the private Hired! trophy, and taking it back takes the trophy away", () => {
  const hired = (applications) => computeProgress(applications, []).achievements.find((trophy) => trophy.id === "hired").unlocked;
  const offer = { at: "2026-12-01T12:00:00.000Z", stage: "offer", reached: { offer: "2026-12-05T12:00:00.000Z" } };
  assert.equal(hired([offer]), false);
  assert.equal(hired([{ ...offer, accepted: "2026-12-09T12:00:00.000Z" }]), true);
});

test("once an offer is accepted, no answer-by dates are left in Upcoming", () => {
  const applied = { acorn: { stage: "offer", offer: ACORN, accepted: "2026-12-09T12:00:00.000Z" }, biscuit: { stage: "offer", offer: { answerBy: "2026-12-20" } } };
  assert.equal(upcomingEvents(applied, new Date(2026, 11, 10)).length, 0);
});

test("the message turning an offer down names the company, the role, and the player", () => {
  const message = declineMessage({ company: "Biscuit Bank", role: "Accounting Intern", name: "Brandon Sam" });
  assert.match(message, /offer for the Accounting Intern position at Biscuit Bank/);
  assert.match(message, /Best,\nBrandon Sam$/);
  assert.match(declineMessage({ company: "A", role: "B", name: " " }), /\[Your name\]$/);
});
