import { POSTINGS, THEME, expect, test } from "./player.js";

const [first, accounting] = POSTINGS;

test("a new player can continue as a guest and see a card", async ({ player, page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(player.deckCard).toBeVisible();
});

test("an invite link says who sent it and lets a new player start right away", async ({ player, page }) => {
  await page.goto("/#from=Brandon+S.&invite=SWIPE-7KQ4");
  await expect(page.getByRole("heading", { name: "Brandon S. invited you to SwipeHire" })).toBeVisible();
  expect(new URL(page.url()).hash, "the address is tidied").toBe("");
  await player.expectNoSidewaysScroll();
  await player.press("Start swiping");
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(player.deckCard).toBeVisible();

  // The invite waits for them to make an account.
  await player.reload();
  await player.openTab("Friends");
  await expect(page.locator("#friends-content")).toContainText("Brandon S. invited you");
});

test("a guest who already plays sees a new invite, and can close it", async ({ player, page }) => {
  await player.start();
  await page.goto("/#from=Brandon&invite=SWIPE-7KQ4");
  await expect(page.getByRole("heading", { name: "Brandon invited you to SwipeHire" })).toBeVisible();
  await player.press("Back to the game");
  await expect(player.deckCard).toBeVisible();
});

test("when internships can't load, it says so, and Try again works", async ({ player, page }) => {
  player.online = false;
  await page.goto("/");
  await expect(page.getByRole("alert").filter({ hasText: "Couldn't load internships" })).toBeVisible();
  player.online = true;
  await player.press("Try again");
  await expect(page.getByRole("button", { name: "Continue as guest" })).toBeVisible();
});

test("applying earns XP and coins, and is still there after a reload", async ({ player, page }) => {
  await player.start();
  const xpBefore = await player.xpText();
  await player.press("Mark applied");
  await expect(page.locator("#xp-text")).not.toHaveText(xpBefore);
  expect(await player.coins(), "coins after applying").toBeGreaterThan(0);
  const coinsAfter = await player.coins();

  await player.reload();
  expect(await player.coins(), "coins after a reload").toBe(coinsAfter);
  await player.openTab("Browse");
  await page.getByRole("tab", { name: /Applied/ }).click();
  await expect(page.locator("#posting-list")).toContainText(first.company_name);
});

test("Undo brings the card back and takes back the XP and coins", async ({ player, page }) => {
  await player.start();
  const [xpBefore, coinsBefore] = [await player.xpText(), await player.coins()];
  await player.press("Mark applied");
  await expect(page.locator("#xp-text")).not.toHaveText(xpBefore);
  await player.press("Undo last swipe");
  await expect(player.deckCard, "the card is back in the deck").toBeVisible();
  await expect(page.locator("#xp-text"), "XP after Undo").toHaveText(xpBefore);
  expect(await player.coins(), "coins after Undo").toBe(coinsBefore);
});

test("dragging a card to the right saves it", async ({ player, page }) => {
  await player.start();
  await player.deckCard.scrollIntoViewIfNeeded();
  const card = await player.deckCard.boundingBox();
  // The company's name, so the drag doesn't start on a button.
  const [x, y] = [card.x + card.width / 2, card.y + 20];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 250, y, { steps: 8 });
  await page.mouse.up();
  await expect(player.deckCard).toHaveCount(0);
  await player.openTab("Browse");
  await page.getByRole("tab", { name: /Saved/ }).click();
  await expect(page.locator("#posting-list")).toContainText(first.company_name);
});

test("a message on top of the tabs doesn't block a tap, and goes away by itself", async ({ player, page }) => {
  await player.start();
  await player.press("Save for later");
  const message = page.locator(".toast").first();
  const tab = page.getByRole("tab", { name: "Browse" });
  await expect(message).toBeVisible();
  // Scrolls the tab to behind the message, then taps right there.
  await tab.evaluate((element) => {
    const { top, height } = document.querySelector(".toast").getBoundingClientRect();
    window.scrollBy({ top: element.getBoundingClientRect().top - top - height / 2 + element.offsetHeight / 2, behavior: "instant" });
  });
  const place = await message.boundingBox();
  const { x, width } = await tab.boundingBox();
  await page.mouse.click(x + width / 2, place.y + place.height / 2);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(message).toBeVisible();
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 15000 });
});

