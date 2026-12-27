import assert from "node:assert/strict";
import { test } from "node:test";
import { AccountStore } from "../src/account-store.ts";
import { migrations, openDatabase } from "./database.ts";

function setup() {
  const { db, d1 } = openDatabase();
  for (const { sql } of migrations) db.exec(sql);
  return { db, store: new AccountStore(d1) };
}
const anna = { username: "Anna7", pin: "4829", name: " Discoanna ", avatar: "dog", color: "green" };
const MINUTE = 60_000;

test("skapa konto, logga ut och logga in", async () => {
  const { db, store } = setup();
  const created: any = await store.signUp(anna, 0);
  assert.deepEqual(created.account, { username: "anna7", name: "Discoanna", avatar: "dog", color: "green", stats: {} });
  assert.deepEqual(await store.get(created.token, 1), created.account);
  await store.logOut(created.token);
  assert.equal(await store.get(created.token, 1), null);

  const again: any = await store.logIn({ username: " ANNA7", pin: "4829" }, 2);
  assert.equal(again.account.name, "Discoanna");
  assert.equal(await store.get(again.token, 366 * 24 * 60 * MINUTE), null, "inloggningen går ut");
  const saved = JSON.stringify([db.prepare("SELECT * FROM accounts").all(), db.prepare("SELECT * FROM sessions").all()]);
  assert.ok(!saved.includes("4829") && !saved.includes(again.token), "varken pinkod eller inloggning sparas i klartext");
});

test("felaktiga uppgifter", async () => {
  const { store } = setup();
  const attempt = async (change: object) => ((await store.signUp({ ...anna, ...change }, 0)) as any).error;
  assert.equal(await attempt({ username: "ab" }), "bad_username");
  assert.equal(await attempt({ username: "åsa99" }), "bad_username");
  assert.equal(await attempt({ username: "a".repeat(17) }), "bad_username");
  assert.equal(await attempt({ name: "  " }), "bad_name");
  assert.equal(await attempt({ name: "ANNA 7" }), "same_name");
  for (const pin of ["482", "48291", "482a", 4829]) assert.equal(await attempt({ pin }), "bad_pin");
  for (const pin of ["0000", "1234", "9876", "7890"]) assert.equal(await attempt({ pin }), "weak_pin");
  assert.equal(await attempt({}), undefined);
  assert.equal(await attempt({ username: "ANNA7" }), "username_taken");
});

test("två som tar samma namn samtidigt", async () => {
  const { store } = setup();
  const results: any[] = await Promise.all([store.signUp(anna, 0), store.signUp(anna, 0)]);
  assert.deepEqual(results.map((r) => r.error).sort(), ["username_taken", undefined]);
});

test("kontot låses efter fem fel, även om de kommer samtidigt", async () => {
  const { store } = setup();
  await store.signUp(anna, 0);
  const wrong = { username: "anna7", pin: "1122" };
  const results: any[] = await Promise.all(Array.from({ length: 8 }, () => store.logIn(wrong, 0)));
  assert.equal(results.filter((r) => r.error === "bad_login").length, 4);
  assert.equal(((await store.logIn(anna, 14 * MINUTE)) as any).error, "locked");
  for (let i = 0; i < 5; i++) await store.logIn(wrong, 15 * MINUTE);
  assert.equal(((await store.logIn(anna, 44 * MINUTE)) as any).error, "locked", "dubbelt så länge andra gången");
  assert.ok(((await store.logIn(anna, 45 * MINUTE)) as any).token);
  assert.equal(((await store.logIn(wrong, 46 * MINUTE)) as any).error, "bad_login", "rätt kod nollställer");
  assert.equal(((await store.logIn({ username: "finnsinte", pin: "1122" }, 0)) as any).error, "bad_login");
});

test("ändra namn och figur", async () => {
  const { store } = setup();
  const { token }: any = await store.signUp(anna, 0);
  const changed: any = await store.update(token, { name: "Nya", avatar: "car", color: "<b>" }, 1);
  assert.deepEqual([changed.name, changed.avatar, changed.color], ["Nya", "car", "green"]);
  assert.equal(((await store.update(token, { name: "Nya", avatar: "alien" }, 1)) as any).avatar, "alien", "figur för inloggade");
  assert.deepEqual(await store.update(token, { name: "anna7" }, 1), { error: "same_name" });
  assert.deepEqual(await store.update("fel", { name: "Nya" }, 1), { error: "logged_out" });
});

test("statistik", async () => {
  const { store } = setup();
  const stats = {
    "daily:sv": { played: 4, won: 3, streak: 2, last: 9 },
    "random:sv": { played: 1, won: 5, streak: 0, last: 1 },
    "disco": { played: 9, won: 9, streak: 9, last: 9 },
  };
  const { token }: any = await store.signUp({ ...anna, stats }, 0);
  assert.deepEqual((await store.get(token, 0))!.stats, { "daily:sv": { played: 4, won: 3, streak: 2 } }, "orimliga värden följer inte med");

  const daily = (game: string, won = true) => store.recordSolo(token, "daily", "sv", won, game, 0);
  assert.deepEqual(await daily("10"), { played: 5, won: 4, streak: 3 });
  assert.deepEqual(await Promise.all([daily("10"), daily("9")]), Array(2).fill({ played: 5, won: 4, streak: 3 }), "samma dag räknas en gång");
  assert.deepEqual(await daily("12"), { played: 6, won: 5, streak: 1 }, "en missad dag bryter raden");
  assert.deepEqual(await daily("13", false), { played: 7, won: 5, streak: 0 });
  assert.equal(await store.recordSolo("fel", "daily", "sv", true, "14", 0), null);
  for (const game of ["1:0", "1:0", "77:5"]) await store.recordSolo(token, "random", "en", true, game, 0);

  const bo: any = await store.signUp({ ...anna, username: "bo77", name: "Discobo" }, 0);
  const [annasId, bosId] = await Promise.all([token, bo.token].map((t) => store.accountId(t, 0)));
  await store.recordDisco([{ account: annasId!, won: true }, { account: bosId!, won: false }], "K7PX:1");
  await store.recordDisco([{ account: annasId!, won: false }], "K7PX:2");
  const all = (await store.get(token, 0))!.stats;
  assert.deepEqual(all["random:en"], { played: 2, won: 2, streak: 2 });
  assert.deepEqual(all.disco, { played: 2, won: 1, streak: 0 });
  assert.deepEqual((await store.get(bo.token, 0))!.stats, { disco: { played: 1, won: 0, streak: 0 } });
});

test("låsningen blir aldrig längre än ett dygn", async () => {
  const { db, store } = setup();
  await store.signUp(anna, 0);
  db.exec("UPDATE accounts SET fails = 499");
  assert.equal(((await store.logIn({ username: "anna7", pin: "1122" }, 0)) as any).error, "locked");
  assert.equal(db.prepare("SELECT locked_until FROM accounts").get()!.locked_until, 24 * 60 * MINUTE);
});
