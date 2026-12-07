import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_TEXT_LENGTH, buildFeedback, faceCounts } from "../feedback.js";

const FORM = { face: "good", text: "  Nice!  ", screenWidth: 375, view: "discover", level: 2 };

test("feedback holds only the face, message, device, tab, and level", () => {
  assert.deepEqual(buildFeedback({ ...FORM, email: "someone@example.test" }), { face: "good", text: "Nice!", device: "phone", view: "discover", level: 2 });
  assert.equal(buildFeedback({ ...FORM, screenWidth: 1280 }).device, "laptop");
});

test("a face is needed but a message isn't, and long messages are cut to the limit", () => {
  assert.equal(buildFeedback({ ...FORM, face: null }), null);
  assert.equal(buildFeedback({ ...FORM, text: "" }).text, "");
  assert.equal(buildFeedback({ ...FORM, text: "a".repeat(900) }).text.length, MAX_TEXT_LENGTH);
});

test("the owner's page counts each face", () => {
  const counts = faceCounts([{ face: "love" }, { face: "love" }, { face: "confused" }]);
  assert.deepEqual(
    counts.map(({ count }) => count),
    [1, 0, 2],
  );
});
