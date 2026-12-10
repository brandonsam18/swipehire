// Deleting an account for real, in the local Firebase emulators with made-up players
// (npm run check:accounts). Nothing here can reach the real database: the app only
// talks to the emulators when it's opened with ?emulators=1 on this computer.
import { randomUUID } from "node:crypto";
import { test as base, expect } from "@playwright/test";
import { POSTINGS } from "./player.js";

const PROJECT = "internship-quest-196e1";
const AUTH = "http://127.0.0.1:9099";
const DATABASE = `http://127.0.0.1:8181/v1/projects/${PROJECT}/databases/(default)/documents`;
const ADMIN = { Authorization: "Bearer owner", "Content-Type": "application/json" };
const FILES = { "postings-open.json": POSTINGS, "postings-closed.json": [], "job-skills.json": { list: "", skills: {} } };

// ---------- Looking straight into the emulators ----------

async function ask(url, options) {
  const response = await fetch(url, options);
  return response.ok ? response.json() : null;
}

async function signUp(name) {
  const account = { email: `${name}-${randomUUID()}@example.com`, password: randomUUID() };
  const { localId } = await ask(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=test`, { method: "POST", headers: ADMIN, body: JSON.stringify(account) });
  return { ...account, uid: localId };
}

async function hasLogin({ uid }) {
  const found = await ask(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:lookup`, { method: "POST", headers: ADMIN, body: JSON.stringify({ localId: [uid] }) });
  return Boolean(found?.users?.length);
}

/** Every document that mentions the player, by path. */
async function traces({ uid }) {
  const found = [];
  for (const name of ["users", "profiles", "friendCodes", "friendRequests", "challenges", "cheers"]) {
    const { documents = [] } = (await ask(`${DATABASE}/${name}?pageSize=300`, { headers: ADMIN })) ?? {};
    for (const document of documents) if (JSON.stringify(document).includes(uid)) found.push(document.name.split("/documents/")[1]);
  }
  return found.sort();
}

function toValue(value) {
  if (typeof value === "string") return /^\d{4}-.*Z$/.test(value) ? { timestampValue: value } : { stringValue: value };
  if (typeof value === "number") return { integerValue: String(value) };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, toValue(inner)])) } };
}

async function put(path, data) {
  const saved = await ask(`${DATABASE}/${path}`, { method: "PATCH", headers: ADMIN, body: JSON.stringify(toValue(data).mapValue) });
  expect(saved, `made ${path}`).not.toBeNull();
}

const card = (nickname, friendCode, friends) => ({
  nickname, friendCode, friends, level: 2, xp: 600, currentStreak: 1, bestStreak: 1,
  weekKey: "2026-12-07", weekApplications: 1, weeklyDone: 0, title: "Intern", moments: [], trophies: [],
});

// ---------- Devices ----------

// Two devices and a connection that drops take longer than most checks.
base.setTimeout(90000);

const test = base.extend({
  /** Opens SwipeHire on a new device and logs in. */
  logIn: async ({ browser, contextOptions, viewport }, use) => {
    const contexts = [];
    await use(async ({ email, password }) => {
      const context = await browser.newContext({ ...contextOptions, viewport, baseURL: "http://127.0.0.1:8124", serviceWorkers: "block" });
      contexts.push(context);
      await context.route(/^https?:\/\/(?!127\.0\.0\.1:|www\.gstatic\.com\/firebasejs)/, (route) => {
        const file = FILES[new URL(route.request().url()).pathname.split("/").at(-1)];
        return file ? route.fulfill({ json: file, headers: { "Access-Control-Allow-Origin": "*" } }) : route.abort();
      });
      const page = await context.newPage();
      await page.goto("/manifest.webmanifest");
      await page.evaluate(() => localStorage.setItem("tourVersion", "9"));
      await page.goto("/?emulators=1");
      await page.locator("#auth-email").fill(email);
      await page.locator("#auth-password").fill(password);
      await page.locator("#auth-submit").click();
      await expect(page.locator("#splash")).toBeHidden();
      // New accounts get the tour (one that has seen it on another device doesn't).
      await page.locator(".tour-skip").click({ timeout: 3000 }).catch(() => {});
      return page;
    });
    for (const context of contexts) await context.close();
  },
});

