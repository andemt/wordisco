import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("designsidan visar alla primära och sekundära knappar i spelet", () => {
  const design = read("src/design.html");
  const ids = [...read("public/index.html").matchAll(/<button\b[^>]*>/g)].map(([tag]) => tag)
    .filter((tag) => /class="[^"]*\b(primary|secondary|plate)\b/.test(tag))
    .flatMap((tag) => tag.match(/\bid="([^"]+)"/)?.[1] ?? []);
  assert.ok(ids.length > 30);
  assert.deepEqual(ids.filter((id) => !new RegExp(`#${id}(?![\\w-])`).test(design)), []);
});
