import assert from "node:assert/strict";
import { test } from "node:test";
import { STATS_SECTIONS, hasNews, sectionNews } from "../stats-sections.js";

const newsFor = (changes = {}) => sectionNews({ places: ["IL"], ghostableIds: [], versions: [{ id: "a", stillNeeded: 3 }], ...changes });
const dots = (news, seen) => STATS_SECTIONS.map(({ id }) => id).filter((id) => hasNews(news, seen, id));

test("a dot shows until its section is opened, and comes back for something new", () => {
  const news = newsFor();
  assert.deepEqual(dots(news, {}), ["collection", "improve"]);
  assert.deepEqual(dots(news, { collection: news.collection }), ["improve"]);
  assert.deepEqual(dots(news, news), []);
  assert.deepEqual(dots(newsFor({ places: ["IL", "OH"] }), news), ["collection"], "a new state");
  assert.deepEqual(dots(newsFor({ ghostableIds: ["x"] }), news), ["collection"], "one to ghost");
  assert.deepEqual(dots(newsFor({ versions: [{ id: "a", stillNeeded: 0 }] }), news), ["improve"], "a resume result");
  assert.deepEqual(dots(newsFor({ places: [] }), news), [], "losing something isn't news");
});

test("a brand-new player has nothing waiting in the collection", () => {
  assert.equal(hasNews(newsFor({ places: [] }), {}, "collection"), false);
});
