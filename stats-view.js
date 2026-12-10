// The Stats tab, in three sections. Progress has headline numbers, applications per
// week, the pipeline, and quick facts; Collection and Improve mostly hold cards made
// elsewhere. Everything uses the theme's accent color, drawn with plain elements
// so it works in every theme and on phones.
import { fieldById } from "./fields.js";
import { ENOUGH_TO_TELL } from "./resume-versions.js";
import { STATS_SECTIONS } from "./stats-sections.js";

const statsContent = document.getElementById("stats-content");

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDay(date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function createTile(label, value, note = "") {
  const tile = createElement("div", "stat-tile");
  tile.append(createElement("p", "stat-tile-label", label), createElement("p", "stat-tile-value", value));
  if (note) tile.append(createElement("p", "stat-tile-note", note));
  return tile;
}

function createCard(title, subtitle) {
  const card = createElement("section", "stats-card");
  card.append(createElement("h2", "stats-card-title", title));
  if (subtitle) card.append(createElement("p", "stats-card-subtitle", subtitle));
  return card;
}

// One row of a meter list: name, a bar against its whole, and the figures.
function createMeterRow(name, share, figure) {
  const row = createElement("li", "meter-row");
  const track = createElement("div", "meter-track");
  const fill = createElement("div", "meter-fill");
  fill.style.width = `${Math.max(0, Math.min(100, share))}%`;
  track.append(fill);
  row.append(createElement("span", "meter-name", name), track, createElement("span", "meter-figure", figure));
  return row;
}

// Applications per week as columns, with a tooltip on hover or keyboard focus
// and a table view, so no number is only reachable by hovering.
function createWeeklyChart(weeks) {
  const card = createCard("Applications per week", "The last 12 weeks. Hover or tab to a week for its count.");
  const max = Math.max(1, ...weeks.map((week) => week.count));
  const chart = createElement("div", "week-chart");
  const plot = createElement("div", "week-plot");
  const tooltip = createElement("div", "chart-tooltip");
  tooltip.hidden = true;
  const peak = weeks.reduce((best, week) => (week.count > best.count ? week : best), weeks[0]);

  weeks.forEach((week, index) => {
    const isThisWeek = index === weeks.length - 1;
    const column = createElement("button", `week-column${isThisWeek ? " current" : ""}`);
    column.type = "button";
    const label = `${isThisWeek ? "This week" : `Week of ${formatDay(week.monday)}`}: ${week.count} application${week.count === 1 ? "" : "s"}`;
    column.setAttribute("aria-label", label);
    const bar = createElement("span", "week-bar");
    bar.style.height = `${(week.count / max) * 100}%`;
    column.append(bar);
    // Values only on the tallest week and this week; the tooltip and table carry the rest.
    if (week.count > 0 && (week === peak || isThisWeek)) column.append(createElement("span", "week-value", String(week.count)));
    const show = () => {
      tooltip.hidden = false;
      tooltip.replaceChildren(createElement("strong", "", String(week.count)), document.createTextNode(` ${label.split(":")[0]}`));
      tooltip.style.left = `${((index + 0.5) / weeks.length) * 100}%`;
    };
    const hide = () => {
      tooltip.hidden = true;
    };
    column.addEventListener("pointerenter", show);
    column.addEventListener("focus", show);
    column.addEventListener("pointerleave", hide);
    column.addEventListener("blur", hide);
    plot.append(column);
  });

  const axis = createElement("div", "week-axis");
  weeks.forEach((week, index) => {
    // A label every third week (and this week) keeps them from crowding on phones.
    const show = index % 3 === 0 || index === weeks.length - 1;
    axis.append(createElement("span", "", show ? (index === weeks.length - 1 ? "Now" : formatDay(week.monday)) : ""));
  });
  chart.append(plot, tooltip, axis);

  const details = createElement("details", "stats-table-toggle");
  details.append(createElement("summary", "", "Show as a table"));
  const table = createElement("table", "stats-table");
  const head = createElement("tr");
  head.append(createElement("th", "", "Week of"), createElement("th", "", "Applications"));
  table.append(head);
  for (const week of weeks) {
    const row = createElement("tr");
    row.append(createElement("td", "", formatDay(week.monday)), createElement("td", "", String(week.count)));
    table.append(row);
  }
  details.append(table);
  card.append(chart, details);
  return card;
}

// How each resume version is doing, or an offer to add some once there's enough to compare.
function createResumeCard({ versions, untagged }, total, openVersions) {
  if (versions.length === 0 && total < ENOUGH_TO_TELL) return [];
  const card = createCard(
    "Which resume works",
    versions.length
      ? "“Moved forward” means an online assessment, interview, or offer. A rejection only counts as a reply, and newer applications may still hear back."
      : "Do you send more than one resume? Name each version to see which one gets more replies.",
  );
  const list = createElement("ul", "meter-list");
  for (const version of versions) {
    const counts = `${version.sent} sent · ${version.replied} replied`;
    if (version.stillNeeded === 0) {
      list.append(createMeterRow(version.name, version.forwardPercent, `${counts} · ${version.forwardPercent}% moved forward`));
      continue;
    }
    const row = createElement("li", "meter-row");
    row.append(
      createElement("span", "meter-name", version.name),
      createElement("span", "too-early-note", `Too early to tell: ${version.stillNeeded} more to go`),
      createElement("span", "meter-figure", counts),
    );
    list.append(row);
  }
  if (versions.length) card.append(list);
  if (versions.length && untagged) {
    card.append(createElement("p", "stats-card-subtitle resume-untagged", `${untagged} application${untagged === 1 ? " has" : "s have"} no version. You can set it in 📝 Details.`));
  }
  const button = createElement("button", "button button-secondary resume-versions-button", versions.length ? "📄 Edit versions" : "📄 Add versions");
  button.type = "button";
  button.addEventListener("click", openVersions);
  card.append(button);
  return [card];
}

/** The buttons that switch sections, with a dot on those in `withNews`. */
export function renderSectionButtons(current, withNews, choose) {
  document.getElementById("stats-sections").replaceChildren(
    ...STATS_SECTIONS.map(({ id, name }) => {
      const button = createElement("button", "stats-section-button", name);
      button.type = "button";
      button.setAttribute("aria-pressed", String(id === current));
      if (withNews.includes(id)) {
        const dot = createElement("span", "news-dot");
        dot.append(createElement("span", "visually-hidden", " (something new)"));
        button.append(dot);
      }
      button.addEventListener("click", () => choose(id));
      return button;
    }),
  );
}

/** The Progress section, from computeStats() and the player's streaks. */
function weekLabel(week, isThisWeek) {
  if (isThisWeek) return "This week";
  const [year, month, day] = week.split("-").map(Number);
  return formatDay(new Date(year, month - 1, day));
}

// The last few weeks of the weekly goal (see goal.js) as hit or missed, and weeks in a row.
function createGoalCard(goal, openGoal) {
  const inARow = goal.inARow > 0 ? `${goal.inARow} week${goal.inARow === 1 ? "" : "s"} in a row` : "No weeks in a row yet";
  const card = createCard("🎯 Weekly goal", goal.target === null ? "Your goal is off. Past weeks are still here." : `${goal.target} applications a week · ${inARow}`);
  const list = createElement("ul", "goal-weeks");
  for (const week of goal.history) {
    const isThisWeek = week.week === goal.week;
    const state = week.hit ? "hit" : isThisWeek ? "open" : "missed";
    const item = createElement("li", `goal-week ${state}`);
    const mark = { hit: "✓", open: "…", missed: "✗" }[state];
    const status = { hit: "reached", open: "in progress", missed: "missed" }[state];
    item.setAttribute("aria-label", `${weekLabel(week.week, isThisWeek)}: ${week.count} of ${week.target}, ${status}`);
    item.append(
      createElement("span", "goal-week-mark", mark),
      createElement("span", "goal-week-count", `${week.count}/${week.target}`),
      createElement("span", "goal-week-label", weekLabel(week.week, isThisWeek)),
    );
    list.append(item);
  }
  const change = createElement("button", "button button-secondary goal-change", goal.target === null ? "Set a goal" : "Change goal");
  change.type = "button";
  change.addEventListener("click", openGoal);
  card.append(list, change);
  return card;
}

// A fresh start for a hunt that's over, offer or not (see seasons.js).
function createSeasonCard(startSeason) {
  const card = createCard("🌱 Hunt over?", "Start a new season for next year's internships. Every application taught you something. Your level, coins, and trophies come with you, and this season's applications move to 📦 Past seasons in Browse.");
  const start = createElement("button", "button button-secondary", "🌱 Start a new season");
  start.type = "button";
  start.addEventListener("click", startSeason);
  card.append(start);
  return card;
}

/** `startSeason` is null until there have been enough applications for a new season to make sense. */
export function renderProgress(stats, { currentStreak, bestStreak, goal }, bossesBeaten, { startSeason = null, openGoal = () => {} } = {}) {
  if (stats.total === 0) {
    const empty = createElement("div", "stats-empty");
    empty.append(
      createElement("span", "deck-empty-icon", "📊"),
      createElement("p", "deck-empty-title", "Apply to a few internships to see your stats"),
      createElement("p", "deck-empty-text", "Swipe up in Discover when you apply. Your weekly progress, response rate, and pipeline will show up here."),
    );
    statsContent.replaceChildren(empty);
    return;
  }

  const tiles = createElement("div", "stat-tiles");
  tiles.append(
    createTile("Applications", stats.total.toLocaleString()),
    createTile("Response rate", `${stats.responseRate}%`, `${stats.heardBack} heard back`),
    createTile("Interview rate", `${stats.interviewRate}%`, `${stats.interviews} interview${stats.interviews === 1 ? "" : "s"}`),
    createTile("Offers", String(stats.offers)),
    createTile("Streak", `${currentStreak} day${currentStreak === 1 ? "" : "s"}`, `Best: ${bestStreak}`),
  );

  const pipeline = createCard("Your pipeline", "How many applications got at least this far.");
  const pipelineList = createElement("ul", "meter-list");
  for (const stage of stats.pipeline) {
    pipelineList.append(createMeterRow(stage.name, stage.percent, `${stage.count} · ${stage.percent}%`));
  }
  pipeline.append(pipelineList);
  if (stats.rejections) pipeline.append(createElement("p", "stats-card-subtitle", `Plus ${stats.rejections} rejection${stats.rejections === 1 ? "" : "s"}: every no counts as hearing back.`));

  const facts = createCard("Quick facts");
  const factTiles = createElement("div", "stat-tiles");
  factTiles.append(
    createTile("Biggest day", `${stats.biggestDay.count} applied`, formatDay(stats.biggestDay.date)),
    createTile("Busiest weekday", stats.busiestDay ?? "—"),
    createTile("Days to a reply", stats.averageReplyDays === null ? "—" : String(stats.averageReplyDays), "average, once they reply"),
    createTile("Follow-ups sent", String(stats.followUps)),
    createTile("Bosses beaten", String(bossesBeaten)),
  );
  facts.append(factTiles);

  const goalCard = goal.history.length > 0 ? [createGoalCard(goal, openGoal)] : [];
  statsContent.replaceChildren(tiles, ...goalCard, createWeeklyChart(stats.weeks), pipeline, facts, ...(startSeason ? [createSeasonCard(startSeason)] : []));
}

export function renderCollection(questMap, albumCard) {
  statsContent.replaceChildren(questMap, albumCard);
}

function createFieldsCard(stats) {
  if (stats.total === 0) return [];
  const fields = createCard("Fields that respond", "Applications per field, and the share that heard back.");
  const fieldList = createElement("ul", "meter-list");
  for (const field of stats.fields) {
    const info = fieldById(field.fieldId);
    fieldList.append(createMeterRow(`${info.emoji} ${info.name}`, field.percent, `${field.applied} applied · ${field.percent}% heard back`));
  }
  fields.append(fieldList);
  return [fields];
}

/**
 * The Improve section.
 * @param resumes versionStats(), with `openVersions()` to edit the versions
 */
export function renderImprove(stats, { skillsCard, resumes, openVersions }) {
  statsContent.replaceChildren(skillsCard, ...createResumeCard(resumes, stats.total, openVersions), ...createFieldsCard(stats));
}
