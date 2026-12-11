// Opens SwipeHire for a check: made-up internships, no internet, and no accounts,
// so a check can't touch anyone's real progress or change when the real lists do.
import { test as base, expect } from "@playwright/test";
import { buildDemo } from "../demo-data.js";
import { itemById } from "../items.js";
import { isForSale } from "../shop.js";

export const THEME = itemById("ocean");

// Themes are only in the shop on some days, so the checks run on a day this one is.
function dayWithTheme() {
  const day = new Date(2026, 11, 9, 12);
  while (!isForSale(THEME.id, day)) day.setDate(day.getDate() + 1);
  return day;
}
export const NOW = dayWithTheme();

const posting = (id, company, title, category, daysOld) => ({
  id,
  company_name: company,
  title,
  category,
  active: true,
  source: "Simplify",
  url: `https://example.com/${id}`,
  locations: ["Chicago, IL"],
  terms: ["Summer 2027"],
  date_posted: Math.floor(NOW.getTime() / 1000) - daysOld * 86400,
});

// Newest first, the order the deck deals them.
export const POSTINGS = [
  posting("check-1", "Acorn Apps", "Software Engineering Intern", "Software", 0),
  posting("check-2", "Biscuit Bank", "Accounting Intern", "accounting-finance-jobs", 1),
  posting("check-3", "Cobalt Code", "Backend Engineering Intern", "Software", 2),
  posting("check-4", "Dune Data", "Data Science Intern", "AI/ML/Data", 3),
];
// Two are somewhere besides Chicago, and one of those is in both places.
POSTINGS[2].locations = ["Remote in USA"];
POSTINGS[3].locations = ["Chicago, IL", "Remote in USA"];
// One says what it pays, and one that it doesn't.
POSTINGS[2].pay = { per: "hour", low: 40, high: 40, quote: "Interns are paid $40.00 per hour." };
POSTINGS[3].pay = { per: "none", quote: "This internship is unpaid." };
for (const entry of POSTINGS) if (entry.category.endsWith("-jobs")) entry.source = "adzuna";

const FILES = {
  "postings-open.json": POSTINGS,
  "postings-closed.json": [],
  "job-skills.json": { list: "", skills: {} },
};

/** `player` plays the game; a check fails if the page has an error, even one nobody would notice. */
export const test = base.extend({
  player: async ({ page, context }, use) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.clock.setFixedTime(NOW);
    const player = new Player(page);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1:8124\/)/, (route) => {
      const file = FILES[new URL(route.request().url()).pathname.split("/").at(-1)];
      return file && player.online ? route.fulfill({ json: file, headers: { "Access-Control-Allow-Origin": "*" } }) : route.abort();
    });
    await use(player);
    expect(errors, "errors on the page").toEqual([]);
  },
});

class Player {
  online = true;

  constructor(page) {
    this.page = page;
    this.deckCard = page.locator(".deck-card").filter({ hasText: POSTINGS[0].company_name });
  }

  /** Opens the app as a guest who has seen the tour, with any saved progress given. */
  async start(progress = {}) {
    await this.page.goto("/manifest.webmanifest");
    await this.page.evaluate((saved) => {
      for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, JSON.stringify(value));
    }, { tourVersion: 9, ...progress, playingAsGuest: true });
    await this.page.goto("/");
    await this.ready();
  }

  /** Starts with the demo's progress: 42 applications and plenty of coins, saved like a real guest's. */
  startExperienced() {
    return this.start(buildDemo(NOW).storage);
  }

  async ready() {
    await expect(this.page.locator("#splash")).toBeHidden();
  }

  async reload() {
    await this.page.reload();
    await this.ready();
  }

  openTab(name) {
    return this.page.getByRole("tab", { name }).click();
  }

  press(name) {
    return this.page.getByRole("button", { name, exact: true }).click();
  }

  async coins() {
    return Number((await this.page.locator("#coin-count").textContent()).replace(/\D/g, ""));
  }

  xpText() {
    return this.page.locator("#xp-text").textContent();
  }

  async expectNoSidewaysScroll() {
    const extra = await this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, "pixels the page is too wide").toBeLessThanOrEqual(0);
  }
}

export { expect };
