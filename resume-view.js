// The Resume panel: paste resume text or pick a PDF (read in the browser with
// PDF.js), then review the skills SwipeHire found, removing wrong ones and
// adding missing ones. Best matches uses these skills (see resume.js). Below them,
// the player names the resume versions they send (see resume-versions.js).
import { activity, saveActivity } from "./activity.js";
import { SKILLS, detectSkills, resumeSkills } from "./resume.js";
import {
  MAX_VERSIONS,
  MAX_VERSION_NAME_LENGTH,
  currentVersion,
  nameProblem,
  versionsOf,
  withVersion,
  withVersionRenamed,
  withoutVersion,
} from "./resume-versions.js";

// PDF.js is only downloaded when someone picks a PDF.
const PDF_JS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.3.136/pdf.min.mjs";
const PDF_WORKER_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.3.136/pdf.worker.min.mjs";
const MAX_RESUME_LENGTH = 20000;
const MAX_PDF_BYTES = 5 * 1024 * 1024;
// Waits for a pause in typing before re-reading skills.
const TYPING_PAUSE_MS = 400;

const resumeDialog = document.getElementById("resume-dialog");
const resumeText = document.getElementById("resume-text");
const pdfInput = document.getElementById("resume-pdf");
const pdfStatus = document.getElementById("resume-pdf-status");
const skillList = document.getElementById("resume-skills");
const addSkillInput = document.getElementById("add-skill-input");
const versionList = document.getElementById("version-list");
const versionStatus = document.getElementById("version-status");
const addVersionInput = document.getElementById("add-version-input");

let onResumeChange = () => {};
let typingTimer = null;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function resumeChanged() {
  saveActivity();
  renderSkills();
  onResumeChange();
}

function renderSkills() {
  const resume = activity.resume;
  const skills = resumeSkills(resume);
  const detected = new Set(detectSkills(resume.text));
  document.getElementById("resume-skill-count").textContent = skills.length
    ? `${skills.length} skill${skills.length === 1 ? "" : "s"} used for Best matches`
    : "No skills yet. Paste your resume or add skills below.";
  skillList.replaceChildren(
    ...skills.map((skill) => {
      const chip = createElement("li", `skill-chip${detected.has(skill.id) ? "" : " added"}`);
      const remove = createElement("button", "skill-remove", "✕");
      remove.type = "button";
      remove.setAttribute("aria-label", `Remove ${skill.name}`);
      remove.addEventListener("click", () => {
        resume.added = resume.added.filter((id) => id !== skill.id);
        if (detected.has(skill.id)) resume.removed = [...new Set([...resume.removed, skill.id])];
        resumeChanged();
      });
      chip.append(createElement("span", "", skill.name), remove);
      return chip;
    }),
  );
}

// Adds a skill by name: one from the list if the name matches, or any phrase.
function addSkill(name) {
  const text = name.trim();
  if (!text) return;
  const resume = activity.resume;
  const known = SKILLS.find((skill) => skill.name.toLowerCase() === text.toLowerCase());
  const id = known ? known.id : text.slice(0, 40);
  resume.removed = resume.removed.filter((removedId) => removedId !== id);
  if (!resume.added.includes(id)) resume.added = [...resume.added, id];
  addSkillInput.value = "";
  resumeChanged();
}

// ---------- Resume versions ----------

function changeVersions(resume, message) {
  activity.resume = resume;
  versionStatus.textContent = message;
  renderVersions();
  resumeChanged();
}

function createVersionRow({ id, name }) {
  const row = createElement("li", "version-row");
  const pick = createElement("label", "version-pick");
  const radio = createElement("input");
  radio.type = "radio";
  radio.name = "current-version";
  radio.checked = currentVersion(activity.resume).id === id;
  radio.setAttribute("aria-label", `Sending ${name} now`);
  radio.addEventListener("change", () => {
    activity.resume.currentVersion = id;
    versionStatus.textContent = `✓ New applications get tagged ${name}`;
    saveActivity();
  });
  pick.append(radio);

  const nameInput = createElement("input", "answer-input");
  nameInput.type = "text";
  nameInput.maxLength = MAX_VERSION_NAME_LENGTH;
  nameInput.value = name;
  nameInput.setAttribute("aria-label", `Rename ${name}`);
  nameInput.addEventListener("change", () => {
    const problem = nameProblem(activity.resume, nameInput.value, id);
    if (problem) {
      versionStatus.textContent = problem;
      nameInput.value = name;
      return;
    }
    changeVersions(withVersionRenamed(activity.resume, id, nameInput.value), "✓ Renamed");
  });

  const deleteButton = createElement("button", "icon-button", "✕");
  deleteButton.type = "button";
  deleteButton.setAttribute("aria-label", `Delete ${name}`);
  deleteButton.addEventListener("click", () => {
    const used = Object.values(activity.applied).filter((application) => application.resumeVersion === id).length;
    const message = `Delete ${name}? ${used} application${used === 1 ? "" : "s"} sent with it will have no version, and Stats won't show it.`;
    if (used && !window.confirm(message)) return;
    changeVersions(withoutVersion(activity.resume, id), `Deleted ${name}`);
  });
  row.append(pick, nameInput, deleteButton);
  return row;
}

