// The Stats tab's sections, and what's new in each. Each browser remembers what
// the player has already seen there, and a dot marks a section with more.

export const STATS_SECTIONS = [
  { id: "progress", name: "📊 Progress" },
  { id: "collection", name: "🗺️ Collection" },
  { id: "improve", name: "🎯 Improve" },
];

/**
 * Everything worth a dot, as section id -> names of things.
 * @param places explored places on the quest map
 * @param ghostableIds applications that can be marked ghosted
 * @param versions versionStats().versions; one with enough applications to tell is news
 */
export function sectionNews({ places, ghostableIds, versions }) {
  return {
    progress: [],
    collection: [...places.map((place) => `place:${place}`), ...ghostableIds.map((id) => `ghost:${id}`)],
    // "skills" is there from the start, so the dot points new players to it once.
    improve: ["skills", ...versions.filter((version) => version.stillNeeded === 0).map((version) => `resume:${version.id}`)],
  };
}

/** Whether a section has anything the player hasn't seen. */
export function hasNews(news, seen, sectionId) {
  const known = new Set(seen[sectionId]);
  return news[sectionId].some((item) => !known.has(item));
}
