import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { LANGS } from "../public/site.js";
import { languages } from "../src/languages.ts";

const read = (path: string) => readFileSync(new URL(`../public/${path}`, import.meta.url), "utf8");

/** "start.solved" -> texten. Listor behålls som listor. */
function flatten(node: Record<string, any>, prefix = ""): Record<string, string | string[]> {
  return Object.assign({}, ...Object.entries(node).map(([key, value]) =>
    typeof value === "string" || Array.isArray(value) ? { [prefix + key]: value } : flatten(value, `${prefix}${key}.`)));
}
const texts = Object.fromEntries(LANGS.map((lang) => [lang, flatten(JSON.parse(read(`i18n/${lang}.json`)).ui)]));
const shape = (text: string | string[]) =>
  Array.isArray(text) ? text.length : (text.match(/\{\w+\}/g) ?? []).sort().join();

test("alla spelspråk har en textfil", () => {
  assert.deepEqual([...LANGS].sort(), Object.keys(languages).sort());
});

test("språkfilerna har samma nycklar och samma {värden}", () => {
  const [first, ...rest] = LANGS;
  for (const lang of rest) {
    assert.deepEqual(Object.keys(texts[lang]).sort(), Object.keys(texts[first]).sort(), lang);
    for (const key in texts[first]) assert.equal(shape(texts[lang][key]), shape(texts[first][key]), `${lang}: ${key}`);
  }
});

test("alla språk har en text för delning", () => {
  for (const lang of LANGS) assert.ok(JSON.parse(read(`i18n/${lang}.json`)).share.description, lang);
});

test("alla språk har en skärmdump till Om", () => {
  for (const lang of LANGS) assert.ok(existsSync(new URL(`../public/screens/${lang}.webp`, import.meta.url)), lang);
});

test("alla texter som används finns", () => {
  const used = [
    ...read("index.html").matchAll(/data-i18n(?:-aria)?="([^"]+)"/g),
    ...["app.js", "fields.js", "profile.js", "room.js", "ui.js"].flatMap((file) => [...read(file).matchAll(/\bt\("([^"]+)"/g)]),
  ].map((match) => match[1]);
  assert.ok(used.length > 20);
  for (const key of used) assert.ok(key in texts[LANGS[0]], key);
});

test("namntangentbordet har språkets bokstäver", () => {
  for (const lang of LANGS) {
    const { keyboard } = JSON.parse(read(`i18n/${lang}.json`)).meta;
    assert.deepEqual(keyboard.map((row: string) => row.toUpperCase()), languages[lang as keyof typeof languages].keyboard);
  }
});
