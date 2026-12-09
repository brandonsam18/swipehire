import assert from "node:assert/strict";
import { test } from "node:test";
import { howToAdd, isIosDevice, needsAccountFirst, shouldOffer } from "../home-screen.js";

const phone = { isPhone: true, isInstalled: false, applicationCount: 1, dismissed: false, isDemo: false };

test("the card shows on a phone's browser after the first application", () => {
  assert.equal(shouldOffer(phone), true);
});

test("the card stays away before applying, from the home screen icon, once dismissed, in the demo, and on laptops", () => {
  for (const change of [{ applicationCount: 0 }, { isInstalled: true }, { dismissed: true }, { isDemo: true }, { isPhone: false }]) {
    assert.equal(shouldOffer({ ...phone, ...change }), false, JSON.stringify(change));
  }
});

test("each phone gets the help it can use", () => {
  assert.equal(howToAdd({ canPrompt: true, isIos: false }), "prompt");
  assert.equal(howToAdd({ canPrompt: false, isIos: true }), "ios");
  assert.equal(howToAdd({ canPrompt: false, isIos: false }), "menu");
});

test("only guests on iPhones are told to make an account first", () => {
  assert.equal(needsAccountFirst({ isIos: true, isGuest: true }), true);
  assert.equal(needsAccountFirst({ isIos: true, isGuest: false }), false);
  assert.equal(needsAccountFirst({ isIos: false, isGuest: true }), false);
});

test("iPhones and iPads are recognized, including iPads that say they're a Mac", () => {
  assert.equal(isIosDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5), true);
  assert.equal(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), true);
  assert.equal(isIosDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), false);
  assert.equal(isIosDevice("Mozilla/5.0 (Linux; Android 15; Pixel 9)", 5), false);
});
