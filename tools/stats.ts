import { existsSync, readFileSync } from "node:fs";
import { dayOf } from "../src/dates.ts";
import { MAX_DAYS, QUERIES, runQuery } from "../src/stats-queries.ts";

// Visar statistiken om spelet: pnpm stats <namn> [dagar]. Frågorna står i src/stats-queries.ts.
// Nyckeln läses från .env.stats i projektmappen, se .env.stats.example.

const stop = (text: string): never => {
  console.error(text);
  process.exit(1);
};

const [name, period = "30"] = process.argv.slice(2);
if (!Object.hasOwn(QUERIES, name ?? "")) {
  console.log("pnpm stats <namn> [dagar]\n");
  for (const [key, { title }] of Object.entries(QUERIES)) console.log(`  ${key.padEnd(11)} ${title}`);
  process.exit(name ? 1 : 0);
}
if (!/^\d+$/.test(period) || Number(period) < 1 || Number(period) > MAX_DAYS) stop(`Antal dagar ska vara 1–${MAX_DAYS}.`);

const file = new URL("../.env.stats", import.meta.url);
if (existsSync(file)) process.loadEnvFile(file);
const { CF_ACCOUNT_ID: account, CF_API_TOKEN: token } = process.env;
if (!account || !token) stop("Nyckeln saknas. Kopiera .env.stats.example till .env.stats i projektmappen och fyll i den.");

let rows = await runQuery(name, Number(period), account!, token!).catch((error: Error) =>
  stop(`${error.message}\n\nwordisco_events skapas när den första händelsen sparas, efter publiceringen.`));

if (name === "words") {
  rows = rows.map(({ number, lang, ...counts }) => {
    const { date, over } = dayOf(Number(number), Date.now());
    const words = readFileSync(new URL(`../src/words/${lang}-5-losningar.txt`, import.meta.url), "utf8").split(/\r?\n/).filter(Boolean);
    return { date, lang, word: over ? words[(Number(number) - 1) % words.length].split(";")[0] : "?", ...counts };
  });
}
console.log(`${QUERIES[name].title}, senaste ${period} dagarna\n`);
if (rows.length) console.table(rows);
else console.log("Inget än.");