test("the field filter shows only that field", async ({ player, page }) => {
  await player.start();
  await player.openTab("Browse");
  const list = page.locator("#posting-list > li");
  await expect(list).toHaveCount(POSTINGS.length);
  const toggle = page.locator("#filters-toggle");
  if (await toggle.isVisible()) await toggle.click();
  await page.locator("#field-button").click();
  await page.getByRole("checkbox", { name: /Business/ }).check();
  await player.press("Done");
  await expect(list).toHaveCount(1);
  await expect(list).toContainText(accounting.company_name);
});

test("buying a theme costs coins, changes the colors, and lasts", async ({ player, page }) => {
  await player.startExperienced();
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--brand"));
  const [coinsBefore, accentBefore] = [await player.coins(), await accent()];
  await page.locator("#shop-button").click();
  await page.locator("#item-shop-panel .item-tile").filter({ hasText: THEME.name }).getByRole("button").click();
  await page.locator("#shop-close").click();
  expect(await player.coins(), "coins after buying").toBe(coinsBefore - THEME.cost);

  await player.reload();
  expect(await player.coins(), "coins after a reload").toBe(coinsBefore - THEME.cost);
  expect(await accent(), "the theme's color").not.toBe(accentBefore);
});

test("every Stats section shows its cards", async ({ player, page }) => {
  await player.startExperienced();
  await player.openTab("Stats");
  const sections = page.locator("#stats-sections");
  const cards = page.locator("#stats-content");
  await expect(cards).toContainText("Your pipeline");
  await sections.getByRole("button", { name: "Collection" }).click();
  await expect(cards).toContainText("Quest map");
  await expect(cards).toContainText("Rejection cards");
  await sections.getByRole("button", { name: "Improve" }).click();
  await expect(cards).toContainText("Skill gaps");
  await expect(cards).toContainText("Which resume works");
});

test("marking an application rejected flips over a card that's in the album", async ({ player, page }) => {
  await player.start();
  await player.press("Mark applied");
  await player.openTab("Browse");
  await page.getByRole("tab", { name: /Applied/ }).click();
  await page.locator(".stage-select").selectOption("rejected");
  const dialog = page.locator("#cards-dialog");
  await expect(dialog).toContainText(first.company_name);
  await dialog.getByRole("button", { name: "See my album" }).click();
  await expect(dialog).toContainText("1 of 24 collected");
});

test("no tab scrolls sideways", async ({ player }) => {
  await player.startExperienced();
  for (const tab of ["Discover", "Browse", "Stats", "Friends"]) {
    await player.openTab(tab);
    await player.expectNoSidewaysScroll();
  }
});

test("the Friends tab has a dot until the waiting request is accepted", async ({ player, page }) => {
  // The demo, where a sample player has sent a friend request.
  await page.goto("/?demo");
  await player.ready();
  const dot = page.locator("#friends-dot");
  await expect(dot).toBeVisible();
  await player.openTab("Friends");
  await player.press("Accept");
  await expect(dot).toBeHidden();
});

test("two offers show side by side with total pay on top, and last after a reload", async ({ player, page }) => {
  await player.start();
  const dialog = page.locator("#details-dialog");
  const openApplied = async () => {
    await player.openTab("Browse");
    await page.getByRole("tab", { name: /Applied/ }).click();
  };
  const addOffer = async (company, { pay, weeks }) => {
    const job = page.locator(".posting").filter({ hasText: company });
    await job.locator(".stage-select").selectOption("offer");
    await job.locator(".details-button").click();
    await dialog.getByLabel("Pay per hour").fill(pay);
    await dialog.getByLabel("Number of weeks").fill(weeks);
    await dialog.getByRole("button", { name: "Done" }).click();
  };
  await player.press("Mark applied");
  await expect(player.deckCard).toHaveCount(0);
  await player.press("Mark applied");
  await openApplied();
  await addOffer(first.company_name, { pay: "30", weeks: "12" });
  await addOffer(accounting.company_name, { pay: "$35", weeks: "10" });

  await player.reload();
  await openApplied();
  await player.press("⚖️ Compare offers");
  const compare = page.locator("#compare-dialog");
  await expect(compare).toContainText(`${first.company_name} pays $400 more in total.`);
  await expect(compare.locator(".compare-row").first()).toContainText("$14,400");

  // Monthly: $6,000 x 12 / 52 x 10 weeks. Flat: the amount itself.
  await page.getByRole("button", { name: "Edit the second offer" }).click();
  await dialog.getByLabel("Paid").selectOption("By the month");
  await dialog.getByLabel("Pay per month").fill("6000");
  await expect(dialog.locator("#offer-total")).toContainText("$13,846");
  await dialog.getByLabel("Paid").selectOption("Flat amount");
  await dialog.getByLabel("Flat amount ($)").fill("15000");
  await dialog.getByRole("button", { name: "Compare offers" }).click();
  await expect(compare).toContainText("pays $600 more in total.");
  const extra = await compare.evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(extra, "pixels the panel is too wide").toBeLessThanOrEqual(0);
});