async function saveOne(page) {
  await page.locator(".deck-save").click();
}

async function openPanel(page) {
  await page.getByRole("button", { name: "Your account" }).click();
  await page.getByRole("button", { name: "Delete my account", exact: true }).click();
}

const word = (page) => page.getByLabel("Type DELETE to confirm");
const deleteButton = (page) => page.locator("#delete-submit");
const message = (page) => page.locator("#delete-message");
const welcome = (page) => page.locator("#auth-message");

// ---------- Checks ----------

test("deleting an account erases it everywhere, and friends carry on", async ({ logIn }) => {
  const [ava, ben] = [await signUp("ava"), await signUp("ben")];
  const suffix = () => randomUUID().replace(/[^a-z2-9]/g, "").toUpperCase().slice(0, 4);
  await put(`profiles/${ava.uid}`, card("Ava", `SWIPE-${suffix()}`, [ben.uid]));
  await put(`profiles/${ben.uid}`, card("Ben", `SWIPE-${suffix()}`, [ava.uid]));
  const code = `SWIPE-${suffix()}`;
  await put(`friendCodes/${code}`, { uid: ava.uid });
  await put(`profiles/${ava.uid}`, card("Ava", code, [ben.uid]));
  await put(`challenges/${ava.uid}_${ben.uid}`, { from: ava.uid, to: ben.uid, fromName: "Ava", toName: "Ben", goal: 10, status: "active", weekKey: "2026-12-07", acceptedAt: new Date().toISOString() });
  await put(`friendRequests/zed_${ava.uid}`, { from: "zed", to: ava.uid, fromName: "Zed", status: "pending" });
  await put(`cheers/${ben.uid}_${ava.uid}_level-2`, { from: ben.uid, to: ava.uid, fromName: "Ben", momentId: "level-2" });

  const phone = await logIn(ava);
  await saveOne(phone);
  await expect.poll(() => traces(ava), "saved to the account").toContain(`users/${ava.uid}`);
  const laptop = await logIn(ava);

  await openPanel(phone);
  await expect(phone.locator("#delete-list")).toContainText("1 saved internship");
  await expect(phone.locator("#delete-list")).toContainText("list of 1 friend");
  await expect(deleteButton(phone)).toBeDisabled();
  await word(phone).fill("delet");
  await expect(deleteButton(phone), "only the whole word turns it on").toBeDisabled();
  await word(phone).fill("delete");
  await deleteButton(phone).click();
  await expect(welcome(phone)).toContainText("Your account and everything in it are deleted");
  await expect(phone.locator("#auth-email")).toHaveValue("");
  expect(await hasLogin(ava)).toBe(false);
  const kept = await phone.evaluate((uid) => Object.keys(localStorage).filter((key) => key.includes(uid)), ava.uid);
  expect(kept, "copies left on this device").toEqual([]);

  await expect(welcome(laptop), "the other device notices").toContainText("This account was deleted");
  // Longer than any waiting save, on either device.
  await laptop.waitForTimeout(5000);
  // Ben's own card still lists her until his app next opens.
  expect((await traces(ava)).filter((path) => path !== `profiles/${ben.uid}`), "nothing was saved back").toEqual([]);

  const bensPhone = await logIn(ben);
  await bensPhone.getByRole("tab", { name: "Friends" }).click();
  await expect(bensPhone.locator("#friends-content")).toContainText("Ben");
  await expect(bensPhone.locator("#friends-content")).not.toContainText("Ava");
  await expect.poll(() => traces(ava), "Ben's app forgets her too").toEqual([]);
});

