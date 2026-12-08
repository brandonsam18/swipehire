import assert from "node:assert/strict";
import { test } from "node:test";
import { inviteLink, readInvite } from "../invites.js";

const SITE = "https://swipehire-app.web.app/";
const openLink = (link) => readInvite(new URL(link).hash);

test("a shared link brings back the code and nickname, whatever the nickname has in it", () => {
  for (const nickname of ["Brandon", "Brandon S.", "R&D #1 = 100%", "Zoë 🎉", "a+b"]) {
    const link = inviteLink(SITE, { friendCode: "SWIPE-7KQ4", nickname });
    assert.deepEqual(openLink(link), { code: "SWIPE-7KQ4", name: nickname });
  }
});

test("a link has no spaces and ends with the code, so messaging apps keep all of it", () => {
  const link = inviteLink(SITE, { friendCode: "SWIPE-7KQ4", nickname: "Brandon S." });
  assert.match(link, /^\S+SWIPE-7KQ4$/);
});

test("the nickname and code come after the #, so they aren't sent to a server", () => {
  const { pathname, search } = new URL(inviteLink(SITE, { friendCode: "SWIPE-7KQ4", nickname: "Brandon" }));
  assert.equal(pathname + search, "/");
});

test("an address without a usable code isn't an invite", () => {
  for (const hash of ["", "#", "#stats", "#from=Brandon", "#invite=", "#invite=SWIPE-7KQ42", "#invite=<b>"]) {
    assert.equal(readInvite(hash), null, hash);
  }
});

test("a missing or overlong name becomes a friend", () => {
  assert.equal(readInvite("#invite=SWIPE-7KQ4").name, "A friend");
  assert.equal(readInvite(`#from=${"x".repeat(25)}&invite=SWIPE-7KQ4`).name, "A friend");
});
