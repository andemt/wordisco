import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DEMO_NAMES, isName, LANGS, nameChars } from "../public/site.js";
import { ME, playDemo, type Demo, type DemoMessage } from "../src/demo-state.ts";
import type { Lang } from "../src/languages.ts";
import { shuffledIndex } from "../src/random.ts";
import type { Words } from "../src/room-state.ts";

const lists = Object.fromEntries(LANGS.map((lang) => [lang,
  readFileSync(new URL(`../src/words/${lang}-5-losningar.txt`, import.meta.url), "utf8").split(/\r?\n/).filter(Boolean).map((line) => line.split(";")[0])]));
const words: Words = {
  pick: (lang, _length, seed, count) => {
    const word = lists[lang][shuffledIndex(seed, count, lists[lang].length)];
    return { word, display: word.toLowerCase() };
  },
  isValid: (lang, word) => lists[lang].includes(word),
  solutions: (lang) => lists[lang],
};

/** Spelar demon som webbläsaren: läget skickas fram och tillbaka som JSON */
function visitor(settings = {}) {
  let state: Demo | null = null;
  let updates: any[] = [];
  return {
    get state() { return state!; },
    get updates() { return updates; },
    ask(message: DemoMessage, now: number) {
      const answer = playDemo(JSON.parse(JSON.stringify({ state, lang: "sv", settings, message })), now, words, LANGS as Lang[]);
      if ("error" in answer) return answer.error;
      ({ state, updates } = JSON.parse(JSON.stringify(answer)));
      return null;
    },
  };
}
const join: DemoMessage = { type: "join", name: "Anna", lang: "sv", avatar: "dog", color: "pink" };

