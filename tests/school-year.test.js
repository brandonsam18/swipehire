import assert from "node:assert/strict";
import { test } from "node:test";
import { excludedForYear, isUnderclassPick, yearInfo } from "../school-year.js";

function info(title, degrees = []) {
  return yearInfo({ title, degrees });
}

test("postings that don't say anything are open to every year", () => {
  const plain = info("Marketing Intern", ["Bachelor's"]);
  for (const year of ["all", "freshman", "sophomore", "junior", "senior", "grad"]) assert.equal(excludedForYear(plain, year), false, year);
});

test("Master's- or PhD-only postings are hidden for undergrads but not grad students", () => {
  for (const posting of [info("Research Intern", ["Master's", "PhD"]), info("Data Science Intern (PhD)"), info("Legal Intern 1st Year Law Students")]) {
    assert.equal(excludedForYear(posting, "sophomore"), true);
    assert.equal(excludedForYear(posting, "senior"), true);
    assert.equal(excludedForYear(posting, "grad"), false);
  }
  assert.equal(excludedForYear(info("Software Intern", ["Bachelor's", "Master's"]), "freshman"), false, "open to Bachelor's too");
});

test("'Senior' and 'Junior' as job levels don't count as school years", () => {
  const seniorRole = info("Senior Data Scientist Intern");
  assert.equal(excludedForYear(seniorRole, "freshman"), false);
  assert.equal(seniorRole.upperclassOnly, false);
});

test("rising junior and senior programs are hidden for freshmen and sophomores only", () => {
  const upperclass = info("Summer Analyst - Rising Seniors");
  assert.equal(excludedForYear(upperclass, "freshman"), true);
  assert.equal(excludedForYear(upperclass, "sophomore"), true);
  assert.equal(excludedForYear(upperclass, "junior"), false);
});

test("freshman and sophomore programs get the badge for underclassmen and are hidden for grad students", () => {
  for (const title of ["Google STEP Intern - Freshman/Sophomore", "Explore Program Intern", "Insight Week 2027", "CUNY Sophomore Internship Program", "Discovery Day for First-Year Students"]) {
    const program = info(title);
    assert.equal(isUnderclassPick(program, "freshman"), true, title);
    assert.equal(isUnderclassPick(program, "sophomore"), true, title);
    assert.equal(isUnderclassPick(program, "junior"), false, title);
    assert.equal(excludedForYear(program, "grad"), true, title);
  }
  const graduateFirstYear = info("Behavioral Health Internship - 1st Year Graduate Student");
  assert.equal(isUnderclassPick(graduateFirstYear, "freshman"), false, "a first-year grad program isn't for undergrad freshmen");
});

test("science and degree words that look like program names aren't badged", () => {
  // Both were wrongly badged in the first version.
  const msw = info("MSW Social Work Internship- 2nd Year");
  assert.equal(isUnderclassPick(msw, "sophomore"), false);
  assert.equal(excludedForYear(msw, "sophomore"), true, "an MSW internship is for grad students");
  assert.equal(isUnderclassPick(info("2027 Summer Intern - Synthetic Molecule Discovery Pharmaceutics"), "sophomore"), false);
  assert.equal(isUnderclassPick(info("Customer Insights Analyst Intern"), "freshman"), false);
  assert.equal(isUnderclassPick(info("2027 Summer Internship Program: AI/ML for Drug Discovery Intern"), "freshman"), false);
  assert.equal(isUnderclassPick(info("Nurse Extern I - Nursing Internship"), "freshman"), false);
  assert.equal(excludedForYear(info("Graduate-Level Behavioral Health Internship/Externship"), "junior"), true);
});
