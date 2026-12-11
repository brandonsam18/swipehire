// What an internship pays, read from the employer's own words: the title or the
// description. Wrong pay is worse than none, so anything unclear is left out: a
// number needs to say it's pay, and how often. Read ahead of time for every job
// by scripts/build-pay.mjs, which saves { per, low, high, quote } as `pay`.

// How pay can be given, with the most and least that's believable for an
// internship. The first kind a job mentions in this order is the one shown.
const KINDS = [
  { id: "hour", unit: "/hr", least: 7, most: 150 },
  { id: "month", unit: "/mo", least: 500, most: 30000 },
  { id: "week", unit: "/wk", least: 100, most: 7500 },
  { id: "year", unit: "/yr", least: 15000, most: 400000 },
  { id: "flat", unit: " stipend", least: 500, most: 60000 },
];
const kindById = (id) => KINDS.find((kind) => kind.id === id);

const NUMBER = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const PER = String.raw`(?:\s*(?:USD|\(USD\)))?\s*(?:\/|per|an?|each)?\s*(?:hourly|hour|hr|monthly|month|mo|weekly|week|wk|yearly|year|yr|annually|annum)\b\.?`;
// "$20", "$45.00/hr - $50.00/hr", "$6-8k/month", "$100,000 to $140,000".
const MONEY = new RegExp(
  String.raw`\$\s?(?<low>${NUMBER})(?:\s?(?<lowK>k\b))?\+?(?:(?:${PER})?(?:\s*(?:USD|\(USD\)))?\s*(?:-|–|—|to|and|up to)\s*(?:US)?\$?\s?(?<high>${NUMBER})(?:\s?(?<highK>k\b))?\+?)?`,
  "gi",
);
const UNITS = [
  ["hour", /^\(?(?:\/|per|an?|each)?\s*(?:hourly|hour|hr)s?\b/i],
  ["month", /^\(?(?:\/|per|an?|each)?\s*(?:monthly|month|mo)\b/i],
  ["week", /^\(?(?:\/|per|an?|each)?\s*(?:weekly|week|wk)\b/i],
  ["year", /^\(?(?:\/|per|an?|each)?\s*(?:yearly|year|yr|annually|annum|annual)\b/i],
  ["flat", /^(?:[\w-]+ ){0,2}stipend\b/i],
  // A day rate is nearly always travel money.
  ["other", /^(?:\/|per|an?|each)?\s*(?:daily|day|diem|shift|credit|semester|mile|person|employee|patient)\b/i],
];
const CURRENCY = /^\s*\(?(?:USD|US dollars)\)?\s*/i;
const NOT_US_DOLLARS = /^\s*\(?(?:CAD|CDN|AUD|SGD|HKD|NZD|MXN|Canadian)\b/i;
const NOT_US_BEFORE = /(?:^|[^A-Za-z])(?:(?:CAD|CDN|AUD|SGD|HKD|NZD|MXN)\s?|CA|C|AU|A|SG|S|HK|NZ|MX)$/;
const HUGE = /^\s?(?:[mbt]\b|mm\b|bn\b|mil\b|million|billion|trillion)/i;
// Words just before a number that make it pay, and how often, if they say.
const PAY_WORDS = /\b(?:pay|paid|pays|paying|salary|salaries|compensation|wages?|earn|earning|hourly|monthly rate|base rate|rate)\b/i;
const FLAT_WORDS = /\bstipend\b/i;
// Money that isn't what the internship pays.
const OTHER_MONEY = /\b(?:rais(?:ed|ing)|funding|valu(?:ed|ation)|revenue|invest(?:ed|ment|ors?)|assets|sales|savings?|budget|referr(?:al|ed|ing)|scholarships?|tuition|reimburse\w*|travel|relocation|housing|lodging|meals?|allowance|bonus(?:es)?|401k?|gift|grants?|awards?|average|overtime|insurance|fees?|fines?|full[- ]time (?:conversion|offer)|upon graduation|after graduation|differential|contract|donat\w+|cost)\b/i;
// The same, said after the number ("$1,500 a month rent stipend"). Extras that come
// with the pay ("$12,500 + housing") are fine, so it stops at "plus" or a comma.
const MONEY_AFTER = /^(?:(?!\bplus\b|\band\b)[^.;:$+,]){0,28}\b(?:bonus|scholarship|relocation|housing|rent|travel|meals?|lunch|food|learning|equipment|wellness|insurance|credits?|reimbursement|gift|referral|allowance|total|in (?:funding|revenue|assets|sales))\b/i;
// Greenhouse writes every official pay range this way, on a line of its own.
const OFFICIAL_RANGE = /^\$[\d,.]+\s?—\s?\$[\d,.]+ USD$/;

// A quote long enough to make sense of, without half the description.
const MAX_QUOTE = 180;
// How far before a number its words still count.
const WORDS_BEFORE = 110;
// How many characters after other money a pay word must come to start a new subject.
const CLEARLY_LATER = 22;
// How many times more one degree or city can plausibly pay than another.
const CLOSE_TO = 2;

const toNumber = (text, isThousands) => Number(text.replaceAll(",", "")) * (isThousands ? 1000 : 1);

// The words before a number, back to the start of its sentence.
function wordsBefore(line, index) {
  const before = line.slice(Math.max(0, index - WORDS_BEFORE), index);
  return before.split(/[.!?;•]\s+/).at(-1);
}

// How often a number with no unit of its own is paid: from the words before it,
// or from its size when only one answer makes sense ("Pay: $20", "Salary: $90,000").
function impliedKind(before, low) {
  // The last one mentioned is the nearest to the number.
  const [nearest] = [...before.matchAll(/\b(hourly|per hour|monthly|per month|weekly|per week|annual|annually|yearly|per year)\b/gi)].slice(-1);
  if (nearest) {
    const word = nearest[0].toLowerCase();
    const said = word.includes("hour") ? "hour" : word.includes("month") ? "month" : word.includes("week") ? "week" : "year";
    const { least, most } = kindById(said);
    if (low >= least && low <= most) return said;
  }
  if (FLAT_WORDS.test(before)) return "flat";
  if (low <= kindById("hour").most) return "hour";
  return low >= 20000 ? "year" : null;
}

// Whether the words before a number say it's something other than pay. A pay word
// closer to the number wins: "Department: Housing and Residence Life, Salary: $15".
function isOtherMoney(words) {
  const near = words.slice(-60);
  const last = (pattern) => [...near.matchAll(new RegExp(pattern.source, "gi"))].at(-1)?.index ?? -1;
  const other = last(OTHER_MONEY);
  return other >= 0 && last(PAY_WORDS) - other < CLEARLY_LATER;
}

/**
 * One amount of money in a line, as { per, low, high }, or null if it isn't clearly pay.
 * @param label the line above
 * @param previous pay found just before this, which a bare number carries on from:
 *   "$40.00 for undergraduates", then "$45.00 for Master's students"
 */
function readAmount(line, label, match, previous) {
  const { low: lowText, lowK, high: highText, highK } = match.groups;
  if (NOT_US_BEFORE.test(line.slice(0, match.index))) return null;
  const end = match.index + match[0].length;
  const rest = line.slice(end);
  // "$12,5000" is a typo, and there's no telling for what.
  if (/^\d/.test(rest) || HUGE.test(rest) || NOT_US_DOLLARS.test(rest)) return null;
  // Saved previews stop mid-sentence, so a number (or range) at the very end may be cut short.
  if (/^[\d.,]*\s*(?:-|–|—|to)?\s*\$?\s*(?:…|\.\.\.)/.test(rest)) return null;

  const ending = match[0].match(new RegExp(`(?:${PER})`, "i"))?.[0] ?? "";
  const after = rest.replace(CURRENCY, "").trimStart();
  if (NOT_US_DOLLARS.test(after.replace(/^\S+\s*/, ""))) return null;
  const unitText = UNITS.some(([, pattern]) => pattern.test(after)) ? after : ending.replace(CURRENCY, "").trimStart();
  const unit = UNITS.find(([, pattern]) => pattern.test(unitText))?.[0];
  if (unit === "other" || (unit !== "hour" && MONEY_AFTER.test(rest))) return null;

  const words = wordsBefore(line, match.index);
  const context = words.trim().length < 4 ? `${label} ${words}` : words;
  if (isOtherMoney(words)) return null;
  const saysPay = unit || PAY_WORDS.test(context) || FLAT_WORDS.test(context) || OFFICIAL_RANGE.test(line);
  if (!saysPay && !previous) return null;

  const isThousands = Boolean(lowK || (highK && Number(lowText) < 1000));
  const low = toNumber(lowText, isThousands);
  if (!saysPay && (low > previous.low * CLOSE_TO || low < previous.low / CLOSE_TO)) return null;
  const per = unit ?? (saysPay ? impliedKind(context, low) : previous.per);
  if (!per) return null;
  const { least, most } = kindById(per);
  const high = highText ? toNumber(highText, Boolean(highK)) : low;
  if (low < least || high > most || high < low) return null;
  return { per, low, high };
}

function trimQuote(text, index) {
  // Some previews have line breaks written out as "\n".
  const tidy = text.replaceAll("\\n", " ").replace(/\s+/g, " ").replace(/^[\s•*\-–—]+/, "").trim();
  if (tidy.length <= MAX_QUOTE) return tidy;
  const start = Math.max(0, Math.min(index - 80, text.length - MAX_QUOTE));
  const part = text.slice(start, start + MAX_QUOTE).replaceAll("\\n", " ").replace(/\s+/g, " ");
  // Whole words only.
  const whole = `${start > 0 ? part.replace(/^\S*\s/, "") : part}`.replace(start + MAX_QUOTE < text.length ? /\s\S*$/ : /$^/, "").trim();
  return `${start > 0 ? "…" : ""}${whole}${start + MAX_QUOTE < text.length && !whole.endsWith("…") ? "…" : ""}`;
}

const UNPAID_TITLE = /\bunpaid\b|\bfor credit only\b/i;
const UNPAID_TEXT = /\b(?:(?:is|are|as|be) (?:an? )?(?:\w+[- ]){0,2}unpaid\b(?! (?:leave|time|lunch|break|meal))|unpaid (?:\w+[- ]){0,2}(?:internships?|positions?|roles?|opportunity)\b|(?:internship|position|compensation|pay)\s?[:(–-]\s?unpaid\b)/i;
const MAYBE_PAID = /\bpaid (?:or|and|\/|&) ?unpaid|\bpaid\/unpaid|\bunpaid (?:or|and|\/) ?paid|\bnot (?:an )?unpaid/i;

/**
 * What a job says it pays, or null if it doesn't clearly say.
 * @returns { per: "hour", "month", "week", "year", "flat", or "none" for unpaid, low, high, quote }
 */
export function readPay(title, description = "") {
  const lines = [title, ...description.split("\n").map((line) => line.trim()).filter(Boolean)];
  const found = [];
  // The last pay found, and the line it was on.
  let last = null;
  for (const [number, line] of lines.entries()) {
    // "Pay range" is often a heading, with the numbers on the next line.
    const label = number > 1 ? lines[number - 1].slice(-WORDS_BEFORE) : "";
    for (const match of line.matchAll(MONEY)) {
      const amount = readAmount(line, label, match, last && number - last.number <= 1 ? last.amount : null);
      if (amount) last = { amount, number };
      if (amount) found.push({ ...amount, quote: trimQuote(line.length < 40 && label && label.length < 60 && !label.includes("$") ? `${label.replace(/[:\s]*$/, ":")} ${line.replace(/^[\s•*\-–—]+/, "")}` : line, match.index) });
    }
  }
  const unpaidLine = UNPAID_TITLE.test(title) ? title : lines.slice(1).find((line) => UNPAID_TEXT.test(line));
  if (unpaidLine && !MAYBE_PAID.test(unpaidLine)) {
    // Saying both means something more complicated than a tag can show.
    return found.length > 0 ? null : { per: "none", quote: trimQuote(unpaidLine, unpaidLine.search(/unpaid|for credit/i)) };
  }
  const kind = KINDS.find(({ id }) => found.some(({ per }) => per === id));
  if (!kind) return null;
  // Different pay by degree or city shows as one range.
  const amounts = found.filter(({ per }) => per === kind.id);
  const low = Math.min(...amounts.map((amount) => amount.low));
  const high = Math.max(...amounts.map((amount) => amount.high));
  // The quote has to show both ends of the range.
  const ends = [amounts.find((amount) => amount.low === low), amounts.find((amount) => amount.high === high)];
  if (ends[0].high === high) ends.pop();
  return { per: kind.id, low, high, quote: [...new Set(ends.map(({ quote }) => quote))].join(" … ") };
}

const amountText = (amount) => amount.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 });

/** "$50–55/hr", "$8,500/mo", "$4,100 stipend", or "Unpaid". */
export function payText({ per, low, high }) {
  if (per === "none") return "Unpaid";
  return `$${amountText(low)}${high > low ? `–${amountText(high)}` : ""}${kindById(per).unit}`;
}
