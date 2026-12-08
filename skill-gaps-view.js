// The skill gaps card in Stats, and the panel for one skill: the jobs that ask
// for it, "I know this", and its learning quest.
import { activity } from "./activity.js";
import { copyText } from "./answers-view.js";
import { isFullAnswer } from "./duels.js";
import { dayKey } from "./game.js";
import { GAPS_SHOWN, MAX_NOTE_LENGTH, MIN_JOBS, SKILL_REWARD, skillById, skillDays, withSkill } from "./skill-gaps.js";

const JOBS_SHOWN = 6;

const dialog = document.getElementById("skill-dialog");
const content = document.getElementById("skill-content");

// Set by setUpSkillGaps().
let app = null;
// Which skills each job asks for; loaded the first time the card is shown.
let skillsByJob = null;
let loading = false;
let loadFailed = false;
// Unfinished quest notes by skill id, so closing the panel doesn't lose them.
const drafts = new Map();

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createButton(text, className, onClick) {
  const button = createElement("button", className, text);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

const questOf = (skillId) => activity.learning[skillId];

async function load() {
  if (loading) return;
  loading = true;
  loadFailed = false;
  try {
    skillsByJob = await app.loadSkills();
  } catch {
    loadFailed = true;
  }
  loading = false;
  app.redraw();
}

// ---------- The panel for one skill ----------

function show(heading, ...elements) {
  document.getElementById("skill-heading").textContent = heading;
  content.replaceChildren(...elements);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function createJobs(title, ids) {
  const postings = ids.map(app.postingFor).filter(Boolean).slice(0, JOBS_SHOWN);
  if (postings.length === 0) return [];
  const list = createElement("ul", "skill-jobs");
  for (const posting of postings) {
    const link = createElement("a", "", `${posting.company_name}: ${posting.title}`);
    link.href = posting.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const item = createElement("li");
    item.append(link);
    list.append(item);
  }
  const more = ids.length > postings.length ? ` (${postings.length} of ${ids.length})` : "";
  return [createElement("h3", "cards-group-name", `${title}${more}`), list];
}

function knowIt(skill) {
  activity.resume = withSkill(activity.resume, skill);
  if (questOf(skill.id) && !questOf(skill.id).doneDay) delete activity.learning[skill.id];
  dialog.close();
  app.showToast(`✓ ${skill.name} added to your skills. Make sure it's on your real resume too.`, "info");
  app.changed();
}

function showGap({ skill, count, ownIds, otherIds }, jobCount) {
  const buttons = createElement("div", "cards-buttons");
  buttons.append(
    createButton("🎯 Learn it", "button applied-button", () => {
      activity.learning[skill.id] = { startedAt: new Date().toISOString() };
      app.changed();
      showQuest(skill);
    }),
    createButton("✓ I know this", "button button-secondary", () => knowIt(skill)),
  );
  show(
    skill.name,
    createElement("p", "cards-note", `${count} of ${jobCount} jobs like yours mention it.`),
    createElement("p", "skill-project", `🎯 A project to learn it: ${skill.project}`),
    buttons,
    ...createJobs("⭐ Your jobs that mention it", ownIds),
    ...createJobs("Other jobs like yours", otherIds),
  );
}

function finishQuest(skill, note) {
  const daysBefore = skillDays(activity.learning);
  activity.learning[skill.id] = { ...questOf(skill.id), doneDay: dayKey(new Date()), note };
  activity.resume = withSkill(activity.resume, skill);
  const paid = skillDays(activity.learning) > daysBefore;
  app.changed();
  showDone(skill, paid ? `+${SKILL_REWARD.xp} XP · +${SKILL_REWARD.coins} coins` : "Skill quests pay once a day, so this one is just for you.");
}

function showQuest(skill) {
  const note = createElement("textarea", "skill-note");
  note.id = "skill-note";
  note.maxLength = MAX_NOTE_LENGTH;
  note.placeholder = "I built…";
  note.value = drafts.get(skill.id) ?? "";
  const label = createElement("label", "cards-group-name", "Done? Write what you made (10 words or more)");
  label.htmlFor = note.id;
  const finishButton = createButton("✓ Finish quest", "button applied-button", () => finishQuest(skill, note.value.trim()));
  finishButton.disabled = !isFullAnswer(note.value);
  note.addEventListener("input", () => {
    drafts.set(skill.id, note.value);
    finishButton.disabled = !isFullAnswer(note.value);
  });
  const buttons = createElement("div", "cards-buttons");
  buttons.append(
    finishButton,
    createButton("✓ I already know this", "button button-secondary", () => knowIt(skill)),
    createButton("Drop quest", "button button-secondary", () => {
      delete activity.learning[skill.id];
      dialog.close();
      app.changed();
    }),
  );
  show(`🎯 Learn ${skill.name}`, createElement("p", "skill-project", skill.project), createElement("p", "cards-note", `Take as long as you need. Finishing earns ${SKILL_REWARD.xp} XP and ${SKILL_REWARD.coins} coins.`), label, note, buttons);
}

function showDone(skill, reward) {
  const { note } = questOf(skill.id);
  const copyButton = createButton("📋 Copy", "button applied-button", async () => {
    copyButton.textContent = (await copyText(note)) ? "✓ Copied" : "Couldn't copy";
  });
  const buttons = createElement("div", "cards-buttons");
  buttons.append(copyButton, createButton("Close", "button button-secondary", () => dialog.close()));
  show(
    `🎓 You learned ${skill.name}`,
    ...(reward ? [createElement("p", "cards-note", reward)] : []),
    createElement("p", "skill-project", note),
    createElement("p", "cards-note", "That's a good start for a line on your resume."),
    buttons,
  );
}

// ---------- The Stats card ----------

function createRow(name, detail, share, onClick) {
  const item = createElement("li");
  const button = createButton("", "skill-row", onClick);
  button.append(createElement("span", "skill-row-name", name), createElement("span", "skill-row-count", detail));
  if (share !== null) {
    const meter = createElement("span", "meter-track");
    const fill = createElement("span", "meter-fill");
    fill.style.width = `${Math.round(share * 100)}%`;
    meter.append(fill);
    button.append(meter);
  }
  item.append(button);
  return item;
}

function createGroup(title, rows) {
  if (rows.length === 0) return [];
  const list = createElement("ul", "skill-list");
  list.append(...rows);
  return [createElement("h3", "skill-group", title), list];
}

// What the card says about the jobs, as elements: a message, or the top gaps.
function createGaps() {
  const message = (text) => [createElement("p", "stats-card-subtitle", text)];
  if (!app.hasJobs() && app.isReady()) return message("Save or apply to a few internships to see which skills they look for.");
  if (loadFailed) return [...message("Couldn't load the skills. Check your connection and try again."), createButton("Try again", "button button-secondary", load)];
  if (!skillsByJob || !app.isReady()) {
    if (!skillsByJob) load();
    return message("Reading job descriptions…");
  }
  const { kindNames, jobCount, ownCount, gaps } = app.findGaps(skillsByJob);
  if (jobCount < MIN_JOBS) {
    return message("SwipeHire can't read enough descriptions of jobs like yours yet. This works best for computing, data, and hardware internships.");
  }
  const based = message(`Based on ${jobCount.toLocaleString()} jobs like yours (${kindNames.join(", ")})${ownCount ? `, including ${ownCount} you saved or applied to` : ""}. Other companies don't let SwipeHire read their descriptions.`);
  if (gaps.length === 0) return [...based, ...message("🎉 You have every skill they commonly mention.")];
  const { text, added } = activity.resume;
  const resumeHint = text || added.length ? [] : [...message("Add your resume so this can leave out what you already know."), createButton("📄 Add resume", "button button-secondary", app.openResume)];
  const rows = gaps.slice(0, GAPS_SHOWN).map((gap) => createRow(gap.skill.name, `${gap.count} of ${jobCount.toLocaleString()} jobs`, gap.count / jobCount, () => showGap(gap, jobCount)));
  return [...based, ...resumeHint, ...createGroup(text || added.length ? "Not on your resume" : "Mentioned most", rows)];
}

export function createSkillsCard() {
  const card = createElement("section", "stats-card");
  const quests = Object.entries(activity.learning).map(([id, quest]) => ({ skill: skillById(id), quest })).filter(({ skill }) => skill);
  const rowsFor = (isDone, detail, open) => quests.filter(({ quest }) => Boolean(quest.doneDay) === isDone).map(({ skill }) => createRow(skill.name, detail, null, () => open(skill)));
  card.append(
    createElement("h2", "stats-card-title", "🎯 Skill gaps"),
    ...createGaps(),
    ...createGroup("Learning now", rowsFor(false, "Open quest", showQuest)),
    ...createGroup("🎓 Learned", rowsFor(true, "What you made", (skill) => showDone(skill))),
  );
  return card;
}

/**
 * Wires up the panel.
 * @param callbacks `loadSkills()` loads job id -> skill ids; `isReady()` is whether internships have
 *   loaded; `hasJobs()` whether any are saved or applied to; `findGaps(skillsByJob)` is skillGaps()
 *   with `kindNames`; `postingFor(id)`; `openResume()`; `redraw()` updates the card;
 *   `changed()` saves and updates everything; `showToast(text, kind)`
 */
export function setUpSkillGaps(callbacks) {
  app = callbacks;
  document.getElementById("skill-close").addEventListener("click", () => dialog.close());
}
