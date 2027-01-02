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
  const { shareCode } = created.account;
  assert.match(shareCode, /^[0-9a-f]{6}$/);
  assert.deepEqual(created.account, { username: "anna7", name: "Discoanna", avatar: "dog", color: "green", photo: null, shareCode, stats: {} });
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
  for (const pin of ["0000", "1234", "9876", "7890", "1212", "1122", "2580"]) assert.equal(await attempt({ pin }), "weak_pin");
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

test("byta pinkod", async () => {
  const { store } = setup();
  const { token }: any = await store.signUp(anna, 0);
  const other: any = await store.logIn(anna, 0);
  const change = async (pin: unknown, newPin: unknown, by = token) => ((await store.changePin(by, { pin, newPin }, 1)) as any).error;
  assert.equal(await change("4829", "123"), "bad_pin");
  assert.equal(await change("4829", "1234"), "weak_pin");
  for (let i = 0; i < 6; i++) assert.equal(await change("4829", "4829"), "same_pin", "räknas inte mot låsningen");
  assert.equal(await change("1122", "5830"), "wrong_pin");
  assert.equal(await change(undefined, "5830"), "wrong_pin");
  assert.equal(await change("4829", "5830", "fel"), "logged_out");
  assert.equal(await change("4829", "5830"), undefined);
  assert.ok(await store.get(token, 1), "man är kvar inloggad");
  assert.equal(await store.get(other.token, 1), null, "andra enheter loggas ut");
  assert.equal(((await store.logIn(anna, 1)) as any).error, "bad_login");
  assert.ok(((await store.logIn({ ...anna, pin: "5830" }, 1)) as any).token);
});

test("fel pinkod låser även för den som är inloggad", async () => {
  const { store } = setup();
  const { token }: any = await store.signUp(anna, 0);
  for (const left of [4, 3, 2, 1]) assert.deepEqual(await store.remove(token, { pin: "1122" }, 0), { error: "wrong_pin", left });
  assert.deepEqual(await store.remove(token, { pin: "1122" }, 0), { error: "locked" });
  assert.deepEqual(await store.changePin(token, { pin: "4829", newPin: "5830" }, 0), { error: "locked" });
  assert.ok(await store.get(token, 0), "kontot är kvar");
});

test("radera konto", async () => {
  const { db, store } = setup();
  const { token }: any = await store.signUp(anna, 0);
  const bo: any = await store.signUp({ ...anna, username: "bo77", name: "Discobo" }, 0);
  const [annasId, bosId] = await Promise.all([token, bo.token].map((t) => store.accountId(t, 0)));
  const match = [{ account: annasId!, won: true }, { account: bosId!, won: false }];
  await store.recordDisco(match, "K7PX:1");
  for (const t of [token, bo.token]) await store.saveDaily(t, "sv", 5, ["KAFFE"], 0);
  assert.equal(await store.remove(token, { pin: "4829" }, 0), null);
  // Matchen hon var med i räknas bara för den andra
  await store.recordDisco(match, "K7PX:2");
  assert.equal(await store.get(token, 0), null);
  for (const [table, column] of [["accounts", "id"], ["sessions", "account_id"], ["stats", "account_id"], ["daily", "account_id"]]) {
    assert.deepEqual(db.prepare(`SELECT DISTINCT ${column} AS id FROM ${table}`).all().map((row: any) => row.id), [bosId], table);
  }
  assert.equal((await store.get(bo.token, 0))!.stats.disco.played, 2);
  assert.ok(((await store.signUp(anna, 0)) as any).token, "användarnamnet blir ledigt");
});

