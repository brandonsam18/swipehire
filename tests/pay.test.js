// Wordings come from real listings, with the wrong readings found while building this.
import assert from "node:assert/strict";
import { test } from "node:test";
import { linkRepeats } from "../repeats.js";
import { editOffer, offerOf } from "../offers.js";
import { payText, readPay } from "../pay.js";
import { addPay } from "../scripts/build-pay.mjs";
import { advertisedSalary } from "../scripts/fetch-adzuna.mjs";

const read = (description, title = "Software Intern") => {
  const pay = readPay(title, description);
  return pay && payText(pay);
};

test("pay is read however the employer writes it", () => {
  const wordings = {
    "This position is paid at a rate of $20 per hour.": "$20/hr",
    "Hourly Pay: $35- $50": "$35–50/hr",
    "Pay range is $45.00/hr - $50.00/hr.": "$45–50/hr",
    "Call Center Optimization Salary Grade: NE20 ($17.50-$22.00 an hour depending on experience)": "$17.50–22/hr",
    "US Pay Range\n$17—$21 USD": "$17–21/hr",
    "$6-8k/month depending on seniority.": "$6,000–8,000/mo",
    "The monthly rate for this internship is $12,500 USD + housing stipend": "$12,500/mo",
    "Compensation: $640 per week plus housing based on availability": "$640/wk",
    "The annual base salary range is $130,000–$175,000 (USD), prorated.": "$130,000–175,000/yr",
    "Salary – $4,100 Stipend": "$4,100 stipend",
    "Department: Housing and Residence Life Advertised Salary: $15 Summary of Position": "$15/hr",
  };
  for (const [wording, expected] of Object.entries(wordings)) assert.equal(read(wording), expected, wording);
  assert.equal(read("", "Summer Legal Intern - (2027) - $26.00/hr."), "$26/hr");
});

test("money that isn't the internship's pay is never shown", () => {
  const others = [
    "We've raised $30M at a $300M valuation.",
    "With $8.1 billion in revenue for 2025",
    "$350/day for work-related travel",
    "a one-time $5,000 scholarship award",
    "plus $100k life insurance at no cost",
    "$1,500 a month rent stipend",
    "$1.5K monthly stipend for meals",
    "$1,000 stipend for learning and personal growth",
    "$500 per month credit for waiving medical benefits",
    "$100,000 USD total compensation for the 10-week program",
    "Extra $3 per hour on Sat/Sun",
    "Average income more than $180,000 and an entry level average compensation of $95,057",
    "you could earn $15,000 if your referred candidate is hired",
    "The hourly rate is CAD $24-26/hr",
    "Pay range: $55-70 CAD / hour",
    "Competitive compensation of $6000.00 Canadian dollars per month",
    "The monthly rate for this internship is $12,5000 USD",
    // A saved preview that stops partway through the number.
    "Pay: $1…",
    "Pay: $18.00 - …",
  ];
  for (const other of others) assert.equal(read(other), null, other);
});

test("different pay by degree shows as one range, with both ends quoted", () => {
  const pay = readPay("Intern", "Compensation\n• $40.00 for undergraduate students\n• $45.00 for Master’s students\nWe've raised $30M.");
  assert.equal(payText(pay), "$40–45/hr");
  assert.match(pay.quote, /\$40\.00 for undergraduate.*\$45\.00 for Master/);
});

test("unpaid needs to be said plainly", () => {
  assert.equal(read("", "Marketing Intern (UNPAID)"), "Unpaid");
  assert.equal(read("This internship is unpaid."), "Unpaid");
  for (const other of ["Benefits include unpaid time off.", "Interns may take unpaid leave.", "This may be a paid or unpaid internship."]) assert.equal(read(other), null, other);
  assert.equal(read("This is an unpaid internship, with a $500 per month stipend."), null, "saying both isn't clear");
});

test("each job board description is read once, until the rules change, and a page that's down is tried again", async () => {
  const lever = (id) => ({ id, title: "Intern", source: "Simplify", url: `https://jobs.lever.co/acme/${id}` });
  const open = [lever("pays"), lever("quiet"), lever("down"), { id: "adzuna-1", title: "Intern", source: "adzuna", url: "https://www.adzuna.com/1", pay: { per: "hour", low: 99, high: 99 } }, { id: "adzuna-2", title: "Intern", source: "adzuna", url: "" }];
  const asked = [];
  const fetchJson = async (url) => {
    asked.push(url.split("/").at(-1));
    if (url.endsWith("down")) throw new Error("HTTP 500");
    return { descriptionPlain: url.endsWith("pays") ? "Pay: $30 per hour" : "Come work with us." };
  };
  const previews = { "adzuna-2": "Pay Rate: $16.00 per hour." };
  const first = await addPay({ open, previous: null, previews, rules: "a", fetchJson });
  assert.deepEqual(open.map((posting) => posting.pay && payText(posting.pay)), ["$30/hr", undefined, undefined, undefined, "$16/hr"], "and old pay that's no longer listed goes");
  assert.equal(first.failed, 1);
  asked.length = 0;
  await addPay({ open, previous: first.file, previews, rules: "a", fetchJson });
  assert.deepEqual(asked, ["down"]);
  assert.equal(payText(open[0].pay), "$30/hr");
  asked.length = 0;
  await addPay({ open, previous: first.file, previews, rules: "b", fetchJson });
  assert.equal(asked.length, 3);
});

test("Adzuna's own guesses are never kept", () => {
  assert.equal(advertisedSalary({ salary_min: 41000, salary_max: 41000, salary_is_predicted: "1" }), null);
  assert.equal(advertisedSalary({ salary_is_predicted: "0" }), null);
  assert.equal(advertisedSalary({ salary_min: 41000 }), null, "not saying which it is counts as a guess");
  assert.deepEqual(advertisedSalary({ salary_min: 41000, salary_max: 45000, salary_is_predicted: "0" }), [41000, 45000]);
});

test("an offer starts with the listed pay, and what the player types wins", () => {
  const posting = { locations: [], pay: { per: "month", low: 6000, high: 6000 } };
  assert.deepEqual([offerOf({}, posting).paid, offerOf({}, posting).monthly], ["month", "6000"]);
  assert.equal(offerOf({ offer: { monthly: "7000" } }, posting).monthly, "7000");
  assert.equal(offerOf({ offer: { monthly: "" } }, posting).monthly, "", "clearing it stays cleared");
  const range = offerOf({ pay: { per: "hour", low: 20, high: 30 } }, undefined);
  assert.deepEqual([range.paid, range.pay], ["hour", undefined], "a range doesn't say what this offer pays");
  assert.equal(offerOf({}, { locations: [], pay: { per: "none" } }).pay, undefined);
  assert.equal(offerOf({ offer: { pay: "31" } }, posting).paid, "hour", "an hourly offer typed before this stays hourly");
  const application = {};
  editOffer(application, posting, "weeks", "10");
  const afterItCloses = offerOf(application, undefined);
  assert.deepEqual([afterItCloses.paid, afterItCloses.monthly, afterItCloses.weeks], ["month", "6000", "10"]);
});

test("a job on both lists shows its pay when only one of them says", () => {
  const job = (source, extra) => ({ source, company_name: "Acme", title: "Intern", locations: ["Chicago, IL"], roleKey: source, ...extra });
  const [simplify, adzuna] = [job("Simplify"), job("adzuna", { pay: { per: "hour", low: 20, high: 20 } })];
  assert.equal(linkRepeats([simplify, adzuna]), 1);
  assert.equal(payText(simplify.pay), "$20/hr");
});
