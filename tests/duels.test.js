import assert from "node:assert/strict";
import { test } from "node:test";
import { bossFor } from "../bosses.js";
import { ALL_QUESTIONS, questionsFor } from "../duel-questions.js";
import { DUEL_REWARD, duelHealth, emptyDuels, isFullAnswer, mainField, mergeDuels, pickQuestions, questionText, withDuelDone, withRating } from "../duels.js";
import { FIELDS } from "../fields.js";
import { computeProgress } from "../game.js";
import { mergeProgress } from "../merge-progress.js";
import { coinsEarned } from "../shop.js";

const ids = (questions) => questions.map((question) => question.id);
const rateAll = (duels, questions, rating, day) => questions.reduce((current, { id }) => withRating(current, id, rating, "", new Date(2026, 11, day)), duels);

test("every field gets its own questions, and every question has a tip and its own id", () => {
  for (const { id } of FIELDS) {
    const picked = pickQuestions({}, id);
    assert.equal(new Set(ids(picked)).size, 5);
    const fromField = picked.filter((question) => question.isRole).length;
    assert.ok(id === "other" ? fromField === 0 : fromField >= 2, id);
  }
  assert.equal(pickQuestions({}, null).length, 5, "works before the first application");
  assert.equal(new Set(ids(ALL_QUESTIONS)).size, ALL_QUESTIONS.length);
  assert.ok(ALL_QUESTIONS.every((question) => question.text && question.tip));
});

test("shaky questions come back next time, and stop once they go well", () => {
  const first = pickQuestions({}, "computing");
  let duels = rateAll(emptyDuels(), first, "nailed", 1);
  duels = withRating(duels, first[1].id, "shaky", "", new Date(2026, 11, 1));
  duels = withRating(duels, first[4].id, "shaky", "", new Date(2026, 11, 1));
  const second = pickQuestions(duels.ratings, "computing");
  assert.deepEqual(ids(second.filter((question) => question.isBack)).sort(), [first[1].id, first[4].id].sort());
  assert.ok(!ids(second).includes(first[0].id), "ones that went well make room for new ones");
  assert.ok(!pickQuestions(rateAll(duels, second, "okay", 2).ratings, "computing").some((question) => question.isBack));
  assert.deepEqual(ids(pickQuestions(rateAll(emptyDuels(), first, "shaky", 1).ratings, "computing")).sort(), ids(first).sort(), "even all five");
});

test("there are always five questions, however many duels there have been", () => {
  let duels = emptyDuels();
  const asked = new Set();
  for (let day = 1; day <= 12; day++) {
    const questions = pickQuestions(duels.ratings, "law");
    assert.equal(questions.length, 5);
    for (const id of ids(questions)) asked.add(id);
    duels = rateAll(duels, questions, "okay", day);
  }
  assert.equal(asked.size, questionsFor("law").length, "and every question gets its turn");
});

test("better answers hit harder, and the boss lasts all five questions", () => {
  assert.equal(duelHealth([]), 100);
  assert.deepEqual([duelHealth(["shaky"]), duelHealth(["okay"]), duelHealth(["nailed"])], [90, 80, 70]);
  assert.equal(duelHealth(Array(4).fill("nailed")), 5);
  assert.equal(duelHealth(Array(5).fill("okay")), 0);
  assert.equal(duelHealth(["okay", "okay", "okay", "okay", "shaky"]), 10);
});

test("only the first finished duel each day pays", () => {
  const once = withDuelDone(emptyDuels(), "2026-12-08");
  assert.equal(withDuelDone(once, "2026-12-08").days.length, 1);
  const [before, after] = [0, withDuelDone(once, "2026-12-09").days.length].map((duelDays) => computeProgress([], [], { duelDays }));
  assert.equal(after.xp - before.xp, 2 * DUEL_REWARD.xp);
  assert.equal(coinsEarned(after) - coinsEarned(before), 2 * DUEL_REWARD.coins);
  assert.equal(after.currentStreak, 0, "streaks are for applying");
});

test("duels from two devices, or a guest and an account, are combined", () => {
  const phone = withDuelDone(withRating(emptyDuels(), "mistake", "shaky", "", new Date(2026, 11, 1)), "2026-12-01");
  const laptop = withDuelDone(withRating(emptyDuels(), "mistake", "nailed", "", new Date(2026, 11, 2)), "2026-12-02");
  assert.deepEqual(mergeProgress({ duels: emptyDuels() }, { duels: phone }, { duels: laptop }).duels.days.sort(), ["2026-12-01", "2026-12-02"]);
  const merged = mergeDuels(laptop, phone);
  assert.equal(merged.ratings.mistake.rating, "nailed");
  assert.equal(merged.days.length, 2);
  assert.deepEqual(mergeDuels(undefined, null), emptyDuels());
});

test("a duel uses the company's name when it's for an application", () => {
  const why = ALL_QUESTIONS.find((question) => question.id === "why-company");
  assert.match(questionText(why, "Meta"), /work at Meta\?/);
  assert.ok(!questionText(why).includes("{"));
  assert.ok(!bossFor("practice", "interview").name.includes("undefined"));
  assert.equal(mainField([{ fieldId: "law" }, { fieldId: "law" }, { fieldId: "arts" }, {}]), "law");
  assert.equal(mainField([]), null);
});

test("a few words, or nothing, only counts as shaky", () => {
  assert.equal(isFullAnswer(""), false);
  assert.equal(isFullAnswer("I worked hard"), false);
  assert.equal(isFullAnswer("I led a team of four and we shipped it early."), true);
  assert.equal(isFullAnswer("頑".repeat(60)), true, "languages without spaces");
});

test("the newest answer is saved to compare with next time, and a blank one doesn't erase it", () => {
  const once = withRating(emptyDuels(), "mistake", "shaky", "  I forgot a deadline.  ");
  assert.equal(once.ratings.mistake.answer, "I forgot a deadline.");
  assert.equal(withRating(once, "mistake", "shaky", " ").ratings.mistake.answer, "I forgot a deadline.");
  assert.equal(withRating(once, "mistake", "okay", "Better").ratings.mistake.answer, "Better");
});
