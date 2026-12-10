// Tests for firestore.rules, run against the local Firestore emulator:
//   npm run test:rules
// Each request is sent as a particular signed-in player (or nobody), using the
// emulator's unsigned test tokens, and checks what the rules allow.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const PROJECT = "demo-swipehire";
const HOST = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8181"}`;
const DOCUMENTS = `${HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;

// An unsigned token the emulator accepts as this player.
function tokenFor(uid) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: uid, user_id: uid, iat: now, exp: now + 3600, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, firebase: { sign_in_provider: "password" } };
  return `${encode({ alg: "none", typ: "JWT" })}.${encode(claims)}.`;
}

// JavaScript values in Firestore's REST format.
function toValue(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === "number") return { doubleValue: value };
  if (typeof value === "string") return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, toValue(inner)])) } };
}

async function call(method, path, uid, body) {
  const headers = { "Content-Type": "application/json" };
  if (uid) headers.Authorization = `Bearer ${uid === "admin" ? "owner" : tokenFor(uid)}`;
  const response = await fetch(`${DOCUMENTS}/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { ok: response.ok, status: response.status, body: await response.json().catch(() => null) };
}

const write = (uid, path, data) => call("PATCH", path, uid, { fields: toValue(data).mapValue.fields });
const read = (uid, path) => call("GET", path, uid);
const remove = (uid, path) => call("DELETE", path, uid);
function updateFields(uid, path, data) {
  const mask = Object.keys(data).map((key) => `updateMask.fieldPaths=${key}`).join("&");
  return call("PATCH", `${path}?${mask}`, uid, { fields: toValue(data).mapValue.fields });
}

function profile(overrides = {}) {
  return {
    nickname: "Brandon",
    friendCode: "SWIPE-AB12",
    friends: [],
    level: 3,
    xp: 1800,
    currentStreak: 4,
    bestStreak: 9,
    weekKey: "2026-11-30",
    weekApplications: 12,
    weeklyDone: 2,
    title: "Swipe Master",
    ...overrides,
  };
}

function request(from, to, overrides = {}) {
  return { from, to, fromName: "Friend", status: "pending", ...overrides };
}

