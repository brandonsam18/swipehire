// Draws the quest map for Stats: a square for each state, lit where the player
// has applied, and a line about the one they tap.
import { REGIONS, REMOTE, TILES, applicationsByPlace, clearedRegions, glowLevel, placeName, regionOf } from "./quest-map.js";

const STATE_COUNT = TILES.length - 1;

// The place last tapped, so it stays picked when Stats redraws.
let pickedPlace = null;
// Cleared since the map was last on screen, to animate once.
const newlyCleared = new Set();

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const plural = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? "" : "s"}`;

/** Has a place's fog clear the next time the map is shown. */
export function clearFog(place) {
  newlyCleared.add(place);
}

function fillPlace(box, place, counts, app) {
  const count = counts.get(place) ?? 0;
  const region = regionOf(place);
  const left = region?.states.filter((state) => !counts.has(state)) ?? [];
  const title = createElement("p", "map-place-name", `${place === REMOTE ? "🏝️" : count ? "📍" : "🌫️"} ${placeName(place)}`);
  const applied = createElement("p", "", count ? plural(count, "application") : "Not explored yet");
  box.replaceChildren(title, applied);
  if (region) box.append(createElement("p", "map-region", `${region.icon} ${region.name}: ${left.length ? `${region.states.length - left.length} of ${region.states.length} states` : "all cleared!"}`));

  const { fitting, all } = app.openIn(place);
  if (all === 0) {
    box.append(createElement("p", "", app.isLoaded() ? "Nothing new to swipe here right now." : "Internships are still loading."));
    return;
  }
  const text = fitting ? `See ${plural(fitting, "internship")}` : `See ${plural(all, "internship")} (clears your filters)`;
  const button = createElement("button", "button applied-button", text);
  button.type = "button";
  button.addEventListener("click", () => app.explore(place, { clearFilters: fitting === 0 }));
  box.append(button);
}

function createLegend() {
  const legend = createElement("p", "map-legend");
  for (const [level, text] of [[0, "Fog"], [1, "1"], [2, "2–4"], [3, "5+ applied"]]) {
    const swatch = createElement("span", `map-swatch glow-${level}`);
    swatch.setAttribute("aria-hidden", "true");
    const item = createElement("span", "map-legend-item");
    item.append(swatch, text);
    legend.append(item);
  }
  return legend;
}

/**
 * The quest map card.
 * @param app `openIn(place)` counts internships left to swipe as { fitting, all }, with and
 *   without the player's filters; `explore(place, { clearFilters })` shows them in
 *   Discover; `isLoaded()` is whether the internships have loaded
 */
export function createQuestMap(applications, app) {
  const counts = applicationsByPlace(applications);
  const statesCleared = [...counts.keys()].filter((place) => place !== REMOTE).length;
  const card = createElement("section", "stats-card");
  card.append(
    createElement("h2", "stats-card-title", "🗺️ Quest map"),
    createElement("p", "stats-card-subtitle", `${statesCleared} of ${STATE_COUNT} explored (50 states and DC) · ${clearedRegions(applications).size} of ${REGIONS.length} regions cleared. Tap a place to see what's there.`),
  );

  const map = createElement("div", "quest-map");
  const details = createElement("div", "map-place");
  details.setAttribute("aria-live", "polite");
  for (const { place, row, column } of TILES) {
    const count = counts.get(place) ?? 0;
    const tile = createElement("button", `map-tile glow-${glowLevel(count)}`, place === REMOTE ? "🏝️" : place);
    tile.type = "button";
    tile.style.gridArea = `${row} / ${column}`;
    tile.classList.toggle("clearing", count > 0 && newlyCleared.has(place));
    tile.setAttribute("aria-label", `${placeName(place)}: ${count ? `${count} applied` : "not explored"}`);
    tile.setAttribute("aria-pressed", String(place === pickedPlace));
    tile.addEventListener("click", () => {
      pickedPlace = place;
      for (const other of map.children) other.setAttribute("aria-pressed", String(other === tile));
      details.hidden = false;
      fillPlace(details, place, counts, app);
    });
    map.append(tile);
  }
  newlyCleared.clear();
  details.hidden = !pickedPlace;
  if (pickedPlace) fillPlace(details, pickedPlace, counts, app);
  card.append(map, createLegend(), details);
  return card;
}