test("accepting an offer ends the season, and Undo puts everything back", async ({ player, page }) => {
  await page.goto("/?demo");
  await player.ready();
  const planLine = page.locator("#plan-line");
  const planBefore = await planLine.textContent();
  await expect(page.locator(".upcoming-item", { hasText: "Answer offer" })).toHaveCount(2);
  await player.openTab("Browse");
  await page.getByRole("tab", { name: /Applied/ }).click();
  await page.locator(".pipeline-chip.stage-offer").click();
  const details = page.locator("#details-dialog");
  await page.locator(".details-button").first().click();
  await details.getByRole("button", { name: "I accepted this offer" }).click();
  await expect(details).toContainText("You accepted this offer!");
  await expect(page.locator(".toast", { hasText: "Hired!" })).toHaveCount(1);
  await expect(planLine).toContainText("Season complete");
  await expect(page.locator(".upcoming-item", { hasText: "Answer offer" })).toHaveCount(0);

  // The other offer has a message turning it down.
  await details.getByRole("button", { name: "Done" }).click();
  await page.locator(".details-button").nth(1).click();
  await expect(details.getByRole("textbox", { name: /Message turning down/ })).toHaveValue(/respectfully declining/);
  await details.getByRole("button", { name: "Done" }).click();

  await page.locator(".details-button").first().click();
  await details.getByRole("button", { name: "Undo accepting" }).click();
  await expect(details.getByRole("button", { name: "I accepted this offer" })).toBeVisible();
  await expect(planLine).toHaveText(planBefore);
  await expect(page.locator(".upcoming-item", { hasText: "Answer offer" })).toHaveCount(2);
});

test("a new season clears Browse and Today's plan, keeps level and coins, and Undo goes back", async ({ player, page }) => {
  await page.goto("/?demo");
  await player.ready();
  await player.openTab("Browse");
  await page.getByRole("tab", { name: /Applied/ }).click();
  await page.locator(".pipeline-chip.stage-offer").click();
  const details = page.locator("#details-dialog");
  await page.locator(".details-button").first().click();
  await details.getByRole("button", { name: "I accepted this offer" }).click();
  const [level, coins] = [await page.locator("#level-button").textContent(), await player.coins()];
  page.once("dialog", (dialog) => dialog.accept());
  await details.getByRole("button", { name: "Start a new season" }).click();

  await expect(page.locator("#plan-line")).toContainText("Today:");
  await expect(page.locator(".pipeline-chip").first()).toHaveText("All 0");
  await expect(page.locator("#posting-list .posting")).toHaveCount(0);
  await expect(page.locator("#level-button")).toHaveText(level);
  expect(await player.coins(), "coins").toBe(coins);

  await page.getByRole("button", { name: "📦 Past seasons 42" }).click();
  await expect(page.locator("#posting-list .posting").first()).toBeVisible();
  await player.press("↩️ Go back to last season");
  await expect(page.locator(".pipeline-chip").first()).toHaveText("All 42");
  await expect(page.locator("#plan-line")).toContainText("Season complete");
});

