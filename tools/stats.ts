import { existsSync, readFileSync } from "node:fs";

// Visar statistiken om spelet: pnpm stats <namn> [dagar]. Frågorna står i stats-queries.md.
// Nyckeln läses från .env.stats i projektmappen, se .env.stats.example.

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const stop = (text: string): never => {
  console.error(text);
  process.exit(1);
};

const queries = new Map([...read("stats-queries.md").matchAll(/^## (\w+) – (.+)\n[^#]*?```sql\n([\s\S]*?)```/gm)]
  .map(([, name, title, sql]) => [name, { title, sql: sql.trim() }]));

const [name, period = "30"] = process.argv.slice(2);
const query = queries.get(name);
if (!query) {
  console.log("pnpm stats <namn> [dagar]\n");
  for (const [key, { title }] of queries) console.log(`  ${key.padEnd(11)} ${title}`);
  process.exit(name ? 1 : 0);
}
// Cloudflare sparar statistiken i tre månader
if (!/^\d+$/.test(period) || Number(period) < 1 || Number(period) > 90) stop("Antal dagar ska vara 1–90.");

const file = new URL("../.env.stats", import.meta.url);
if (existsSync(file)) process.loadEnvFile(file);
const { CF_ACCOUNT_ID: account, CF_API_TOKEN: token } = process.env;
if (!account || !token) stop("Nyckeln saknas. Kopiera .env.stats.example till .env.stats i projektmappen och fyll i den.");

const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}` },
  body: `${query!.sql.replaceAll("DAYS", period)} FORMAT JSON`,
});
const text = await response.text();
if (!response.ok) {
  stop(`Cloudflare svarade ${response.status}: ${text}\n\nwordisco_events skapas när den första händelsen sparas, efter publiceringen.`);
}

// Talen kommer som text
let rows: Record<string, any>[] = (JSON.parse(text).data ?? []).map((row: object) => Object.fromEntries(
  Object.entries(row).map(([key, value]) => [key, typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value])));

if (name === "words") {
  rows = rows.map(({ number, lang, ...counts }) => {
    const start = Date.UTC(2026, 11, 25 + number);
    const over = Date.now() >= start + 36 * 3_600_000;   // dagen är slut även i UTC-12
    const words = read(`../src/words/${lang}-5-losningar.txt`).split(/\r?\n/).filter(Boolean);
    return { date: new Date(start).toISOString().slice(0, 10), lang, word: over ? words[(number - 1) % words.length].split(";")[0] : "?", ...counts };
  });
}
console.log(`${query!.title}, senaste ${period} dagarna\n`);
if (rows.length) console.table(rows);
else console.log("Inget än.");