beforeEach(async () => {
  await fetch(`${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
});

test("private progress stays owner-only", async () => {
  assert.ok((await write("brandon", "users/brandon", { applied: {}, answers: { profile: { email: "b@x.edu" } } })).ok);
  assert.ok((await read("brandon", "users/brandon")).ok);
  assert.equal((await read("friend", "users/brandon")).ok, false, "a friend can't read applications, notes, or answers");
  assert.equal((await read(null, "users/brandon")).ok, false);
  assert.equal((await write("friend", "users/brandon", { applied: {} })).ok, false);
});

test("profiles: only the owner writes; only accepted friends can read", async () => {
  assert.ok((await write("brandon", "profiles/brandon", profile())).ok);
  assert.ok((await read("brandon", "profiles/brandon")).ok);
  assert.equal((await read("friend", "profiles/brandon")).ok, false, "not friends yet");
  assert.ok((await write("brandon", "profiles/brandon", profile({ friends: ["friend"] }))).ok);
  assert.ok((await read("friend", "profiles/brandon")).ok, "accepted friend can read");
  assert.equal((await read("stranger", "profiles/brandon")).ok, false);
  assert.equal((await write("friend", "profiles/brandon", profile({ nickname: "Hacked" }))).ok, false, "a friend can't change someone's profile");
});

test("accepting a request lets the receiver see the sender's card right away, and nothing more", async () => {
  await write("ben", "profiles/ben", profile({ nickname: "Ben" }));
  await write("ben", "friendRequests/ben_ava", request("ben", "ava"));
  assert.equal((await read("ava", "profiles/ben")).ok, false, "not before accepting");
  assert.ok((await updateFields("ava", "friendRequests/ben_ava", { status: "accepted" })).ok);
  assert.ok((await read("ava", "profiles/ben")).ok, "Ben agreed to share by sending the request");
  assert.equal((await read("ava", "users/ben")).ok, false, "still no access to Ben's applications or notes");
  assert.equal((await read("stranger", "profiles/ben")).ok, false);
  await write("ava", "friendRequests/ava_ben", request("ava", "ben"));
  assert.equal((await read("ben", "profiles/ava")).ok, false, "a pending request alone doesn't share the receiver's card");
});

test("profiles can only hold scores, in the right shapes", async () => {
  assert.equal((await write("brandon", "profiles/brandon", profile({ applied: { google: {} } }))).ok, false, "no application data");
  assert.equal((await write("brandon", "profiles/brandon", profile({ notes: "secret" }))).ok, false);
  assert.equal((await write("brandon", "profiles/brandon", profile({ nickname: "" }))).ok, false);
  assert.equal((await write("brandon", "profiles/brandon", profile({ nickname: "x".repeat(25) }))).ok, false);
  assert.equal((await write("brandon", "profiles/brandon", profile({ level: "3" }))).ok, false);
  assert.ok((await write("brandon", "profiles/brandon", profile({ title: null }))).ok);
});

test("friend codes: look one up, claim only for yourself, never list them", async () => {
  assert.ok((await write("brandon", "friendCodes/SWIPE-AB12", { uid: "brandon" })).ok);
  assert.equal((await write("friend", "friendCodes/SWIPE-ZZ99", { uid: "brandon" })).ok, false, "can't claim a code for someone else");
  assert.equal((await write("friend", "friendCodes/SWIPE-AB12", { uid: "friend" })).ok, false, "can't take over a claimed code");
  assert.equal((await write("friend", "friendCodes/not-a-code", { uid: "friend" })).ok, false);
  const lookup = await read("friend", "friendCodes/SWIPE-AB12");
  assert.ok(lookup.ok);
  assert.equal(lookup.body.fields.uid.stringValue, "brandon");
  assert.equal((await read(null, "friendCodes/SWIPE-AB12")).ok, false, "must be signed in");
  assert.equal((await read("friend", "friendCodes")).ok, false, "can't list every code");
});

test("friend requests: sent as yourself, seen only by the two players, accepted only by the receiver", async () => {
  assert.ok((await write("friend", "friendRequests/friend_brandon", request("friend", "brandon"))).ok);
  assert.equal((await write("friend", "friendRequests/brandon_friend", request("brandon", "friend"))).ok, false, "can't send as someone else");
  assert.equal((await write("friend", "friendRequests/x_brandon", request("friend", "brandon"))).ok, false, "id must match");
  assert.equal((await write("friend", "friendRequests/friend_friend", request("friend", "friend"))).ok, false, "not to yourself");
  assert.equal((await write("friend", "friendRequests/friend_brandon2", request("friend", "brandon2", { status: "accepted" }))).ok, false);
  assert.ok((await read("brandon", "friendRequests/friend_brandon")).ok);
  assert.equal((await read("stranger", "friendRequests/friend_brandon")).ok, false);
  assert.equal((await updateFields("friend", "friendRequests/friend_brandon", { status: "accepted" })).ok, false, "sender can't accept");
  assert.equal((await updateFields("brandon", "friendRequests/friend_brandon", { fromName: "Changed" })).ok, false, "only the status changes");
  assert.ok((await updateFields("brandon", "friendRequests/friend_brandon", { status: "accepted" })).ok);
  assert.equal((await remove("stranger", "friendRequests/friend_brandon")).ok, false);
  assert.ok((await remove("friend", "friendRequests/friend_brandon")).ok);
});

test("a player sees their incoming requests with a query, but not other people's", async () => {
  await write("friend", "friendRequests/friend_brandon", request("friend", "brandon"));
  const query = (uid, field, value) =>
    fetch(`${DOCUMENTS}:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenFor(uid)}` },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "friendRequests" }],
          where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: { stringValue: value } } },
        },
      }),
    });
  const incoming = await query("brandon", "to", "brandon");
  assert.ok(incoming.ok);
  assert.equal((await incoming.json()).filter((row) => row.document).length, 1);
  const outgoing = await query("friend", "from", "friend");
  assert.ok(outgoing.ok, "the sender can check on requests they sent");
  assert.equal((await outgoing.json()).filter((row) => row.document).length, 1);
  assert.equal((await query("stranger", "to", "brandon")).ok, false, "can't query someone else's requests");
});

// Accepts a challenge the way the app does: status and week, with the server's time as acceptedAt.
async function acceptChallenge(uid, path, fields = { status: "active", weekKey: "2026-11-30", toName: "Ben" }) {
  const response = await fetch(`${DOCUMENTS}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenFor(uid)}` },
    body: JSON.stringify({
      writes: [{
        update: { name: `projects/${PROJECT}/databases/(default)/documents/${path}`, fields: toValue(fields).mapValue.fields },
        updateMask: { fieldPaths: Object.keys(fields) },
        updateTransforms: [{ fieldPath: "acceptedAt", setToServerValue: "REQUEST_TIME" }],
      }],
    }),
  });
  return { ok: response.ok };
}

function challenge(from, to, overrides = {}) {
  return { from, to, fromName: "Ava", goal: 5, status: "pending", ...overrides };
}

async function makeFriends() {
  await write("ava", "profiles/ava", profile({ nickname: "Ava", friends: ["ben"] }));
  await write("ben", "profiles/ben", profile({ nickname: "Ben", friends: ["ava"] }));
}

test("challenges: only friends can send one, one per pair, and only the two players see it", async () => {
  await makeFriends();
  assert.equal((await write("stranger", "challenges/stranger_ava", challenge("stranger", "ava"))).ok, false, "strangers can't challenge you");
  assert.equal((await write("ava", "challenges/ava_ben", challenge("ava", "ben", { goal: 7 }))).ok, false, "goal is 5, 10, or 15");
  assert.equal((await write("ava", "challenges/ava_ben", challenge("ava", "ben", { status: "active" }))).ok, false, "starts pending");
  assert.equal((await write("ava", "challenges/ben_ava", challenge("ben", "ava"))).ok, false, "can't send as someone else");
  assert.ok((await write("ava", "challenges/ava_ben", challenge("ava", "ben"))).ok);
  assert.equal((await write("ben", "challenges/ben_ava", challenge("ben", "ava", { fromName: "Ben" }))).ok, false, "only one challenge per pair");
  assert.equal((await write("ava", "challenges/ava_ben", challenge("ava", "ben", { goal: 10 }))).ok, false, "can't replace a sent challenge");
  assert.ok((await read("ben", "challenges/ava_ben")).ok);
  assert.equal((await read("stranger", "challenges/ava_ben")).ok, false);
});

test("challenges: the receiver accepts, then each player reports only their own progress", async () => {
  await makeFriends();
  await write("ava", "challenges/ava_ben", challenge("ava", "ben"));
  assert.equal((await updateFields("ava", "challenges/ava_ben", { fromCount: 3 })).ok, false, "no progress before it's accepted");
  assert.equal((await acceptChallenge("ava", "challenges/ava_ben")).ok, false, "the sender can't accept");
  assert.equal((await updateFields("ben", "challenges/ava_ben", { status: "active", weekKey: "2026-11-30", toName: "Ben" })).ok, false, "accepting needs the server's time");
  assert.ok((await acceptChallenge("ben", "challenges/ava_ben")).ok);
  assert.ok((await updateFields("ava", "challenges/ava_ben", { fromCount: 3 })).ok);
  assert.ok((await updateFields("ben", "challenges/ava_ben", { toCount: 5, toReachedAt: "2026-12-02T15:00:00.000Z" })).ok);
  assert.equal((await updateFields("ben", "challenges/ava_ben", { fromCount: 0 })).ok, false, "can't change the other player's count");
  assert.equal((await updateFields("ava", "challenges/ava_ben", { goal: 15 })).ok, false, "the goal is fixed");
  assert.equal((await updateFields("ava", "challenges/ava_ben", { fromCount: "lots" })).ok, false);
  assert.equal((await remove("ava", "challenges/ava_ben")).ok, false, "can't delete a race in progress");
  assert.ok((await updateFields("ava", "challenges/ava_ben", { fromSeen: true })).ok);
  assert.equal((await remove("ava", "challenges/ava_ben")).ok, false, "not until both players have seen the result");
  assert.ok((await updateFields("ben", "challenges/ava_ben", { toSeen: true })).ok);
  assert.ok((await remove("ben", "challenges/ava_ben")).ok);
});

test("challenges: pending ones can be declined or cancelled; old finished ones can be cleared", async () => {
  await makeFriends();
  await write("ava", "challenges/ava_ben", challenge("ava", "ben"));
  assert.equal((await remove("stranger", "challenges/ava_ben")).ok, false);
  assert.ok((await remove("ben", "challenges/ava_ben")).ok, "declined");
  const longAgo = { ...challenge("ava", "ben", { status: "active", weekKey: "2026-10-05" }), fromSeen: true };
  const admin = await call("PATCH", "challenges/ava_ben", "admin", {
    fields: { ...toValue(longAgo).mapValue.fields, acceptedAt: { timestampValue: "2026-10-06T12:00:00Z" } },
  });
  assert.ok(admin.ok);
  assert.equal((await remove("ben", "challenges/ava_ben")).ok, false, "Ben hasn't seen the result");
  assert.ok((await remove("ava", "challenges/ava_ben")).ok, "Ava saw it weeks ago, so she can clear it");
});

test("cheers: only friends cheer, as themselves, and only the two players see it", async () => {
  await makeFriends();
  await write("stranger", "profiles/stranger", profile({ nickname: "Stranger" }));
  const cheer = (from, to, overrides = {}) => ({ from, to, fromName: "Ava", momentId: "streak-7-2026-12-05", ...overrides });
  assert.ok((await write("ava", "cheers/ava_ben_streak-7-2026-12-05", cheer("ava", "ben"))).ok);
  assert.equal((await write("stranger", "cheers/stranger_ben_streak-7-2026-12-05", cheer("stranger", "ben"))).ok, false, "strangers can't cheer");
  assert.equal((await write("ava", "cheers/ben_ava_streak-7-2026-12-05", cheer("ben", "ava"))).ok, false, "can't cheer as someone else");
  assert.equal((await write("ava", "cheers/ava_ben_other", cheer("ava", "ben"))).ok, false, "id must match");
  assert.equal((await write("ava", "cheers/ava_ben_streak-7-2026-12-05", cheer("ava", "ben", { fromName: "Changed" }))).ok, false, "can't change a cheer");
  assert.ok((await read("ben", "cheers/ava_ben_streak-7-2026-12-05")).ok);
  assert.equal((await read("stranger", "cheers/ava_ben_streak-7-2026-12-05")).ok, false);
  assert.equal((await remove("stranger", "cheers/ava_ben_streak-7-2026-12-05")).ok, false);
  assert.ok((await remove("ben", "cheers/ava_ben_streak-7-2026-12-05")).ok);
});

test("profiles can share up to 10 moments", async () => {
  const moment = { id: "level-5-2026-12-05", type: "level", value: 5, day: "2026-12-05", at: "2026-12-05T15:00:00.000Z" };
  assert.ok((await write("brandon", "profiles/brandon", profile({ moments: [moment], trophies: ["first-steps", "hat-trick"] }))).ok);
  assert.equal((await write("brandon", "profiles/brandon", profile({ moments: Array(11).fill(moment) }))).ok, false);
});

test("a copy of the app with an older data format can't save over newer progress", async () => {
  assert.ok((await write("ava", "users/ava", { applied: {} })).ok, "accounts from before versions still save");
  assert.ok((await write("ava", "users/ava", { applied: {}, version: 1 })).ok);
  assert.equal((await write("ava", "users/ava", { applied: {} })).status, 403);
  assert.ok((await write("ava", "users/ava", { applied: {}, version: 1 })).ok);
  assert.equal((await write("ben", "users/ava", { applied: {}, version: 2 })).status, 403);
  assert.ok((await remove("ava", "users/ava")).ok);
});

// Sends feedback the way the app does, with the server filling in the time.
async function sendFeedback(uid, overrides = {}) {
  const fields = toValue({ face: "good", text: "Nice!", device: "phone", view: "discover", level: 2, ...overrides }).mapValue.fields;
  const name = `projects/${PROJECT}/databases/(default)/documents/feedback/note`;
  const headers = { "Content-Type": "application/json", ...(uid && { Authorization: `Bearer ${tokenFor(uid)}` }) };
  const write = { update: { name, fields }, updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }] };
  return (await fetch(`${DOCUMENTS}:commit`, { method: "POST", headers, body: JSON.stringify({ writes: [write] }) })).ok;
}

test("feedback: guests can send it, but only the owner can read or delete it", async () => {
  await write("admin", "owners/brandon", { name: "owner" });
  assert.ok(await sendFeedback(null));
  assert.equal(await sendFeedback(null, { text: "Changed" }), false, "can't change it once sent");
  for (const uid of [null, "ava"]) {
    assert.equal((await read(uid, "feedback/note")).ok, false);
    assert.equal((await read(uid, "feedback")).ok, false);
    assert.equal((await remove(uid, "feedback/note")).ok, false);
  }
  assert.ok((await read("brandon", "feedback")).ok);
  assert.ok((await remove("brandon", "feedback/note")).ok);
  assert.ok(await sendFeedback("ava"), "players with accounts can send it too");
});

test("feedback with anything unexpected in it is refused", async () => {
  for (const bad of [{ face: "angry" }, { text: "a".repeat(501) }, { text: 5 }, { device: "fridge" }, { view: "admin" }, { level: 0 }, { email: "a@x.edu" }]) {
    assert.equal(await sendFeedback(null, bad), false, JSON.stringify(bad).slice(0, 40));
  }
  assert.equal((await write(null, "feedback/note", { face: "good", text: "", device: "phone", view: "stats", level: 1 })).ok, false, "needs the server's time");
});

test("no one can make themselves an owner", async () => {
  await write("admin", "owners/brandon", { name: "owner" });
  assert.equal((await write("ava", "owners/ava", { name: "owner" })).ok, false);
  assert.equal((await read("ava", "owners/brandon")).ok, false);
  assert.equal((await remove("brandon", "owners/brandon")).ok, false);
  assert.ok((await read("brandon", "owners/brandon")).ok);
});

// One all-or-nothing step, like the transaction in delete-account-api.js.
async function removeTogether(uid, paths) {
  const writes = paths.map((path) => ({ delete: `projects/${PROJECT}/databases/(default)/documents/${path}` }));
  const response = await fetch(`${DOCUMENTS}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenFor(uid)}` },
    body: JSON.stringify({ writes }),
  });
  return response.ok;
}

test("deleting an account removes everything of the player's, races underway included, and nothing of anyone else's", async () => {
  await makeFriends();
  await write("ava", "users/ava", { applied: {} });
  await write("ava", "friendCodes/SWIPE-AV42", { uid: "ava" });
  await write("ava", "challenges/ava_ben", challenge("ava", "ben"));
  const active = { ...challenge("ava", "ben", { status: "active", weekKey: "2026-12-07" }) };
  await call("PATCH", "challenges/ava_ben", "admin", { fields: { ...toValue(active).mapValue.fields, acceptedAt: { timestampValue: new Date().toISOString() } } });
  assert.equal((await remove("ava", "challenges/ava_ben")).ok, false, "a race underway can't just be dropped");
  const everything = ["users/ava", "friendCodes/SWIPE-AV42", "challenges/ava_ben", "profiles/ava"];
  assert.equal(await removeTogether("ben", everything), false, "only by the player themselves");
  assert.equal(await removeTogether("ava", [...everything, "profiles/ben"]), false, "not a friend's card");
  assert.ok((await read("ava", "users/ava")).ok, "all or nothing");
  assert.ok(await removeTogether("ava", everything));
  for (const path of everything) assert.equal((await read("admin", path)).status, 404, path);
  assert.equal((await read("ben", "profiles/ava")).ok, false, "Ben's app takes this to mean she's gone");
  assert.ok((await read("ben", "profiles/ben")).ok);
});