test("a hunt without an offer can start a new season from Stats, and go back", async ({ player, page }) => {
  await page.goto("/?demo");
  await player.ready();
  const [level, coins] = [await page.locator("#level-button").textContent(), await player.coins()];
  await player.openTab("Stats");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#stats-content").getByRole("button", { name: "Start a new season" }).click();
  await player.openTab("Browse");
  await page.getByRole("tab", { name: /Applied/ }).click();
  await expect(page.locator(".pipeline-chip").first()).toHaveText("All 0");
  await expect(page.locator("#level-button")).toHaveText(level);
  expect(await player.coins(), "coins").toBe(coins);
  await page.getByRole("button", { name: "📦 Past seasons 42" }).click();
  await player.press("↩️ Go back to last season");
  await expect(page.locator(".pipeline-chip").first()).toHaveText("All 42");
});

test("a new player can't start a new season from Stats", async ({ player, page }) => {
  await player.start();
  await player.press("Mark applied");
  await player.openTab("Stats");
  await expect(page.locator("#stats-content")).toContainText("Applications");
  await expect(page.getByRole("button", { name: "Start a new season" })).toHaveCount(0);
});

test("after the first application, a phone shows how to add SwipeHire to the home screen", async ({ player, page, isMobile }) => {
  const card = page.locator("#home-screen-card");
  await player.start();
  await expect(card).toBeHidden();
  await player.press("Mark applied");
  if (!isMobile) {
    await expect(card).toBeHidden();
    return;
  }
  await expect(card).toContainText("Add to Home Screen");
  await expect(card).toContainText("Make a free account first");
  await player.expectNoSidewaysScroll();
  await page.getByRole("button", { name: "Don't ask about the home screen again" }).click();
  await expect(card).toBeHidden();
  await player.reload();
  await expect(card).toBeHidden();
});

test.describe("with no signal", () => {
  test.use({ serviceWorkers: "allow" });

  test("SwipeHire opens from its saved copy, and applying still works", async ({ player, page, context, browserName }) => {
    test.skip(browserName !== "chromium", "Playwright can only turn off the network for a service worker in Chromium.");
    await player.start();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      // The first visit isn't controlled until the copy is ready; the next one is.
    });
    await player.reload();
    player.online = false;
    await context.setOffline(true);
    await player.reload();
    await expect(player.deckCard).toBeVisible();
    await player.press("Mark applied");
    await expect(page.locator("#applied-total")).toHaveText("1");
    await player.reload();
    await expect(page.locator("#applied-total")).toHaveText("1");
    await context.setOffline(false);
  });
});

test("an apply session goes from one saved job to the next, and skipped ones stay saved", async ({ player, page }) => {
  await page.goto("/?demo");
  await player.ready();
  await player.openTab("Browse");
  await page.getByRole("tab", { name: "Saved" }).click();
  const savedBefore = await page.locator("#posting-list .posting").count();
  await page.getByRole("button", { name: /Start an apply session/ }).click();
  const session = page.locator("#session-dialog");
  const company = () => session.locator(".session-job-inner .company").textContent();

  const first = await company();
  await session.getByRole("link", { name: /^Apply to/ }).click();
  await session.getByRole("button", { name: "Yes, next job →" }).click();
  const skipped = await company();
  expect(skipped).not.toBe(first);
  await session.getByRole("button", { name: "Skip" }).click();
  await session.getByRole("link", { name: /^Apply to/ }).click();
  await session.getByRole("button", { name: "Yes, next job →" }).click();
  await session.getByRole("button", { name: "Stop the session" }).click();

  await expect(session).toContainText("2 applied");
  await expect(session).toContainText("XP");
  await expect(page.locator("#apply-check")).toBeHidden();
  await player.expectNoSidewaysScroll();
  await session.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("#posting-list .posting")).toHaveCount(savedBefore - 2);
  await expect(page.locator("#posting-list")).toContainText(skipped);
});