test("a device that was offline with unsaved changes can't bring a deleted account back", async ({ logIn }) => {
  const ava = await signUp("ava");
  const phone = await logIn(ava);
  await saveOne(phone);
  await expect.poll(() => traces(ava)).toContain(`users/${ava.uid}`);
  const laptop = await logIn(ava);
  await laptop.context().setOffline(true);
  await saveOne(laptop);
  await expect(laptop.locator(".toast").filter({ hasText: "You're offline" })).toBeVisible();

  await openPanel(phone);
  await word(phone).fill("DELETE");
  await deleteButton(phone).click();
  await expect(welcome(phone)).toContainText("are deleted");

  await laptop.context().setOffline(false);
  await expect(welcome(laptop)).toContainText("This account was deleted", { timeout: 60000 });
  await laptop.waitForTimeout(3000);
  expect(await traces(ava)).toEqual([]);
  const kept = await laptop.evaluate((uid) => Object.keys(localStorage).filter((key) => key.includes(uid)), ava.uid);
  expect(kept, "copies left on the laptop").toEqual([]);
});

test("after logging in a while ago, it takes the right password", async ({ logIn }) => {
  const ava = await signUp("ava");
  const page = await logIn(ava);
  await saveOne(page);
  await expect.poll(() => traces(ava)).toContain(`users/${ava.uid}`);
  // Makes the server say the last login was an hour ago.
  await page.route(/securetoken\.googleapis\.com/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const key of ["id_token", "access_token"]) {
      const [header, claims, signature] = body[key].split(".");
      const changed = { ...JSON.parse(Buffer.from(claims, "base64url")), auth_time: Math.floor(Date.now() / 1000) - 3600 };
      body[key] = [header, Buffer.from(JSON.stringify(changed)).toString("base64url"), signature].join(".");
    }
    await route.fulfill({ response, json: body });
  });
  await openPanel(page);
  const password = page.getByLabel("Your password, to show it's you");
  await expect(password).toBeVisible();
  await word(page).fill("DELETE");
  await expect(deleteButton(page), "the word alone isn't enough").toBeDisabled();
  await password.fill("not the password");
  await deleteButton(page).click();
  await expect(message(page)).toContainText("Your account is not deleted. Wrong email or password.");
  expect(await hasLogin(ava)).toBe(true);
  expect(await traces(ava)).toContain(`users/${ava.uid}`);
  await password.fill(ava.password);
  await deleteButton(page).click();
  await expect(welcome(page)).toContainText("are deleted");
  expect([await hasLogin(ava), await traces(ava)]).toEqual([false, []]);
});

test("if the connection drops, it says what's left and can be tried again", async ({ logIn }) => {
  const ava = await signUp("ava");
  const page = await logIn(ava);
  await saveOne(page);
  await expect.poll(() => traces(ava)).toContain(`users/${ava.uid}`);
  await openPanel(page);
  await word(page).fill("DELETE");
  await expect(deleteButton(page)).toBeEnabled();

  await page.context().setOffline(true);
  await deleteButton(page).click();
  await expect(message(page)).toContainText("Your account is not deleted.", { timeout: 25000 });
  expect(await hasLogin(ava)).toBe(true);
  await page.context().setOffline(false);

  // Back online, but the last step fails.
  await page.route(/accounts:delete/, (route) => route.abort());
  await expect(async () => {
    await deleteButton(page).click();
    await expect(message(page)).toContainText("Your information is deleted, but your login isn't yet", { timeout: 5000 });
  }).toPass({ timeout: 40000 });
  expect([await hasLogin(ava), await traces(ava)]).toEqual([true, []]);
  await page.unroute(/accounts:delete/);
  await deleteButton(page).click();
  await expect(welcome(page)).toContainText("are deleted");
  expect(await hasLogin(ava)).toBe(false);
});

test("changing your mind keeps everything, and saving still works", async ({ logIn }) => {
  const ava = await signUp("ava");
  const page = await logIn(ava);
  await saveOne(page);
  await openPanel(page);
  const pastEdge = await page.locator("#delete-dialog").evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(pastEdge, "pixels the panel is too wide").toBeLessThanOrEqual(0);
  await word(page).fill("DELETE");
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect(page.locator(".deck-card").filter({ hasText: POSTINGS[0].company_name })).toBeHidden();
  await saveOne(page);
  await expect
    .poll(async () => Object.keys((await ask(`${DATABASE}/users/${ava.uid}`, { headers: ADMIN }))?.fields?.saved?.mapValue?.fields ?? {}).length, "both saves are in the account")
    .toBe(2);
});
