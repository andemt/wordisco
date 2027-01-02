import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { act, createRoom, join, type Words } from "../src/room-state.ts";
import { matchEvent, record, toPoint, visitOf } from "../src/stats.ts";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const open = (path: string, headers: Record<string, string> = {}) =>
  visitOf(new Request(`https://wordisco.com${path}`, { headers: { "User-Agent": IPHONE, "Sec-Fetch-Dest": "document", "Sec-Fetch-Site": "none", ...headers } }));

test("ett besök sparar språk, sida och enhet, men aldrig rumskoden", () => {
  assert.deepEqual(open("/sv/daily"), { event: "visit", lang: "sv", page: "/daily", sharer: undefined, country: "XX", os: "ios", form: "mobile" });
  assert.equal(open("/", { "Accept-Language": "nb-NO,nb;q=0.9" })?.lang, "no");
  const room = open("/sv/K7PX");
  assert.equal(room?.page, "room");
  assert.ok(!JSON.stringify(room).includes("K7PX"));
});

test("ett besök från en delad länk säger om den som delade var inloggad, men aldrig koden", () => {
  const room = open("/sv/K7PX?s=3fa9c1")!;
  assert.deepEqual([room.page, room.sharer], ["room", "account"]);
  assert.ok(!JSON.stringify(toPoint(room)).includes("3fa9c1"));
  assert.equal(open("/sv?s=-")?.sharer, "anon");
  assert.equal(open("/sv?s=skräp")?.sharer, undefined);
});

test("robotar, förhandsladdning och språkbyten är inga besök", () => {
  assert.equal(open("/sv", { "Sec-Fetch-Dest": "" }), null);
  assert.equal(open("/sv", { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" }), null);
  assert.equal(open("/sv", { "Sec-Purpose": "prefetch" }), null);
  assert.equal(open("/sv", { "Sec-Fetch-Site": "same-origin" }), null);
});

test("en match sparar antal och inställningar, aldrig vilka som spelade", () => {
  const words: Words = { pick: () => ({ word: "MUSIK", display: "musik" }), isValid: () => true, solutions: () => ["MUSIK", "KAFFE"] };
  const room = createRoom("K7PX", "sv", 1, 0);
  join(room, "anna-hemligt-id", "Anna", "sv", 0, {}, 4711);
  join(room, "bo-hemligt-id", "Bosse", "sv", 0);
  act(room, "anna-hemligt-id", { type: "addBot" }, 0, words);
  assert.equal(act(room, "anna-hemligt-id", { type: "start" }, 0, words), null);
  const event = matchEvent("match_start", room);
  assert.deepEqual(event, { event: "match_start", lang: "sv", winBy: "speed", host: "plays", headStart: "no", botLevel: "medium", humans: 2, bots: 1, rounds: 3, minutes: 3, round: 1 });
  assert.doesNotMatch(JSON.stringify(toPoint(event)), /Anna|Bosse|hemligt|K7PX|4711|MUSIK/);
});

test("kolumnerna ligger där frågorna läser dem", () => {
  const { blobs, doubles } = toPoint({ event: "solo_end", lang: "sv", mode: "daily", result: "won", guesses: 4, number: 8 });
  assert.deepEqual([blobs[0], blobs[1], blobs[6], blobs[7]], ["solo_end", "sv", "daily", "won"]);
  assert.deepEqual(doubles.slice(0, 3), [4, 8, -1]);
  const doc = readFileSync(new URL("../tools/stats-queries.md", import.meta.url), "utf8");
  for (let i = 1; i <= blobs.length; i++) assert.ok(doc.includes(`| \`blob${i}\` |`), `blob${i}`);
  for (let i = 1; i <= doubles.length; i++) assert.ok(doc.includes(`| \`double${i}\` |`), `double${i}`);
});

test("statistiken stoppar aldrig spelet", (t) => {
  t.mock.method(console, "error", () => {});
  record({} as Env, { event: "signup" });
  record({ STATS: { writeDataPoint() { throw new Error("trasig"); } } } as unknown as Env, { event: "signup" });
});