test("spelare kommer in i lobbyn en i taget", () => {
  const me = visitor();
  assert.equal(me.ask({ type: "start" }, 0), "not_joined");
  assert.equal(me.ask(join, 0), null);
  assert.deepEqual(me.updates.map((update) => update.players.length), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(me.updates.every((update) => update.admin === update.me.id));
  assert.equal(me.ask({ type: "start" }, 100), null, "servern nekar inte, men knappen är avstängd när man är ensam");
});

test("en hel match, och tillbaka till lobbyn", () => {
  const me = visitor({ rounds: 3 });
  me.ask(join, 0);
  let now = 60_000;
  for (let round = 1; round <= 3; round++) {
    assert.equal(me.ask({ type: "start" }, now), null);
    const [first, ...rest] = me.updates;
    assert.equal(first.phase, "playing");
    assert.equal(first.answers, undefined, "ordet följer inte med i vyn");
    assert.equal(rest.at(-1).type, "state");
    assert.equal(rest.at(-1).phase, round === 3 ? "finished" : "roundEnd", "rundan tar slut av sig själv");
    for (let i = 1; i < rest.length; i++) assert.ok(rest[i].now >= rest[i - 1].now);
    // Mitt i rundan gissar jag rätt. Det som redan har hänt ska vara likadant.
    const seen = rest.filter((update) => update.type === "guess" && update.now <= now + 40_000);
    assert.equal(me.ask({ type: "guess", word: me.state.room.words.sv!.word, round }, now + 40_000), null);
    const bots = me.updates[0].players.filter((p: any) => p.name !== "Anna");
    assert.equal(bots.flatMap((p: any) => p.marks).length, seen.length);
    assert.ok(me.updates[0].players.find((p: any) => p.name === "Anna").won);
    now += 400_000;
  }
  assert.equal(me.ask({ type: "lobby" }, now), null);
  assert.equal(me.updates[0].phase, "lobby");
  assert.equal(me.state.turns.length, 0);
});

test("fler kommer när värden tittar, och språken får vara olika", () => {
  const me = visitor({ hostPlays: false, langMode: "free", headStart: true, helpY: 2, helpG: 2 });
  me.ask(join, 0);
  assert.equal(me.updates.at(-1).players.length, 21);
  for (const { id } of me.updates.at(-1).players.slice(1, 6)) assert.equal(me.ask({ type: "help", player: id, on: true }, 100_000), null);
  assert.equal(me.ask({ type: "start" }, 100_000), null);
  assert.equal(me.updates.at(-1).phase, "roundEnd");
  assert.ok(Object.values(me.state.room.players).some((p) => p.hint));
  assert.ok(JSON.stringify(me.state).length < 30_000, "ryms i anropet, se MAX_SIZE i demo.ts");
});

test("den som är klar kan spola till 5 sekunder kvar", () => {
  const me = visitor();
  me.ask(join, 0);
  me.ask({ type: "start" }, 60_000);
  assert.equal(me.ask({ type: "skip" }, 65_000), "bad_request", "inte klar än");
  me.ask({ type: "guess", word: me.state.room.words.sv!.word, round: 1 }, 65_000);
  const guesses = me.updates.filter((update) => update.type === "guess").length;
  const { points } = me.state.room.players[ME];
  assert.equal(me.ask({ type: "skip" }, 66_000), null);
  assert.equal(me.updates[0].me.endsAt, 71_000);
  assert.equal(me.updates.filter((update) => update.type === "guess").length, guesses, "alla hinner gissa");
  assert.equal(me.updates.at(-1).phase, "roundEnd");
  assert.ok(me.updates.at(-1).now <= 71_000);
  assert.equal(me.updates.at(-1).players[0].points, points);
});

test("en värd som tittar kan spola när nedräkningen är klar", () => {
  const me = visitor({ hostPlays: false });
  me.ask(join, 0);
  me.ask({ type: "start" }, 100_000);
  const guesses = me.updates.filter((update) => update.type === "guess").length;
  assert.equal(me.ask({ type: "skip" }, 101_000), "bad_request", "nedräkningen pågår");
  assert.equal(me.ask({ type: "skip" }, 103_500), null);
  assert.equal(me.updates[0].me.endsAt, 108_500);
  assert.equal(me.updates.filter((update) => update.type === "guess").length, guesses, "alla hinner gissa");
  assert.equal(me.updates.at(-1).phase, "roundEnd");
  assert.ok(me.updates.at(-1).now <= 108_500);
});

test("minst hälften av låtsasspelarna klarar ordet när man spolar", () => {
  const me = visitor({ hostPlays: false });
  me.ask(join, 0);
  me.ask({ type: "start" }, 100_000);
  // Som om ingen skulle ha klarat det, och några inte hade fler gissningar planerade
  const answer = me.state.room.words.sv!.word;
  me.state.turns = me.state.turns.filter((turn) => turn.word !== answer && !["bot0", "bot1"].includes(turn.token));
  assert.equal(me.ask({ type: "skip" }, 103_500), null);
  const end = me.updates.at(-1);
  assert.equal(end.phase, "roundEnd");
  assert.equal(end.players.filter((p: any) => p.won).length, 10);
});

test("laddar man om sidan fortsätter alla att komma in", () => {
  const me = visitor({ hostPlays: false });
  me.ask(join, 0);
  assert.equal(me.ask(join, 5000), null);
  const inside = me.updates[0].players.length;
  assert.ok(inside > 1 && inside < 21, "mitt i");
  assert.equal(me.updates.at(-1).players.length, 21);
  me.state.version = 0;
  assert.equal(me.ask(join, 6000), "old_state", "webbläsaren börjar om");
});

test("när värden tittar kommer de snabbare, och byter värden tillbaka blir högst 10 kvar", () => {
  const me = visitor();
  me.ask(join, 0);
  const settings = (hostPlays: boolean, now: number) => me.ask({ type: "settings", settings: { hostPlays } }, now);
  const names = () => me.updates[0].players.map((p: any) => p.name);
  assert.equal(settings(false, 100), null);
  assert.equal(me.updates.at(-1).players.length, 21);
  assert.ok(me.updates.at(-1).now <= 100 + 20 * 1500);
  settings(false, 30_000);
  const all = names();
  settings(true, 31_000);
  assert.deepEqual(names(), all.slice(0, 10), "de som kom sist går");
  assert.equal(me.updates.length, 1, "ingen ny kommer in");
  settings(false, 32_000);
  assert.deepEqual(me.updates.at(-1).players.map((p: any) => p.name), all, "de kommer tillbaka");
  settings(true, 60_000);
  assert.equal(me.ask({ type: "start" }, 61_000), null);
  assert.equal(me.updates.at(-1).phase, "roundEnd");
});

test("det som inte är tillåtet ger ett fel", () => {
  const me = visitor();
  me.ask(join, 0);
  for (const type of ["leave", "close", "x"]) assert.equal(me.ask({ type } as any, 1000), "bad_request");
  me.ask({ type: "start" }, 60_000);
  assert.equal(me.ask({ type: "guess", word: "QQQQQ", round: 1 }, 70_000), "unknown_word");
  assert.ok(me.state.room.players[ME]);
});

test("namnen i demon går att använda", () => {
  for (const name of DEMO_NAMES) assert.ok(isName(name) && nameChars(name) === name && name.length <= 14, name);
  assert.equal(new Set(DEMO_NAMES).size, DEMO_NAMES.length);
});
