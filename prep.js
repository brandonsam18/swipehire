// Interview prep: a checklist for applications at the Online Assessment or
// Interview stage, with practice tips that fit the kind of role. Checked items
// are saved on the application (application.prep = { assessment: [ids], interview: [ids] }),
// and finishing a whole checklist earns a reward, like reaching a stage.

export const PREP_REWARD = { xp: 75, coins: 15 };
export const MAX_PREP_NOTES_LENGTH = 5000;

// What to practice, by role (from the job title) or, failing that, by field.
const PRACTICE_BY_ROLE = [
  { roleIds: ["software", "backend", "frontend", "full-stack", "mobile", "game", "qa-testing"], tip: "coding problems on arrays, strings, and hash maps, explaining your thinking out loud" },
  { roleIds: ["machine-learning"], tip: "ML basics (overfitting, evaluation metrics) plus one coding problem" },
  { roleIds: ["data-science", "data-engineering"], tip: "SQL queries, basic statistics, and walking through a past analysis" },
  { roleIds: ["quant"], tip: "probability puzzles and quick mental math" },
  { roleIds: ["hardware", "embedded", "robotics"], tip: "circuits or C basics, and one past project you can explain in detail" },
  { roleIds: ["cloud-infrastructure", "security"], tip: "networking and Linux basics, and how you'd debug an outage" },
  { roleIds: ["product"], tip: "a product design question, like “how would you improve an app you use?”" },
  { roleIds: ["design"], tip: "walking through a portfolio piece: the problem, your process, and the result" },
];
const PRACTICE_BY_FIELD = {
  business: "a short case or market-sizing question, and “why this company?”",
  marketing: "pitching a campaign idea for one of their products",
  arts: "walking through your portfolio and the story behind one piece",
  healthcare: "a patient-care or teamwork scenario, and why this field",
  science: "explaining a lab or research project to a non-expert",
  education: "a short lesson or how you'd handle a tough student situation",
  law: "summarizing a case or issue clearly, and why law",
  "social-impact": "why their mission matters to you, with a real example",
  engineering: "a past project: the problem, your design choices, and what you'd change",
  hospitality: "a difficult-customer scenario and how you'd handle it",
};
const GENERAL_PRACTICE = "common questions like “walk me through your resume” and “why this role?”";

/** What to practice for an application, from its roles or field. */
export function practiceTip(application) {
  const roleIds = application.roleIds ?? [];
  const byRole = PRACTICE_BY_ROLE.find((entry) => entry.roleIds.some((roleId) => roleIds.includes(roleId)));
  return byRole?.tip ?? PRACTICE_BY_FIELD[application.fieldId] ?? GENERAL_PRACTICE;
}

export const PREP_CHECKLISTS = {
  assessment: {
    title: "Online assessment prep",
    items: [
      { id: "posting", text: "Reread the posting and note the skills it lists" },
      { id: "practice", text: "Do 2–3 timed practice problems", practice: true },
      { id: "format", text: "Check the format: time limit, allowed languages or tools, and whether it's recorded" },
      { id: "setup", text: "Set up a quiet spot, a charger, and steady internet" },
      { id: "schedule", text: "Block off time to take it before the deadline" },
    ],
  },
  interview: {
    title: "Interview prep",
    items: [
      { id: "research", text: "Research the company: what they make, recent news, and the team" },
      { id: "intro", text: "Prepare your “tell me about yourself” (about a minute)" },
      { id: "practice", text: "Practice questions for this kind of role", practice: true },
      { id: "stories", text: "Prepare 2–3 stories for behavioral questions: a challenge, teamwork, a mistake" },
      { id: "questions", text: "Write 2–3 questions to ask them" },
      { id: "thank-you", text: "Send a thank-you note within a day afterward", afterward: true },
    ],
  },
};

/** Which checklist an application at a stage gets, or null if none. */
export function prepKind(stageId) {
  return stageId in PREP_CHECKLISTS ? stageId : null;
}

/** The checklist's items, with the practice item's tip filled in for this application. */
export function prepItems(kind, application) {
  return PREP_CHECKLISTS[kind].items.map((item) => (item.practice ? { ...item, tip: practiceTip(application) } : item));
}

/** How much of a checklist is done: { done, total, complete }. */
export function prepProgress(application, kind) {
  const checked = new Set(application.prep?.[kind] ?? []);
  const items = PREP_CHECKLISTS[kind].items;
  const done = items.filter((item) => checked.has(item.id)).length;
  return { done, total: items.length, complete: done === items.length };
}

/** Whether everything that comes before the interview or assessment is checked. */
export function isPrepReady(application, kind) {
  const checked = new Set(application.prep?.[kind] ?? []);
  return PREP_CHECKLISTS[kind].items.every((item) => item.afterward || checked.has(item.id));
}

/** The application with one item checked or unchecked. */
export function withPrepItem(application, kind, itemId, checked) {
  const current = new Set(application.prep?.[kind] ?? []);
  if (checked) current.add(itemId);
  else current.delete(itemId);
  return { ...application, prep: { ...application.prep, [kind]: [...current] } };
}

/** How many whole checklists are done across all applications (each earns PREP_REWARD). */
export function completedPrepCount(applications) {
  return applications.reduce(
    (total, application) => total + Object.keys(PREP_CHECKLISTS).filter((kind) => prepProgress(application, kind).complete).length,
    0,
  );
}