test("dagens ord följer med till andra enheter", async () => {
  const { store } = setup();
  const { token: ipad }: any = await store.signUp(anna, 0);
  const { token: iphone }: any = await store.logIn(anna, 0);
  const save = (token: string, words: string, number = 5) => store.saveDaily(token, "sv", number, words.split(" "), 0);
  assert.deepEqual(await store.getDaily(iphone, 5, 0), []);
  assert.equal(await save(ipad, "KAFFE"), true);
  assert.equal(await save(ipad, "KAFFE MUSIK"), true);
  assert.equal(await save(ipad, "KAFFE MUSIK"), true, "samma igen, om svaret försvann på vägen");
  assert.deepEqual(await store.getDaily(iphone, 5, 0), [{ lang: "sv", guesses: ["KAFFE", "MUSIK"] }]);

  assert.equal(await save(iphone, "PLAGG"), false, "börja om går inte");
  assert.equal(await save(iphone, "KAFFE"), false, "backa går inte");
  assert.equal(await save(iphone, "KAFFE PLAGG MUSIK"), false);
  assert.equal(await save(iphone, "KAFFE MUSIK PLAGG"), true, "fortsätta går");
  assert.deepEqual(await Promise.all([save(ipad, "KAFFE MUSIK PLAGG BLUES"), save(iphone, "KAFFE MUSIK PLAGG TANGO")]), [true, false], "samtidigt");

  assert.equal(await save(ipad, "TANGO", 6), true, "nästa dag");
  assert.deepEqual(await store.getDaily(ipad, 5, 0), []);
  assert.equal(await save(iphone, "BLUES", 5), true, "gårdagen får spelas klart, men sparas inte");
  assert.deepEqual(await store.getDaily(ipad, 6, 0), [{ lang: "sv", guesses: ["TANGO"] }]);
  assert.equal(await save("fel", "TANGO", 6), null);
  assert.equal(await store.getDaily("fel", 6, 0), null);
});

test("testpanelen: nollställa dagens ord", async () => {
  const { store } = setup();
  const { token }: any = await store.signUp(anna, 0);
  const play = async (number: number, won: boolean) => {
    await store.saveDaily(token, "sv", number, ["KAFFE"], 0);
    return store.recordSolo(token, "daily", "sv", won, String(number), 0);
  };
  await play(4, true);
  await play(5, true);
  await store.forgetDaily(token, "sv", 5, true, 0);
  assert.deepEqual(await store.getDaily(token, 5, 0), []);
  assert.deepEqual((await store.get(token, 0))!.stats["daily:sv"], { played: 1, won: 1, streak: 1 });
  await store.forgetDaily(token, "sv", 5, true, 0);
  assert.deepEqual((await store.get(token, 0))!.stats["daily:sv"], { played: 1, won: 1, streak: 1 }, "dras bara av en gång");
  assert.deepEqual(await play(5, true), { played: 2, won: 2, streak: 2 }, "räknas igen, och raden är hel");
});

test("delade länkar räknas för den som delade, och nya konton minns vem det var", async () => {
  const { db, store } = setup();
  const owner: any = await store.signUp(anna, 0);
  const bo: any = await store.signUp({ username: "bo77", pin: "4829", name: "Bosse" }, 0);
  const share = { code: owner.account.shareCode, kind: "room" as const };
  assert.notEqual(share.code, bo.account.shareCode);
  await store.countShare(share, null, 1);
  await store.countShare(share, null, 2);
  await store.countShare(share, bo.token, 3);
  await store.countShare(share, owner.token, 4);                    // sin egen länk
  await store.countShare({ code: "000000", kind: "room" }, null, 5);   // finns inte
  assert.deepEqual(db.prepare("SELECT * FROM shares").all().map((row) => ({ ...row })), [{ account_id: 1, kind: "room", guests: 2, members: 1, last_at: 3 }]);

  const names = ["cia1", "dan1", "eva1", "fia1"];
  const sent = [share, { code: "-", kind: "game" }, { code: "000000", kind: "game" }, { code: share.code, kind: "x" }];
  for (const [i, username] of names.entries()) assert.ok(((await store.signUp({ username, pin: "4829", name: "Kompis", share: sent[i] }, 0)) as any).token);
  const referred = () => db.prepare("SELECT username, referred_by AS by, referred_via AS via FROM accounts WHERE id > 2 ORDER BY id").all().map((row: any) => [row.username, row.by, row.via]);
  assert.deepEqual(referred(), [["cia1", 1, "room"], ["dan1", null, null], ["eva1", null, null], ["fia1", null, null]]);

  assert.equal(await store.remove(owner.token, { pin: "4829" }, 0), null);
  assert.deepEqual(referred()[0], ["cia1", null, null], "den som värvade är raderad");
  assert.equal(db.prepare("SELECT count(*) AS n FROM shares").get()!.n, 0);
});

test("konton från före delningskoden får en när de hämtas, och behåller den", async () => {
  const { db, store } = setup();
  const { token }: any = await store.signUp(anna, 0);
  db.exec("UPDATE accounts SET share_code = NULL");
  const code = (await store.get(token, 1))!.shareCode;
  assert.match(code!, /^[0-9a-f]{6}$/);
  assert.equal((await store.get(token, 2))!.shareCode, code);
});
