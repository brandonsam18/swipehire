import assert from "node:assert/strict";
import { test } from "node:test";
import { detectSkills, emptyResume, matchPosting, resumeSkills, stateCodeFrom } from "../resume.js";

const DATA_RESUME = `Jordan Lee — University of Illinois, Statistics and Computer Science
Skills: Python, SQL, Excel, Tableau, pandas, machine learning (scikit-learn)
Experience: Data Analytics Intern — built dashboards in Tableau.`;

const NURSING_RESUME = `Sam Rivera — BSN Nursing student. CNA certified, CPR/BLS.
Clinical rotations: patient care at Carle Hospital. Volunteer at community health fair.`;

function posting(title, fieldId, states = [], remote = false) {
  return { title, fieldId, stateCodes: new Set(states), isRemoteUs: remote };
}

test("skills are picked out of resume text, in any field", () => {
  const data = detectSkills(DATA_RESUME);
  for (const id of ["python", "sql", "excel", "data-analysis", "machine-learning"]) assert.ok(data.includes(id), id);
  const nursing = detectSkills(NURSING_RESUME);
  for (const id of ["patient-care", "cpr", "community"]) assert.ok(nursing.includes(id), id);
  assert.ok(!nursing.includes("python"));
});

test("players can remove a wrong skill and add their own", () => {
  const resume = { ...emptyResume(), text: DATA_RESUME, removed: ["excel"], added: ["Spanish", "spanish", "tableau prep"] };
  const names = resumeSkills(resume).map((skill) => skill.name);
  assert.ok(!names.includes("Excel"));
  assert.ok(names.includes("Spanish"), "a listed skill can be added by name");
  assert.ok(names.includes("tableau prep"), "any phrase can be added");
});

test("a data resume ranks data roles above unrelated ones, with reasons", () => {
  const skills = resumeSkills({ ...emptyResume(), text: DATA_RESUME });
  const dataJob = matchPosting(posting("Data Analyst Intern", "computing"), skills);
  const nurseJob = matchPosting(posting("Student Nurse Intern", "healthcare"), skills);
  assert.ok(dataJob.score > nurseJob.score + 40, `${dataJob.score} vs ${nurseJob.score}`);
  assert.ok(dataJob.score <= 100);
  assert.ok(dataJob.reasons.includes("SQL"));
});

test("a nursing resume ranks nursing roles first", () => {
  const skills = resumeSkills({ ...emptyResume(), text: NURSING_RESUME });
  const nurseJob = matchPosting(posting("Student Nurse Intern", "healthcare"), skills);
  const softwareJob = matchPosting(posting("Software Engineer Intern", "computing"), skills);
  assert.ok(nurseJob.score > softwareJob.score);
  assert.ok(nurseJob.reasons.includes("Patient care"));
});

test("postings near home or remote get a small boost", () => {
  const skills = resumeSkills({ ...emptyResume(), text: DATA_RESUME });
  const home = matchPosting(posting("Data Analyst Intern", "computing", ["IL"]), skills, "IL");
  const away = matchPosting(posting("Data Analyst Intern", "computing", ["CA"]), skills, "IL");
  assert.equal(home.score - away.score, 10);
  assert.ok(home.reasons.includes("in IL"));
  assert.equal(stateCodeFrom("Urbana, IL"), "IL");
  assert.equal(stateCodeFrom("Illinois"), "IL");
  assert.equal(stateCodeFrom(""), null);
});

test("with no resume, nothing is scored", () => {
  assert.deepEqual(matchPosting(posting("Data Analyst Intern", "computing"), []), { score: 0, reasons: [] });
});