test("a weekly goal fills as you apply, celebrates once it's reached, and Undo moves it back", async ({ player, page }) => {
  await player.start();
  const goalLine = page.locator("#goal-line");
  await expect(goalLine).toContainText("goal");
  await goalLine.click();
  const dialog = page.locator("#goal-dialog");
  await dialog.getByLabel("Your own number").fill("2");
  await dialog.getByRole("button", { name: "Set", exact: true }).click();
  await expect(dialog.getByRole("alert"), "too small a goal is refused").toContainText("from 3 to 100");
  await dialog.getByLabel("Your own number").fill("3");
  await dialog.getByRole("button", { name: "Set", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(goalLine).toContainText("0/3");

  await player.press("Mark applied");
  await expect(goalLine).toContainText("1/3");
  await player.press("Mark applied");
  await expect(goalLine).toContainText("2/3");
  const coinsBefore = await player.coins();
  await player.press("Mark applied");
  await expect(goalLine).toContainText("3/3 ✓");
  await expect(page.locator(".toast").filter({ hasText: "Weekly goal reached" })).toBeVisible();
  expect(await player.coins() - coinsBefore, "the bonus comes on top of the application's coins").toBeGreaterThanOrEqual(30);

  await player.press("Undo last swipe");
  await expect(goalLine).toContainText("2/3");
  await expect(goalLine).not.toContainText("✓");
  await player.reload();
  await expect(goalLine, "the goal is still set after a reload").toContainText("2/3");
  await player.openTab("Stats");
  await expect(page.locator(".stats-card").filter({ hasText: "Weekly goal" })).toContainText("3 applications a week");
  await player.expectNoSidewaysScroll();
});

test("hiding a company clears its internships but keeps saved ones, and can be undone", async ({ player, page }) => {
  const [first, second] = POSTINGS;
  const search = { query: "intern", field: "all", role: "all", location: "all", degree: "all", term: "all" };
  // Looked before anything was added, so all four internships are new.
  await player.start({ jobAlerts: [{ search, seenUpTo: -1 }] });
  const deckCount = page.locator("#deck-count");
  const alerts = page.locator("#alerts-card");
  await expect(deckCount).toContainText("4 cards");
  await expect(alerts).toContainText("4 new");
  const [coins, xp] = [await player.coins(), await player.xpText()];
  const hide = async ({ company_name: company, title }, item = player.deckCard) => {
    await item.getByRole("button", { name: `Job details for ${title} at ${company}` }).first().click();
    await page.getByRole("button", { name: "Hide this company" }).click();
  };

  await hide(first);
  const message = page.locator(".toast").filter({ hasText: `Hid 1 ${first.company_name} internship` });
  await expect(message, "it says what was hidden").toBeVisible();
  await expect(deckCount).toContainText("3 cards");
  await expect(alerts).toContainText("3 new");
  await player.expectNoSidewaysScroll();
  await message.getByRole("button", { name: "Undo" }).click();
  await expect(deckCount, "Undo brings them back").toContainText("4 cards");

  await hide(first);
  await expect(player.deckCard).toBeHidden();
  expect([await player.coins(), await player.xpText()], "hiding earns nothing").toEqual([coins, xp]);
  await player.reload();
  await expect(deckCount, "still hidden after a reload").toContainText("3 cards");

  await player.openTab("Browse");
  const items = page.locator("#posting-list .posting");
  await expect(items).toHaveCount(3);
  await page.locator("#search-input").fill(first.company_name);
  await expect(page.locator("#list-message"), "searching for it explains why it's missing").toContainText("companies you've hidden");
  await page.locator("#search-input").fill("");

  // A saved internship stays when its company is hidden.
  const saved = items.filter({ hasText: second.company_name });
  await saved.getByRole("button", { name: "Save for later" }).click();
  await hide(second, saved);
  await page.getByRole("tab", { name: "Saved" }).click();
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText(second.company_name);

  await page.getByRole("tab", { name: /Passed/ }).click();
  await expect(page.locator(".hidden-company")).toHaveCount(2);
  await player.expectNoSidewaysScroll();
  await page.getByRole("button", { name: `Show ${first.company_name} again` }).click();
  await expect(page.locator(".hidden-company")).toHaveCount(1);
  await player.openTab("Discover");
  await expect(player.deckCard, "showing it again puts it back in the deck").toBeVisible();
});

test("a pasted spreadsheet comes in with its dates and stages, once, and can be taken back", async ({ player, page, isMobile }) => {
  const [first] = POSTINGS;
  const list = [
    "Company\tRole\tDate Applied\tStatus\tNotes",
    `${first.company_name}\t${first.title}\t12/9/2026\tApplied\t`,
    "Maple Museum\tCuratorial Intern\t11/3/2026\tInterview\tAsk about housing",
    "Nectar News\tReporting Intern\t\tRejected\t",
    ...["Orchid Opera", "Pine Press", "Quartz Quarry"].map((company) => `${company}\tStage Intern\t\tTo apply\t`),
    "\tMystery Intern\t11/3/2026\tApplied\t",
  ].join("\n");
  await player.start();
  await player.openTab("Browse");
  const dialog = page.locator("#import-dialog");
  const check = async () => {
    await player.press("📥 Import a list");
    await page.locator("#import-text").fill(list);
    await player.press("Check my list");
  };
  await player.press("📥 Import a list");
  await player.press("Check my list");
  await expect(dialog.getByRole("alert"), "an empty list is explained").toContainText("Paste your rows first");
  await page.getByRole("button", { name: "Close import" }).click();

  await check();
  await expect(page.locator("#import-summary")).toHaveText("5 ready · 2 can't be added yet");
  await expect(page.locator(".import-item").first(), "problems come first").toContainText("No date applied");
  await page.locator("#import-day").fill("2026-11-20");
  await page.locator("#import-day").blur();
  await expect(page.locator("#import-summary")).toHaveText("6 ready · 1 can't be added yet");
  // The smallest phone people still use, where the button's words only just fit.
  const usualSize = page.viewportSize();
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  const pastEdge = await dialog.evaluate((element) => {
    const edge = element.getBoundingClientRect().right;
    return [...element.querySelectorAll("*")].filter((child) => child.getBoundingClientRect().right > edge).map((child) => child.id || child.className);
  });
  expect(pastEdge, "parts cut off by the panel's edge").toEqual([]);
  const cutText = await page.locator("#import-add").evaluate((button) => {
    const text = document.createRange();
    text.selectNodeContents(button);
    return text.getBoundingClientRect().width - button.clientWidth;
  });
  expect(cutText, "pixels of the button's text cut off").toBeLessThanOrEqual(0);
  await page.setViewportSize(usualSize);
  const before = await player.xpText();
  await player.press("Add 3 applications + 3 saved");

  await expect(page.locator(".toast"), "one message for the whole list").toHaveCount(1);
  const items = page.locator("#posting-list .posting");
  await expect(items).toHaveCount(3);
  const museum = items.filter({ hasText: "Maple Museum" });
  await expect(museum).toContainText("Applied Nov 3");
  await expect(museum.getByRole("combobox")).toHaveValue("interview");
  expect(await player.xpText()).not.toBe(before);
  await player.reload();
  await player.openTab("Discover");
  await expect(page.locator("#deck-count"), "the listed one was matched, so it left the deck").toContainText("3 cards");

  await player.openTab("Browse");
  await check();
  await page.locator("#import-day").fill("2026-11-20");
  await page.locator("#import-day").blur();
  await expect(page.locator("#import-summary"), "a second time adds nothing").toHaveText("0 ready · 6 already in SwipeHire · 1 can't be added yet");
  await expect(page.locator("#import-add")).toBeDisabled();

  await player.press("Back");
  page.once("dialog", (question) => question.accept());
  await player.press("↩️ Undo import");
  await page.getByRole("tab", { name: "Applied" }).click();
  await expect(items).toHaveCount(0);
  expect(await player.xpText(), "the XP goes back too").toBe(before);
});

test("a CSV file can be imported, and a wrong column can be fixed", async ({ player, page }) => {
  await player.start();
  await player.openTab("Browse");
  await player.press("📥 Import a list");
  const choose = (name, text) => page.locator("#import-file").setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
  await choose("list.xlsx", "PK");
  await expect(page.locator("#import-error")).toContainText("save it as a CSV file");
  await choose("list.csv", "Place,What,Date\nMaple Museum,Curatorial Intern,11/3/2026\n");
  await expect(page.locator("#import-summary"), "no column is called Company").toHaveText("0 ready · 1 can't be added yet");
  await page.locator("#import-columns").getByLabel("Company").selectOption("Place");
  await page.locator("#import-columns").getByLabel("Role").selectOption("What");
  await expect(page.locator("#import-summary")).toHaveText("1 ready");
  await player.press("Add 1 application");
  await page.locator(".toast").getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#posting-list .posting")).toHaveCount(0);
});

test("a passed internship can be found in Browse → Passed, brought back, or saved", async ({ player, page }) => {
  const [first, second] = POSTINGS;
  await player.start();
  await player.openTab("Browse");
  await page.getByRole("tab", { name: "Passed" }).click();
  await expect(page.locator("#list-message"), "an empty Passed list explains itself").toContainText("swipe left on");

  await player.openTab("Discover");
  await player.press("Pass");
  await expect(player.deckCard, "the passed card leaves the deck").toBeHidden();
  await expect(page.locator(".deck-card").filter({ hasText: second.company_name })).toBeVisible();
  await player.press("Pass");
  await expect(page.locator(".deck-card").filter({ hasText: second.company_name })).toBeHidden();
  await player.reload();
  await player.openTab("Browse");
  const passedTab = page.getByRole("tab", { name: /Passed/ });
  await expect(passedTab, "the tab counts passes, even after a reload").toHaveText("Passed 2");
  await passedTab.click();
  const items = page.locator("#posting-list .posting");
  await expect(items.first(), "the newest pass comes first").toContainText(second.company_name);
  await expect(items.first()).toContainText("Passed today");
  await player.expectNoSidewaysScroll();

  await page.locator("#search-input").fill(first.company_name);
  await expect(items).toHaveCount(1);
  await page.getByRole("button", { name: `Bring back ${first.title} at ${first.company_name} to Discover` }).click();
  await expect(page.locator(".toast").filter({ hasText: "back in Discover" })).toBeVisible();
  await expect(passedTab).toHaveText("Passed 1");
  await page.locator("#search-input").fill("");

  await page.getByRole("button", { name: `Save ${second.title} at ${second.company_name}` }).click();
  await expect(passedTab).toHaveText("Passed");
  await expect(page.locator("#list-message")).toBeVisible();
  await page.getByRole("tab", { name: "Saved" }).click();
  await expect(page.locator("#posting-list")).toContainText(second.company_name);

  await player.openTab("Discover");
  await expect(player.deckCard, "the one brought back is in the deck again").toBeVisible();
});

test("pay shows on cards and details, filters the list, and fills in an offer", async ({ player, page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await player.start();
  await player.openTab("Browse");
  const item = (posting) => page.locator("#posting-list > *").filter({ hasText: posting.company_name });
  const [acorn, , cobalt, dune] = POSTINGS;
  await expect(item(cobalt).locator(".tag-pay")).toHaveText("💵 $40/hr");
  await expect(item(dune)).toContainText("Unpaid");
  await expect(item(acorn).locator(".tag-pay")).toHaveCount(0);

  await page.getByRole("button", { name: `Job details for ${acorn.title} at ${acorn.company_name}` }).first().click();
  await expect(page.locator("#job-pay")).toHaveText("💵 Pay not listed");
  await page.getByRole("button", { name: "Close job details" }).click();
  await page.getByRole("button", { name: `Job details for ${cobalt.title} at ${cobalt.company_name}` }).first().click();
  await expect(page.locator("#job-pay")).toContainText("The listing says: “Interns are paid $40.00 per hour.”");
  await page.getByRole("button", { name: "Close job details" }).click();

  const filters = page.getByRole("button", { name: /^Filters/ });
  if (await filters.isVisible()) await filters.click();
  const pastEdge = await page.locator("#filter-panel").evaluate((panel) => {
    // The real lists have longer names than the made-up one.
    document.getElementById("term-select").append(new Option("Washington, DC, Maryland, and Northern Virginia area (1,234)"));
    return panel.scrollWidth - panel.clientWidth;
  });
  expect(pastEdge, "pixels the filter menus run off the edge").toBeLessThanOrEqual(0);
  await page.locator("#pay-select").selectOption({ label: "Listed (1)" });
  await expect(page.locator("#summary")).toHaveText("1 internship");
  await expect(item(cobalt)).toBeVisible();
  await player.expectNoSidewaysScroll();
  await player.openTab("Discover");
  await expect(page.locator(".deck-card .tag-pay").first()).toHaveText("💵 $40/hr");
  await page.getByRole("button", { name: "Mark applied" }).click();

  await player.openTab("Browse");
  await page.getByRole("tab", { name: /Applied/ }).click();
  await item(cobalt).locator(".stage-select").selectOption("offer");
  await item(cobalt).locator(".details-button").click();
  await expect(page.locator("#offer-listed")).toContainText("The listing said $40/hr");
  await expect(page.getByLabel("Pay per hour ($)")).toHaveValue("40");
  await page.getByLabel("Number of weeks").fill("10");
  await expect(page.locator("#offer-total")).toContainText("$16,000");
});

test("filters take several choices, count them once, clear, and make one alert", async ({ player, page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  const [acorn, biscuit, cobalt, dune] = POSTINGS.map((posting) => posting.company_name);
  // Saved when a filter could only have one choice, and before the Pay filter.
  const oldSearch = { query: "", field: "computing", role: "all", location: "metro:chicagoland", degree: "all", term: "all" };
  await player.start({ jobAlerts: [{ search: oldSearch, seenUpTo: 0 }] });
  await player.openTab("Browse");
  const jobs = page.locator("#posting-list .posting");
  const shown = async (...companies) => {
    await expect(jobs).toHaveCount(companies.length);
    for (const company of companies) await expect(jobs.filter({ hasText: company })).toHaveCount(1);
  };
  const toggle = page.locator("#filters-toggle");
  if (await toggle.isVisible()) await toggle.click();
  const location = page.locator("#location-button");
  const panel = page.locator("#picker-dialog");
  const count = page.locator("#picker-count");

  await location.click();
  await page.getByRole("checkbox", { name: /Remote/ }).check();
  await expect(count).toHaveText("1 picked · 2 internships");
  await page.getByPlaceholder("Find a city or state").fill("chic");
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await page.getByRole("checkbox", { name: /Chicagoland/ }).check();
  await expect(count, "the job in both places counts once").toHaveText("2 picked · 4 internships");
  await page.getByPlaceholder("Find a city or state").fill("zzz");
  await expect(page.locator("#picker-empty")).toContainText("Nothing matches");
  const overflow = await panel.evaluate((element) => [element.scrollWidth - element.clientWidth, document.getElementById("picker-done").getBoundingClientRect().bottom - innerHeight]);
  expect(Math.max(...overflow), "pixels past the edge").toBeLessThanOrEqual(0);
  await player.press("Done");
  await expect(location).toHaveText(/ \+1$/);
  const plusOneHidden = await location.evaluate((button) => button.querySelector(".picker-more").getBoundingClientRect().right - button.getBoundingClientRect().right);
  expect(plusOneHidden, "the +1 isn't cut off").toBeLessThan(0);
  await shown(acorn, biscuit, cobalt, dune);

  // Another filter narrows those down.
  await page.locator("#field-button").click();
  await page.getByRole("checkbox", { name: /Computing/ }).check();
  await player.press("Done");
  await shown(acorn, cobalt, dune);
  await page.locator("#pay-select").selectOption("not-unpaid");
  await shown(acorn, cobalt);
  await player.expectNoSidewaysScroll();

  await page.locator("#alert-button").click();
  await expect(page.locator(".toast").filter({ hasText: "Alert on" })).toContainText(/Computing.* · (Chicagoland or Remote|Remote or Chicagoland) · No unpaid/);
  await page.locator("#alerts-manage").click();
  await expect(page.locator("#alerts-list li"), "the old alert is still there").toHaveCount(2);
  await page.keyboard.press("Escape");

  // By keyboard alone: open, untick, close. WebKit on a Mac only tabs to boxes with Option held, so focus is set here.
  await location.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("checkbox", { name: /Chicagoland/ }).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(location).toHaveText("Remote in the US");
  await expect(location, "closing goes back to the button").toBeFocused();
  await shown(cobalt);

  await location.click();
  await player.press("Clear");
  await expect(count).toContainText("Anywhere");
  await player.press("Done");
  await expect(location).toHaveText("Anywhere");
  await shown(acorn, cobalt);
});
