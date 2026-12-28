import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { dayNumber } from "../src/dates.ts";
import { pickHint } from "../src/hint.ts";
import { judge } from "../src/judge.ts";
import { languages, normalize, type Lang } from "../src/languages.ts";
import { shuffledIndex } from "../src/random.ts";

const mark = (g: string, a: string) => judge(g, a).join("");

test("rättar gissningar", () => {
  assert.equal(mark("DISCO", "DISCO"), "ggggg");
  assert.equal(mark("SKÅLA", "DISCO"), "yxxxx");
  // Dubbla bokstäver får inte ge fler träffar än ordet har
  assert.equal(mark("KAFFE", "FIKON"), "yxyxx");
  assert.equal(mark("ALLRA", "LAGER"), "yyxyx");
  assert.equal(mark("SPEED", "ABIDE"), "xxyxy");
  assert.equal(mark("BIL", "LIB"), "ygy");
});

test("förenklar bokstäver per språk", () => {
  assert.equal(normalize("buffé", "sv"), "BUFFE");
  assert.equal(normalize("åäö", "sv"), "ÅÄÖ");
  assert.equal(normalize("a\u030A", "sv"), "Å");
  assert.equal(normalize("bjørnær", "no"), "BJØRNÆR");
  assert.equal(normalize("élève", "fr"), "ELEVE");
  assert.equal(normalize("cœur", "fr"), "COEUR");
  assert.equal(normalize("ñandú", "es"), "ÑANDU");
});

test("godtar bara datum som är i dag någonstans", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  assert.equal(dayNumber("2026-12-26", now), null);
  assert.equal(dayNumber("2026-12-27", now), 2);
  assert.equal(dayNumber("2026-12-28", now), 3);
  assert.equal(dayNumber("2026-12-29", now), null);
  assert.equal(dayNumber("2026-12-26", Date.parse("2026-12-26T09:00:00Z")), 1);
  assert.equal(dayNumber("2027-02-30", now), null);
  assert.equal(dayNumber(null, now), null);
});

test("slumpade ord upprepas inte förrän listan är slut", () => {
  const order = (seed: number) => Array.from({ length: 50 }, (_, round) => shuffledIndex(seed, round, 50));
  assert.equal(new Set(order(7)).size, 50);
  assert.deepEqual(order(7), order(7));
  assert.notDeepEqual(order(7), order(8));
  assert.equal(shuffledIndex(7, 50, 50), shuffledIndex(7, 0, 50));
});

test("hjälpen i Slumpa ger bara okända bokstäver", () => {
  const ask = (answer: string, guesses: string[], given = "", seed = 7) =>
    pickHint(answer, guesses, guesses.map((guess) => mark(guess, answer)), given, seed, 3);
  // Både gula och gröna är redan kända
  assert.equal(ask("DISCO", ["DISKA"], "C"), "O");
  assert.equal(ask("DISCO", ["OSCAR"], "D"), "I");
  // Dubbla bokstäver räknas en gång, och till slut finns ingen kvar
  let given = "";
  for (let letter; (letter = ask("MAMMA", [], given)); ) given += letter;
  assert.equal([...given].sort().join(""), "AM");
  // Vilken man får beror på fröet, men samma fråga ger samma svar
  assert.equal(ask("DISCO", []), ask("DISCO", []));
  assert.equal(new Set(Array.from({ length: 50 }, (_, seed) => ask("DISCO", [], "", seed))).size, 5);
});

for (const lang of Object.keys(languages) as Lang[]) {
  test(`ordlistorna för ${lang} är giltiga`, () => {
    const read = (kind: string) =>
      readFileSync(new URL(`../src/words/${lang}-5-${kind}.txt`, import.meta.url), "utf8").trimEnd().split("\n");
    const solutions = read("losningar").map((line) => line.split(";")[0]);
    const all = [...solutions, ...read("gissningar")];
    // Rättstavningen som visas efter spelet måste vara samma ord
    for (const line of read("losningar")) {
      const [word, display = word] = line.split(";");
      for (const spelling of display.split(",")) assert.equal(normalize(spelling, lang), word, line);
    }
    const letters = new Set(languages[lang].keyboard.join(""));
    for (const word of all) {
      assert.equal(word.length, 5, word);
      assert.ok([...word].every((c) => letters.has(c)), word);
    }
    assert.equal(new Set(all).size, all.length, "dubbletter");
  });
}
