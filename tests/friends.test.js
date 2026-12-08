import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PRIVATE_TROPHY_IDS,
  cardChanged,
  cleanNickname,
  friendsSections,
  generateFriendCode,
  normalizeFriendCode,
  playerScores,
  raceRecord,
  racesToAnswer,
  rankLeaderboard,
  requestsToAnswer,
  scoreCard,
  sharedTrophies,
  suggestedNickname,
} from "../friends.js";
import { computeProgress } from "../game.js";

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
  const progress = {
    level: 3,
    xp: 1800,
    currentStreak: 4,
    bestStreak: 9,
    weekly: { challenges: [{ done: true }, { done: false }, { done: true }] },
    achievements: [{ id: "first-steps", unlocked: true }],
  };
  const applications = [
    { at: new Date(2026, 11, 1).toISOString(), company: "Google", notes: "secret" },
    { at: new Date(2026, 11, 4).toISOString(), company: "Stripe" },
    { at: new Date(2026, 10, 20).toISOString(), company: "Old" },
  ];
  const card = scoreCard({ progress, applications, nickname: "Brandon", friendCode: "SWIPE-AB12", friends: ["f1"], title: "Swipe Master", now: NOW });
  assert.deepEqual(Object.keys(card).sort(), ["bestStreak", "currentStreak", "friendCode", "friends", "level", "nickname", "title", "trophies", "weekApplications", "weekKey", "weeklyDone", "xp"]);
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

test("score cards share trophies, but never the private ones", () => {
  const at = (hour) => new Date(2026, 11, 5, hour).toISOString();
  const applications = [1, 2, 3].map((index) => ({ at: at(9 + index), reached: { interview: at(15) }, metroIds: ["chicagoland"] }));
  const progress = computeProgress(applications, [], { now: NOW });
  const unlocked = progress.achievements.filter((trophy) => trophy.unlocked).map((trophy) => trophy.id);
  assert.ok(unlocked.includes("first-interview") && unlocked.includes("chicago-local"), "earned privately");
  const { trophies } = playerScores({ progress, applications, now: NOW });
  assert.ok(trophies.includes("first-steps") && trophies.includes("hat-trick"));
  for (const privateId of PRIVATE_TROPHY_IDS) assert.ok(!trophies.includes(privateId), `${privateId} stays private`);
  assert.deepEqual(sharedTrophies(["hat-trick", "first-steps", "made-up"]).map((trophy) => trophy.id), ["first-steps", "hat-trick"]);
});

test("race records count wins, losses, and ties against one friend or everyone", () => {
  const records = [
    { id: "me_ben_2026-11-23", outcome: "won" },
    { id: "ben_me_2026-11-30", outcome: "lost" },
    { id: "me_ben_2026-12-07", outcome: "won" },
    { id: "ava_me_2026-11-30", outcome: "tie" },
  ];
  assert.deepEqual(raceRecord(records, "ben"), { won: 2, lost: 1, tie: 0 });
  assert.deepEqual(raceRecord(records, "ava"), { won: 0, lost: 0, tie: 1 });
  assert.deepEqual(raceRecord(records), { won: 2, lost: 1, tie: 1 });
  assert.deepEqual(raceRecord([], "ben"), { won: 0, lost: 0, tie: 0 });
});

test("the Friends tab leads with the leaderboard, unless something needs an answer or there are no friends yet", () => {
  assert.deepEqual(friendsSections({ friends: 2, toAnswer: 0, races: 0 }), ["leaderboard", "challenges", "activity", "addFriends"]);
  assert.deepEqual(friendsSections({ friends: 2, toAnswer: 1, races: 0 }).slice(0, 2), ["needsAnswer", "leaderboard"]);
  assert.equal(friendsSections({ friends: 0, toAnswer: 0, races: 0 })[0], "addFriends");
  assert.deepEqual(friendsSections({ friends: 0, toAnswer: 1, races: 0 }).slice(0, 2), ["needsAnswer", "addFriends"]);
  assert.deepEqual(friendsSections({ friends: 0, toAnswer: 0, races: 1 }), ["addFriends", "leaderboard", "challenges"]);
});

test("only unanswered requests from people who aren't friends yet need an answer", () => {
  const received = [
    { from: "new", status: "pending" },
    { from: "accepted", status: "accepted" },
    { from: "friend", status: "pending" },
  ];
  assert.deepEqual(requestsToAnswer(received, ["friend"]).map((request) => request.from), ["new"]);
});

test("only race invites sent to this player need an answer", () => {
  const challenges = [
    { id: "invite", from: "friend", to: "me", status: "pending" },
    { id: "sent", from: "me", to: "friend", status: "pending" },
    { id: "racing", from: "friend", to: "me", status: "active" },
  ];
  assert.deepEqual(racesToAnswer(challenges, "me").map((challenge) => challenge.id), ["invite"]);
});
