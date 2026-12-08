// The quest map: which states the player has applied in. Each application keeps
// its `places` (state codes, plus "remote"), so the map and region trophies stay
// after a posting leaves the data.
import { STATE_NAMES, isRemoteUs, stateCodeOf } from "./locations.js";

export const REMOTE = "remote";
// A posting in more states than this is really nationwide, so it doesn't clear any of them.
const MAX_STATES = 5;

export const REGIONS = [
  { id: "new-england", icon: "🦞", name: "New England", states: ["CT", "MA", "ME", "NH", "RI", "VT"] },
  { id: "mid-atlantic", icon: "🗽", name: "Mid-Atlantic", states: ["DC", "DE", "MD", "NJ", "NY", "PA"] },
  { id: "southeast", icon: "🍑", name: "Southeast", states: ["FL", "GA", "NC", "SC", "VA", "WV"] },
  { id: "south", icon: "🎷", name: "South", states: ["AL", "AR", "KY", "LA", "MS", "TN"] },
  { id: "midwest", icon: "🌽", name: "Midwest", states: ["IL", "IN", "MI", "OH", "WI"] },
  { id: "great-plains", icon: "🦬", name: "Great Plains", states: ["IA", "KS", "MN", "MO", "ND", "NE", "SD"] },
  { id: "southwest", icon: "🌵", name: "Southwest", states: ["AZ", "NM", "OK", "TX"] },
  { id: "mountain", icon: "🏔️", name: "Mountain West", states: ["CO", "ID", "MT", "NV", "UT", "WY"] },
  { id: "pacific", icon: "🌊", name: "Pacific", states: ["AK", "CA", "HI", "OR", "WA"] },
];

// Each state as a square, roughly where it is on a real map. A dot is empty.
const LAYOUT = `
AK .  .  .  .  .  .  .  .  .  ME
.  .  .  .  .  .  .  .  .  VT NH
WA ID MT ND MN WI MI .  NY MA RI
OR NV WY SD IA IL IN OH PA NJ CT
CA UT CO NE MO KY WV VA MD DE .
.  AZ NM KS AR TN NC SC DC .  .
.  .  .  OK LA MS AL GA .  .  ${REMOTE}
HI .  .  TX .  .  .  .  FL .  .`;

/** Every square on the map, as { place, row, column } counting from 1. */
export const TILES = LAYOUT.trim()
  .split("\n")
  .flatMap((line, row) => line.trim().split(/\s+/).map((place, column) => ({ place, row: row + 1, column: column + 1 })))
  .filter(({ place }) => place !== ".");

// For applications from before places were saved, whose postings are gone. Metro
// areas that cross state lines can't say which state it was.
const STATE_BY_METRO = { "bay-area": "CA", "los-angeles": "CA", chicagoland: "IL", seattle: "WA", boston: "MA", austin: "TX", dallas: "TX", atlanta: "GA" };

export function placeName(place) {
  return place === REMOTE ? "Remote" : STATE_NAMES[place];
}

export function regionOf(place) {
  return REGIONS.find((region) => region.states.includes(place)) ?? null;
}

/** The places on the map that a posting's locations are in. */
export function placesIn(locations) {
  const states = [...new Set(locations.map(stateCodeOf).filter(Boolean))];
  return [...(states.length <= MAX_STATES ? states : []), ...(locations.some(isRemoteUs) ? [REMOTE] : [])];
}

function placesOf(application) {
  return application.places ?? [...new Set((application.metroIds ?? []).map((metroId) => STATE_BY_METRO[metroId]).filter(Boolean))];
}

/** How many applications are in each place, as a Map. */
export function applicationsByPlace(applications) {
  const counts = new Map();
  for (const place of applications.flatMap(placesOf)) counts.set(place, (counts.get(place) ?? 0) + 1);
  return counts;
}

/** Ids of the regions where the player has applied in every state. */
export function clearedRegions(applications) {
  const counts = applicationsByPlace(applications);
  return new Set(REGIONS.filter((region) => region.states.every((state) => counts.has(state))).map((region) => region.id));
}

/** How brightly a place glows, from 0 (fog) to 3. */
export function glowLevel(count) {
  if (count >= 5) return 3;
  return count >= 2 ? 2 : Math.min(count, 1);
}
