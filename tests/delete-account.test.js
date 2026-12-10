import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyAnswers } from "../answers.js";
import { isConfirmed, whatGoes } from "../delete-account.js";

const empty = () => ({ applied: {}, saved: {}, contacts: {}, resume: { text: "" }, answers: emptyAnswers() });

test("the list names what's really in the account, and only that", () => {
  assert.deepEqual(whatGoes(empty(), null), ["Your level, coins, and trophies", "Your login"]);
  const full = { ...empty(), applied: { a: {}, b: {} }, saved: { b: "2026-12-01", c: "2026-12-01" }, contacts: { m: {} }, resume: { text: "Barista" } };
  full.answers.custom[0].answer = "Because I care";
  assert.deepEqual(whatGoes(full, 3).slice(0, 6), [
    "2 applications, with their notes and dates",
    "1 saved internship",
    "Your resume",
    "1 contact",
    "Your saved answers",
    "Your leaderboard card, friend code, and list of 3 friends",
  ]);
  assert.ok(whatGoes(empty(), 0).includes("Your leaderboard card, friend code, and friends list"));
});

test("only the whole word counts, in any capitals", () => {
  for (const text of ["DELETE", "delete", " Delete "]) assert.ok(isConfirmed(text), text);
  for (const text of ["", "DELET", "DELETE ME", "yes"]) assert.equal(isConfirmed(text), false, text);
});
