// The "Your year" filter. Almost no postings say which school year they want,
// so nothing is hidden unless a posting clearly rules the player out (for
// example, Master's or PhD only for an undergrad). Programs made for first- and
// second-years are marked so freshmen and sophomores can find them.

export const SCHOOL_YEARS = [
  { id: "all", name: "Any year" },
  { id: "freshman", name: "Freshman" },
  { id: "sophomore", name: "Sophomore" },
  { id: "junior", name: "Junior" },
  { id: "senior", name: "Senior" },
  { id: "grad", name: "Grad student" },
];

const UNDERGRAD_YEARS = new Set(["freshman", "sophomore", "junior", "senior"]);
const UNDERCLASS_YEARS = new Set(["freshman", "sophomore"]);
const UNDERGRAD_DEGREES = new Set(["Bachelor's", "Associate's"]);

// "Senior Data Scientist Intern" is about the role, not the school year, so only
// phrases that clearly mean students in a year (or a degree) count. Graduate
// degrees count by name too: an "MSW ... 2nd Year" internship is for grad students.
const GRAD_TITLE = /\b(graduate students?|graduate[- ]level|master'?s students?|mba|msw|mph|mpa|ph\.?d|doctoral|law students?)\b/i;
const UPPERCLASS_TITLE = /\b(rising (juniors?|seniors?)|juniors? (and|or|&|\/) seniors?|(3rd|4th|third|fourth)[- ]year)\b/i;
// Program names like Discovery or Insight only count with "program", "day", "week", or
// "series" after them, since "drug discovery intern" or "customer insights" mean something
// else. Externships aren't counted: nursing externs, for example, are usually upper-year.
const UNDERCLASS_TITLE =
  /\b(freshm[ae]n|sophomores?|first[- ]year|1st[- ]year|second[- ]year|2nd[- ]year|(explore|discovery|insight) (programs?|days?|weeks?|series)|early insight)\b/i;

/** What a posting says about school years, worked out once when postings load. */
export function yearInfo(posting) {
  const title = posting.title ?? "";
  const degrees = posting.degrees ?? [];
  const gradOnly = (degrees.length > 0 && !degrees.some((degree) => UNDERGRAD_DEGREES.has(degree))) || GRAD_TITLE.test(title);
  return {
    gradOnly,
    upperclassOnly: !gradOnly && UPPERCLASS_TITLE.test(title),
    underclassProgram: !gradOnly && UNDERCLASS_TITLE.test(title),
  };
}

/** Whether a posting clearly isn't open to a student in this year. */
export function excludedForYear(info, year) {
  if (UNDERGRAD_YEARS.has(year) && info.gradOnly) return true;
  if (UNDERCLASS_YEARS.has(year) && info.upperclassOnly) return true;
  if (year === "grad" && info.underclassProgram) return true;
  return false;
}

/** Whether to badge a posting as a program for underclassmen (and show it first). */
export function isUnderclassPick(info, year) {
  return UNDERCLASS_YEARS.has(year) && info.underclassProgram;
}
