import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { codeFrom, isName, isPage, langFrom, LANGS, LOCALES, nameChars, splitPath, VIEWS, withLang } from "../public/site.js";

const split = (pathname: string) => Object.values(splitPath(pathname));

test("språket läses ur adressen", () => {
  assert.deepEqual(split("/"), [null, null, "/"]);
  assert.deepEqual(split("/sv"), ["sv", "sv", "/"]);
  assert.deepEqual(split("/en/"), ["en", "en", "/"]);
  assert.deepEqual(split("/en/profile"), ["en", "en", "/profile"]);
  assert.deepEqual(split("/en/profile/change/"), ["en", "en", "/profile/change"]);
  assert.deepEqual(split("/daily"), [null, null, "/daily"]);
});

test("förväxlingar och okända språk", () => {
  assert.deepEqual(split("/se/account/signup"), ["se", "sv", "/account/signup"]);
  assert.deepEqual(split("/EN"), ["EN", "en", "/"]);
  assert.deepEqual(split("/fi/account/login"), ["fi", null, "/account/login"]);
});

test("webbläsarens språk", () => {
  assert.deepEqual(["sv-SE", "nb-NO", "nn", "no", "fr-CA", "es-419", "en-US", "de-DE"].map(langFrom),
    ["sv", "no", "no", "no", "fr", "es", "en", "en"]);
});

test("rumskoder, även med små bokstäver", () => {
  assert.deepEqual(split("/sv/k7px"), ["sv", "sv", "/K7PX"]);
  assert.deepEqual(split("/K7PX"), [null, null, "/K7PX"]);
  assert.ok(isPage("/K7PX"));
  assert.ok(!isPage("/K7PXX"));
  assert.ok(!isPage("/sv/daily"));
});

test("ingen vy kan förväxlas med ett språk eller en rumskod", () => {
  for (const view of VIEWS) {
    assert.equal(codeFrom(view.slice(1)), null, view);
    for (const lang of LANGS) assert.deepEqual(split(withLang(lang, view)), [lang, lang, view]);
    assert.equal(splitPath(view).prefix, null, view);
  }
});

test("alla språk har en og:locale", () => {
  assert.deepEqual(Object.keys(LOCALES).sort(), [...LANGS].sort());
});

test("alla språk har en delningsbild", () => {
  for (const lang of LANGS) assert.ok(existsSync(new URL(`../public/og/${lang}.png`, import.meta.url)), lang);
});

test("tecken i namn", () => {
  const ok = "Åsa & Bo (2)!?-.";
  assert.equal(nameChars(ok), ok);
  assert.equal(nameChars("Éloïse Ñuñez Søren Œ"), "Éloïse Ñuñez Søren Œ");
  assert.equal(nameChars("a\u030A"), "å", "ihopsatta bokstäver");
  assert.equal(nameChars("A🕺<b>_@#/\"'*×÷€日Я\u202E\u200B"), "Ab");
  assert.equal(nameChars("A\u00A0B\tC"), "A B C");
});

test("ett namn har minst två bokstäver", () => {
  for (const name of ["Bo", "ÖÅ", "Üü", "A 1 b", "é-ñ"]) assert.ok(isName(name), name);
  for (const name of ["", "B", "A123", "12345", "!? &", "Ö!"]) assert.ok(!isName(name), name);
});
