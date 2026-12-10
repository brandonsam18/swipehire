// The "Import a list" panel: paste rows or choose a file, check what SwipeHire
// read (and which column is which), then add them all at once. The last import
// can be taken back from here.
import { dayKey, stageById } from "./game.js";
import { IMPORT_FIELDS, MAX_ROWS, describeCounts, readRows, readTable } from "./import-list.js";

const MAX_FILE_BYTES = 2_000_000;
const dialog = document.getElementById("import-dialog");
const startStep = document.getElementById("import-start");
const checkStep = document.getElementById("import-check");
const textBox = document.getElementById("import-text");
const fileInput = document.getElementById("import-file");
const errorText = document.getElementById("import-error");
const dayInput = document.getElementById("import-day");
const addButton = document.getElementById("import-add");

let app = null;
let table = null;
let columns = {};
let entries = [];

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const isReady = (entry) => !entry.problem && !entry.repeat;

function showStart() {
  startStep.hidden = false;
  checkStep.hidden = true;
  const last = app.lastImport();
  const row = document.getElementById("import-last");
  row.hidden = !last;
  if (!last) return;
  const day = new Date(last.at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  document.getElementById("import-last-text").textContent = `Your last import, on ${day}, added ${describeCounts(last.applied.length, last.saved.length)}.`;
}

function createRow(entry) {
  const item = createElement("li", `import-item${isReady(entry) ? "" : " import-skipped"}`);
  const icon = entry.problem ? "⚠️" : entry.repeat ? "↩️" : entry.saved ? "★" : "✓";
  const text = createElement("div", "import-item-text");
  text.append(createElement("strong", "", entry.company || "(no company)"), createElement("span", "", entry.title));
  const stage = entry.stages?.at(-1);
  const facts = [];
  if (entry.problem) facts.push(entry.problem);
  else if (entry.repeat) facts.push("Already in SwipeHire");
  else {
    facts.push(entry.saved ? "Saved for later" : `Applied ${new Date(entry.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`);
    if (stage) facts.push(`${stageById(stage).icon} ${stageById(stage).name}`);
    facts.push(...entry.remarks);
  }
  text.append(createElement("span", "import-facts", facts.join(" · ")));
  const mark = createElement("span", "import-icon", icon);
  mark.setAttribute("aria-hidden", "true");
  item.append(mark, text);
  return item;
}

function renderCheck() {
  const read = readRows(table, columns, { fallbackDay: dayInput.value });
  entries = app.match(read);
  const ready = entries.filter(isReady);
  const repeats = entries.filter((entry) => entry.repeat).length;
  const problems = entries.filter((entry) => entry.problem).length;
  const summary = [`${ready.length} ready`];
  if (repeats > 0) summary.push(`${repeats} already in SwipeHire`);
  if (problems > 0) summary.push(`${problems} can't be added yet`);
  document.getElementById("import-summary").textContent = summary.join(" · ");
  const leftOut = document.getElementById("import-left-out");
  leftOut.hidden = table.leftOut === 0;
  leftOut.textContent = `Only the first ${MAX_ROWS} rows fit in one import. Add these, then import the other ${table.leftOut.toLocaleString()}.`;

  // Stays while it's being used, so a day that was picked can be changed.
  document.getElementById("import-day-row").hidden = !dayInput.value && !entries.some((entry) => entry.needsDay);
  const order = (entry) => (entry.problem ? 0 : isReady(entry) ? 1 : 2);
  document.getElementById("import-list").replaceChildren(...[...entries].sort((a, b) => order(a) - order(b)).map(createRow));

  const saved = ready.filter((entry) => entry.saved).length;
  addButton.disabled = ready.length === 0;
  addButton.textContent = ready.length === 0 ? "Nothing to add" : `Add ${describeCounts(ready.length - saved, saved, { short: true })}`;
}

function renderColumns() {
  document.getElementById("import-columns").replaceChildren(
    ...IMPORT_FIELDS.map(({ id, name }) => {
      const label = createElement("label", "own-field", name);
      const select = createElement("select", "answer-input");
      select.append(new Option("Not in my list", ""), ...table.names.map((column, index) => new Option(column, index)));
      select.value = columns[id] ?? "";
      select.addEventListener("change", () => {
        if (select.value === "") delete columns[id];
        else columns[id] = Number(select.value);
        renderCheck();
      });
      label.append(select);
      return label;
    }),
  );
  // Opened when there's something to fix.
  document.getElementById("import-columns-box").open = columns.company === undefined || columns.title === undefined;
}

function checkText(text) {
  errorText.textContent = "";
  if (!text.trim()) {
    errorText.textContent = "Paste your rows first, or choose a file.";
    textBox.focus();
    return;
  }
  table = readTable(text);
  if (table.rows.length === 0) {
    errorText.textContent = "That only has column names. Copy the rows under them too.";
    return;
  }
  columns = { ...table.columns };
  dayInput.value = "";
  dayInput.max = dayKey(new Date());
  renderColumns();
  renderCheck();
  startStep.hidden = true;
  checkStep.hidden = false;
  dialog.scrollTop = 0;
  document.getElementById("import-summary").focus();
}

async function readFile(file) {
  if (/\.(xlsx?|numbers|ods|pdf)$/i.test(file.name)) throw new Error("SwipeHire can't open that kind of file. Copy the rows and paste them here, or save it as a CSV file first.");
  if (file.size > MAX_FILE_BYTES) throw new Error("That file is too big to be a list of applications. Copy the rows and paste them here instead.");
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Older versions of Excel save CSV files this way.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

async function chooseFile() {
  const [file] = fileInput.files;
  // So choosing the same file again still counts as a change.
  fileInput.value = "";
  if (!file) return;
  errorText.textContent = "";
  try {
    checkText(await readFile(file));
  } catch (error) {
    errorText.textContent = error.name === "Error" ? error.message : "Couldn't read that file. Copy the rows and paste them here instead.";
  }
}

export function openImport() {
  textBox.value = "";
  errorText.textContent = "";
  showStart();
  dialog.showModal();
}

/**
 * Wires up the panel. `match(entries)` marks repeats and listed postings, `add(entries)`
 * adds them, `lastImport()` is the latest import or null, and `undo()` takes it back,
 * returning whether it did.
 */
export function setUpImport(appHooks) {
  app = appHooks;
  document.getElementById("import-next").addEventListener("click", () => checkText(textBox.value));
  document.getElementById("import-back").addEventListener("click", showStart);
  document.getElementById("import-close").addEventListener("click", () => dialog.close());
  fileInput.addEventListener("change", chooseFile);
  dayInput.addEventListener("change", renderCheck);
  document.getElementById("import-undo").addEventListener("click", () => {
    if (app.undo()) dialog.close();
  });
  addButton.addEventListener("click", () => {
    dialog.close();
    app.add(entries.filter(isReady));
  });
}
