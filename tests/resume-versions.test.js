import assert from "node:assert/strict";
import { test } from "node:test";
import { playerScores } from "../friends.js";
import { computeProgress, withStage } from "../game.js";
import { mergeProgress } from "../merge-progress.js";
import { emptyResume } from "../resume.js";
import {
  currentVersion,
  isNewestApplication,
  mergeResumes,
  nameProblem,
  versionOf,
  versionStats,
  withVersion,
  withVersionRenamed,
  withoutVersion,
} from "../resume-versions.js";

const AT = new Date(2026, 11, 1, 12).toISOString();
const sentWith = (resumeVersion, count) => Array.from({ length: count }, () => ({ at: AT, resumeVersion }));
const twoVersions = () => withVersion(withVersion(emptyResume(), "Software"), "Data");
const names = (resume) => resume.versions.map((version) => version.name);

test("new applications use the picked version, starting with the first one added", () => {
  assert.equal(currentVersion(emptyResume()), null);
  const resume = twoVersions();
  assert.equal(currentVersion(resume).name, "Software");
  assert.equal(currentVersion({ ...resume, currentVersion: "data" }).name, "Data");
});

test("renaming keeps a version's applications, and its old name can be used again", () => {
  const renamed = withVersion(withVersionRenamed(twoVersions(), "software", "  Backend  "), "Software");
  assert.deepEqual(names(renamed), ["Backend", "Data", "Software"]);
  assert.equal(versionOf({ resumeVersion: "software" }, renamed).name, "Backend");
  assert.equal(new Set(renamed.versions.map((version) => version.id)).size, 3);
});

test("blank and repeated names are refused", () => {
  assert.ok(nameProblem(twoVersions(), "   "));
  assert.ok(nameProblem(twoVersions(), "DATA "));
  assert.equal(nameProblem(twoVersions(), "DATA", "data"), "", "changing a version's own capitals is fine");
});

test("deleting the version being sent moves on to another, and its applications have none", () => {
  const resume = withoutVersion(twoVersions(), "software");
  assert.equal(currentVersion(resume).name, "Data");
  assert.equal(versionStats(sentWith("software", 3), resume).untagged, 3);
  assert.equal(currentVersion(withoutVersion(resume, "data")), null);
});

test("stats count what was sent and answered, and a rejection isn't moving forward", () => {
  const software = sentWith("software", 10);
  software[0] = withStage(software[0], "interview", new Date(2026, 11, 3));
  software[1] = withStage(software[1], "rejected", new Date(2026, 11, 3));
  const { versions, untagged } = versionStats([...software, ...sentWith("data", 9), { at: AT }], twoVersions());
  assert.deepEqual(versions[0], { id: "software", name: "Software", sent: 10, replied: 2, forwardPercent: 10, stillNeeded: 0 });
  assert.equal(versions[1].stillNeeded, 1, "9 is still too early to tell");
  assert.equal(untagged, 1);
});

test("only the newest application says which resume was used last", () => {
  const applied = { old: { at: "2026-11-01T12:00:00Z" }, newest: { at: "2026-12-01T12:00:00Z" } };
  assert.equal(isNewestApplication(applied.newest, applied), true);
  assert.equal(isNewestApplication(applied.old, applied), false);
});

test("versions added on two devices are all kept, and the same name is one version", () => {
  const base = { resume: emptyResume() };
  const phone = { resume: withVersion(withVersion(emptyResume(), "Software"), "Data") };
  const laptop = { resume: withVersion(withVersion(emptyResume(), "Software"), "Design") };
  assert.deepEqual(names(mergeProgress(base, phone, laptop).resume).sort(), ["Data", "Design", "Software"]);
});

test("a guest's versions move into their account with the rest", () => {
  const account = { ...withVersion(emptyResume(), "Software"), text: "Python" };
  const merged = mergeResumes(account, { ...twoVersions(), text: "Guest text" });
  assert.equal(merged.text, "Python");
  assert.deepEqual(names(merged), ["Software", "Data"]);
  assert.equal(mergeResumes(undefined, null), undefined);
});

test("friends never see resume versions", () => {
  const applications = sentWith("secret-version", 3);
  const scores = playerScores({ progress: computeProgress(applications, []), applications, title: null });
  assert.ok(!JSON.stringify(scores).includes("secret-version"));
});
