import assert from "node:assert/strict";
import { test } from "node:test";
import { upcomingEvents } from "../application-details.js";
import { compareOffers, currentOffers, describeTotal, hasOfferDetails, offerOf, payDifference, readNumber, totalPay } from "../offers.js";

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

test("total pay comes first, and only higher money is marked", () => {
  const rows = compareOffers([ACORN, BISCUIT]);
  assert.equal(rows[0].label, "Total pay");
  assert.equal(rows[0].better, 0);
  assert.equal(rowNamed(rows, "Pay per hour").better, 1);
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
  assert.deepEqual(offerOf({}, { locations: ["Chicago, IL"] }), { hours: "40", location: "Chicago, IL" });
  assert.equal(offerOf({}, { locations: ["Chicago, IL", "Remote"] }).location, "");
  assert.equal(offerOf({ offer: { location: "" } }, { locations: ["Chicago, IL"] }).location, "");
  assert.equal(hasOfferDetails({}), false);
  assert.equal(hasOfferDetails({ offer: { pay: " " } }), false);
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