function renderVersions() {
  const versions = versionsOf(activity.resume);
  versionList.replaceChildren(...versions.map(createVersionRow));
  document.getElementById("version-hint").hidden = versions.length === 0;
  document.getElementById("add-version-form").hidden = versions.length >= MAX_VERSIONS;
}

function addVersion() {
  const problem = nameProblem(activity.resume, addVersionInput.value);
  if (problem) {
    versionStatus.textContent = problem;
    return;
  }
  const resume = withVersion(activity.resume, addVersionInput.value);
  addVersionInput.value = "";
  changeVersions(resume, `✓ Added ${resume.versions.at(-1).name}`);
}

// ---------- The panel ----------

async function readPdf(file) {
  const pdfjs = await import(PDF_JS_URL);
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const content = await (await pdf.getPage(pageNumber)).getTextContent();
    pages.push(content.items.map((item) => item.str).join(" "));
  }
  return pages.join("\n").replace(/[ \t]+/g, " ").trim();
}

async function handlePdf() {
  const file = pdfInput.files?.[0];
  pdfInput.value = "";
  if (!file) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    pdfStatus.textContent = "That isn't a PDF. Pick a .pdf file, or paste your resume text instead.";
    return;
  }
  if (file.size > MAX_PDF_BYTES) {
    pdfStatus.textContent = "That PDF is over 5 MB. Try a smaller file, or paste the text instead.";
    return;
  }
  pdfStatus.textContent = `Reading ${file.name}…`;
  try {
    const text = await readPdf(file);
    if (!text) {
      pdfStatus.textContent = "Couldn't find any text in that PDF (it may be a scanned image). Paste the text instead.";
      return;
    }
    activity.resume.text = text.slice(0, MAX_RESUME_LENGTH);
    activity.resume.fileName = file.name;
    resumeText.value = activity.resume.text;
    pdfStatus.textContent = `✓ Read ${file.name}. Check the text and skills below.`;
    resumeChanged();
  } catch {
    pdfStatus.textContent = "Couldn't read that PDF. Check your connection, or paste the text instead.";
  }
}

/** Opens the Resume panel. */
export function openResume() {
  resumeText.value = activity.resume.text;
  pdfStatus.textContent = activity.resume.fileName ? `From ${activity.resume.fileName}` : "";
  versionStatus.textContent = "";
  renderSkills();
  renderVersions();
  resumeDialog.showModal();
}

/** Opens the Resume panel at the versions. */
export function openResumeVersions() {
  openResume();
  document.getElementById("resume-versions").scrollIntoView();
}

/** Redraws the panel if it's open (for example, after logging in loads a different resume). */
export function refreshResume() {
  if (resumeDialog.open) openResume();
}

/** Wires up the panel. `changed()` runs after edits, so the deck can re-sort. */
export function setUpResume({ changed }) {
  onResumeChange = changed;
  resumeText.maxLength = MAX_RESUME_LENGTH;
  resumeText.addEventListener("input", () => {
    activity.resume.text = resumeText.value;
    clearTimeout(typingTimer);
    typingTimer = setTimeout(resumeChanged, TYPING_PAUSE_MS);
  });
  pdfInput.addEventListener("change", handlePdf);
  document.getElementById("add-skill-form").addEventListener("submit", (event) => {
    event.preventDefault();
    addSkill(addSkillInput.value);
  });
  addVersionInput.maxLength = MAX_VERSION_NAME_LENGTH;
  document.getElementById("add-version-form").addEventListener("submit", (event) => {
    event.preventDefault();
    addVersion();
  });
  const suggestions = document.getElementById("skill-suggestions");
  suggestions.replaceChildren(...SKILLS.map((skill) => new Option(skill.name)));
  for (const id of ["resume-close", "resume-done"]) {
    document.getElementById(id).addEventListener("click", () => resumeDialog.close());
  }
  resumeDialog.addEventListener("click", (event) => {
    if (event.target === resumeDialog) resumeDialog.close();
  });
}
