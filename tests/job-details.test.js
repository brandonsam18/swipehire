import assert from "node:assert/strict";
import { test } from "node:test";
import { DESCRIPTION_SHARDS, descriptionFromResponse, descriptionShard, htmlToText, liveDescriptionSource, shardFileName } from "../job-details.js";
import { descriptionFromAdzunaJob, descriptionShards } from "../scripts/fetch-adzuna.mjs";

test("each posting always lands in the same one of 64 small shard files", () => {
  const shard = descriptionShard("adzuna-4900000001");
  assert.equal(descriptionShard("adzuna-4900000001"), shard);
  assert.ok(shard >= 0 && shard < DESCRIPTION_SHARDS);
  assert.equal(shardFileName(7), "07.json");
  const used = new Set(Array.from({ length: 2000 }, (_, index) => descriptionShard(`adzuna-${4900000000 + index * 7}`)));
  assert.ok(used.size > 50, `postings should spread across shards, used ${used.size}`);
});

test("Greenhouse, Lever, and Ashby links point to their public job APIs", () => {
  assert.deepEqual(liveDescriptionSource("https://job-boards.greenhouse.io/anthropic/jobs/5183051008"), {
    kind: "greenhouse",
    jobId: "5183051008",
    url: "https://boards-api.greenhouse.io/v1/boards/anthropic/jobs/5183051008",
  });
  assert.equal(liveDescriptionSource("https://boards.greenhouse.io/embed/job_app?for=stripe&token=123456").url, "https://boards-api.greenhouse.io/v1/boards/stripe/jobs/123456");
  assert.equal(liveDescriptionSource("https://jobs.lever.co/palantir/5c4c65c5-77da-4d36-856c-4ade87631019/apply").url, "https://api.lever.co/v0/postings/palantir/5c4c65c5-77da-4d36-856c-4ade87631019");
  const ashby = liveDescriptionSource("https://jobs.ashbyhq.com/Etched/5f1f5739-3b58-467c-b351-ff183c94d96d/application");
  assert.equal(ashby.url, "https://api.ashbyhq.com/posting-api/job-board/Etched");
  assert.equal(ashby.jobId, "5f1f5739-3b58-467c-b351-ff183c94d96d");
  assert.equal(liveDescriptionSource("https://acme.wd1.myworkdayjobs.com/en-US/careers/job/123"), null);
  assert.equal(liveDescriptionSource("not a link"), null);
});

test("job-board HTML becomes readable text, with lists kept and scripts removed", () => {
  const escaped = "&lt;p&gt;We build &amp;amp; ship.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Python&lt;/li&gt;&lt;li&gt;SQL&lt;/li&gt;&lt;/ul&gt;&lt;script&gt;alert(1)&lt;/script&gt;";
  assert.equal(htmlToText(escaped), "We build & ship.\n• Python\n• SQL");
  assert.equal(htmlToText("<h2>About</h2><p>Line one<br>line two</p>"), "About\nLine one\nline two");
});

test("descriptions are read from each API's response", () => {
  assert.equal(descriptionFromResponse({ kind: "greenhouse" }, { content: "&lt;p&gt;Hello&lt;/p&gt;" }), "Hello");
  const lever = descriptionFromResponse(
    { kind: "lever" },
    { descriptionPlain: "Intro", lists: [{ text: "Requirements", content: "<li>Java</li>" }], additionalPlain: "Equal opportunity" },
  );
  assert.equal(lever, "Intro\n\nRequirements\n• Java\n\nEqual opportunity");
  const ashby = { jobs: [{ id: "a", descriptionPlain: "Not this one" }, { id: "b", descriptionPlain: " The right job " }] };
  assert.equal(descriptionFromResponse({ kind: "ashby", jobId: "b" }, ashby), "The right job");
  assert.equal(descriptionFromResponse({ kind: "ashby", jobId: "gone" }, ashby), "");
});

test("the daily fetch saves Adzuna's short description, keeping older ones for open postings only", () => {
  assert.equal(descriptionFromAdzunaJob({ description: "Join our <strong>marketing</strong> team &amp; grow…" }), "Join our marketing team & grow…");
  const postings = [
    { id: "adzuna-1", active: true },
    { id: "adzuna-2", active: true },
    { id: "adzuna-3", active: false },
  ];
  const previous = new Map([["adzuna-1", "old one"], ["adzuna-2", "old two"], ["adzuna-3", "closed"]]);
  const fresh = new Map([["adzuna-2", "new two"]]);
  const all = Object.assign({}, ...descriptionShards(postings, previous, fresh));
  assert.deepEqual(all, { "adzuna-1": "old one", "adzuna-2": "new two" });
});

test("plain-text descriptions are tidied: no lines of only spaces, no runs of blank lines", () => {
  const lever = descriptionFromResponse({ kind: "lever" }, { descriptionPlain: "A World-Changing Company\n \nPalantir builds  software.\n\n\n\nApply now" });
  assert.equal(lever, "A World-Changing Company\n\nPalantir builds software.\n\nApply now");
});
