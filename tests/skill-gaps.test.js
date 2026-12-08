import assert from "node:assert/strict";
import { test } from "node:test";
import { computeProgress } from "../game.js";
import { emptyResume, resumeSkills } from "../resume.js";
import { LIST_KEY, buildSkills, skillsIn } from "../scripts/build-skills.mjs";
import { SKILL_REWARD, hasSkill, skillById, skillDays, skillGaps, withSkill } from "../skill-gaps.js";
import { JOB_SKILLS } from "../skill-list.js";
import { SKILLS } from "../resume.js";
import { coinsEarned } from "../shop.js";

const resumeWith = (text) => ({ ...emptyResume(), text });
const job = (id, ...kinds) => ({ id, roleKey: id, kinds });

test("skills are found by name, not by everyday words that look like them", () => {
  assert.deepEqual(skillsIn("Experience with Python, R, or C++. Excel and SQL a plus."), ["python", "c-plus-plus", "r-programming", "sql", "excel"]);
  assert.deepEqual(skillsIn("You excel in a fast-paced environment. Go above and beyond, react quickly, build trust, and spark ideas in R&D."), []);
  assert.deepEqual(skillsIn("JavaScript"), ["javascript"], "not Java");
});

test("every skill has a project, its own id, and a real match in resume.js if it names one", () => {
  assert.equal(new Set(JOB_SKILLS.map((skill) => skill.id)).size, JOB_SKILLS.length);
  for (const { id, project, matchId } of JOB_SKILLS) {
    assert.ok(project.length > 20, id);
    if (matchId) assert.ok(SKILLS.some((skill) => skill.id === matchId), id);
  }
});

test("a skill counts as known from the resume's text or once it's added, for every skill", () => {
  assert.ok(hasSkill(resumeWith("Skills: react, excel, R, Git"), skillById("react")));
  assert.ok(hasSkill(resumeWith("Skills: react, excel, R, Git"), skillById("r-programming")));
  assert.ok(hasSkill({ ...emptyResume(), added: ["docker"] }, skillById("docker")), "typed by the player");
  for (const skill of JOB_SKILLS) {
    assert.equal(hasSkill(emptyResume(), skill), false, skill.id);
    const resume = withSkill({ ...emptyResume(), removed: [skill.matchId ?? skill.name] }, skill);
    assert.ok(hasSkill(resume, skill), skill.id);
    assert.equal(resumeSkills(resume).length, 1, `${skill.id} counts for matching`);
  }
});

test("gaps come from jobs like the player's, most asked for first, without known or started skills", () => {
  const openJobs = [...Array.from({ length: 10 }, (_, index) => job(`web-${index}`, "frontend")), job("other-1", "quant"), { ...job("copy", "frontend"), roleKey: "web-0" }];
  const skillsByJob = Object.fromEntries(openJobs.map(({ id, kinds }) => [id, kinds[0] === "quant" ? ["rust"] : ["react", "python", "docker"]]));
  skillsByJob["web-0"] = ["react", "figma", "python", "docker", "typescript"];
  skillsByJob["web-1"] = ["figma", "python"];
  const found = skillGaps({
    ownJobs: [job("web-0", "frontend"), job("unreadable", "field:law")],
    openJobs,
    skillsByJob,
    resume: resumeWith("Python"),
    learning: { docker: { startedAt: "2026-12-01" } },
  });
  assert.deepEqual([found.kinds, found.jobCount, found.ownCount], [["frontend"], 10, 1]);
  assert.deepEqual(found.gaps.map(({ skill, count }) => [skill.id, count]), [["react", 9], ["figma", 2]], "one job asking isn't a gap");
  assert.deepEqual(found.gaps[1].ownIds, ["web-0"]);
  assert.deepEqual(found.gaps[1].otherIds, ["web-1"]);
});

test("with no readable jobs like theirs, there's nothing to count", () => {
  const found = skillGaps({ ownJobs: [job("a", "field:law")], openJobs: [job("b", "software")], skillsByJob: { b: ["python"] }, resume: emptyResume(), learning: {} });
  assert.deepEqual(found, { kinds: [], jobCount: 0, ownCount: 0, gaps: [] });
});

test("finishing skill quests pays once a day", () => {
  const learning = { sql: { doneDay: "2026-12-08" }, git: { doneDay: "2026-12-08" }, rust: { doneDay: "2026-12-07" }, aws: { startedAt: "x" } };
  assert.equal(skillDays(learning), 2);
  const [before, after] = [0, 2].map((days) => computeProgress([], [], { skillDays: days }));
  assert.equal(after.xp - before.xp, 2 * SKILL_REWARD.xp);
  assert.equal(coinsEarned(after) - coinsEarned(before) >= 2 * SKILL_REWARD.coins, true);
});

test("the skills file skips postings already read, loads each company once, and survives failures", async () => {
  const ashby = (id) => ({ id, url: `https://jobs.ashbyhq.com/acme/${id}` });
  const asked = [];
  const { file, failed } = await buildSkills({
    open: [ashby("a"), ashby("b"), { id: "read", url: "https://jobs.lever.co/x/1" }, { id: "down", url: "https://jobs.lever.co/x/2" }, { id: "workday", url: "https://acme.myworkdayjobs.com/1" }],
    closed: [{ id: "old" }],
    previous: { list: LIST_KEY, skills: { read: ["sql"], old: ["git"], gone: ["aws"] } },
    fetchJson: async (url) => {
      asked.push(url);
      if (url.includes("lever")) throw new Error("down");
      return { jobs: [{ id: "a", descriptionPlain: "We use Rust." }, { id: "b", descriptionPlain: "Be kind." }] };
    },
  });
  assert.deepEqual(file.skills, { read: ["sql"], old: ["git"], a: ["rust"], b: [] });
  assert.equal(asked.length, 2);
  assert.equal(failed, 1);
});
