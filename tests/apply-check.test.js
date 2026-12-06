import assert from "node:assert/strict";
import { test } from "node:test";
import { openChecks } from "../apply-check.js";

const AT = "2026-12-06T12:00:00.000Z";

test("only untouched applications are asked about", () => {
  const applied = {
    untouched: { at: AT },
    "moved-on": { at: AT, stage: "interview" },
    "has-notes": { at: AT, notes: "Used my new resume" },
    "applied-again": { at: "2026-12-07T12:00:00.000Z" },
  };
  const checks = ["untouched", "moved-on", "has-notes", "applied-again", "un-marked"].map((id) => ({ id, at: AT }));
  assert.deepEqual(openChecks(checks, applied).map((check) => check.id), ["untouched"]);
});
