import assert from "node:assert/strict";
import { test } from "node:test";
import { cardChanged, cleanNickname, generateFriendCode, normalizeFriendCode, rankLeaderboard, scoreCard, suggestedNickname } from "../friends.js";

// Saturday, December 5, 2026; its week started Monday, November 30.
const NOW = new Date(2026, 11, 5, 12, 0);

test("friend codes look like SWIPE-XXXX, without easily confused characters", () => {
  let seed = 0;
  const random = () => (seed++ % 32) / 32;
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = generateFriendCode(random);
    assert.match(code, /^SWIPE-[A-Z2-9]{4}$/);
    assert.doesNotMatch(code.slice(6), /[01OI]/);
  }
});

test("typed codes are tidied up, and anything else is rejected", () => {
  assert.equal(normalizeFriendCode("swipe-7kq4"), "SWIPE-7KQ4");
  assert.equal(normalizeFriendCode(" SWIPE 7KQ4 "), "SWIPE-7KQ4");
  assert.equal(normalizeFriendCode("7kq4"), "SWIPE-7KQ4");
  assert.equal(normalizeFriendCode("SWIPE-7KQ"), null);
  assert.equal(normalizeFriendCode("hello there"), null);
});

test("nicknames are trimmed, and must be 1 to 24 characters", () => {
  assert.equal(cleanNickname("  Brandon   S. "), "Brandon S.");
  assert.equal(cleanNickname("   "), null);
  assert.equal(cleanNickname("x".repeat(25)), null);
  assert.equal(suggestedNickname({ displayName: "Brandon Sam" }), "Brandon");
  assert.equal(suggestedNickname({ email: "b@x.edu" }), "");
});

test("a score card shares only scores: no applications, companies, or notes", () => {
  const progress = { level: 3, xp: 1800, currentStreak: 4, bestStreak: 9, weekly: { challenges: [{ done: true }, { done: false }, { done: true }] } };
  const applications = [
    { at: new Date(2026, 11, 1).toISOString(), company: "Google", notes: "secret" },
    { at: new Date(2026, 11, 4).toISOString(), company: "Stripe" },
    { at: new Date(2026, 10, 20).toISOString(), company: "Old" },
  ];
  const card = scoreCard({ progress, applications, nickname: "Brandon", friendCode: "SWIPE-AB12", friends: ["f1"], title: "Swipe Master", now: NOW });
  assert.deepEqual(Object.keys(card).sort(), ["bestStreak", "currentStreak", "friendCode", "friends", "level", "nickname", "title", "weekApplications", "weekKey", "weeklyDone", "xp"]);
  assert.equal(card.weekApplications, 2);
  assert.equal(card.weeklyDone, 2);
  assert.equal(card.weekKey, "2026-11-30");
  assert.ok(!JSON.stringify(card).includes("Google") && !JSON.stringify(card).includes("secret"));
});

test("unchanged score cards aren't saved again", () => {
  const card = { nickname: "B", level: 2, friends: ["a"], title: null };
  assert.equal(cardChanged(card, { ...card }), false);
  assert.equal(cardChanged(card, { ...card, level: 3 }), true);
  assert.equal(cardChanged(card, { ...card, friends: ["a", "b"] }), true);
  assert.equal(cardChanged(null, card), true);
});

test("the leaderboard ranks by this week, streak, or level, with shared ranks and medals", () => {
  const rows = [
    { id: "you", isYou: true, nickname: "Brandon", weekKey: "2026-11-30", weekApplications: 5, currentStreak: 3, xp: 900 },
    { id: "a", nickname: "Alex", weekKey: "2026-11-30", weekApplications: 8, currentStreak: 3, xp: 2000 },
    { id: "b", nickname: "Bea", weekKey: "2026-11-23", weekApplications: 20, currentStreak: 0, xp: 500 },
    { id: "c", nickname: "Cam", weekKey: "2026-11-30", weekApplications: 5, currentStreak: 1, xp: 100 },
  ];
  const week = rankLeaderboard(rows, "week", NOW);
  assert.deepEqual(week.map((row) => `${row.rank} ${row.nickname} ${row.score} ${row.medal}`), [
    "1 Alex 8 🥇",
    "2 Brandon 5 🥈",
    "2 Cam 5 🥈",
    "4 Bea 0 ",
  ]);
  assert.equal(week[0].unit, "applied");
  const streak = rankLeaderboard(rows, "streak", NOW);
  assert.deepEqual(streak.slice(0, 2).map((row) => `${row.rank} ${row.nickname}`), ["1 Brandon", "1 Alex"], "ties list you first");
  assert.equal(rankLeaderboard(rows, "level", NOW)[0].nickname, "Alex");
});
