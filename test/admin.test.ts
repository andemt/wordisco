import assert from "node:assert/strict";
import { test } from "node:test";
import { AccountStore } from "../src/account-store.ts";
import { AdminStore } from "../src/admin-store.ts";
import { dayNumber, dayOf } from "../src/dates.ts";
import { readPhoto } from "../src/photos.ts";
import { migrations, openDatabase } from "./database.ts";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const boss = { id: 42, name: "Bosse Boss" };

async function setup() {
  const { db, d1 } = openDatabase();
  for (const { sql } of migrations) db.exec(sql);
  const [players, admin] = [new AccountStore(d1), new AdminStore(d1)];
  const anna: any = await players.signUp({ username: "anna7", pin: "4829", name: "Åsa Disco", avatar: "dog", color: "green" }, DAY);
  await players.signUp({ username: "bo22", pin: "7306", name: "Bosse" }, 2 * DAY);
  return { db, players, admin, token: anna.token as string };
}

test("listan: sökning och sortering, utan hemligheter", async () => {
  const { players, admin, token } = await setup();
  await players.recordSolo(token, "daily", "sv", true, "1", 3 * DAY);
  const names = async (search: string, sort = "") => (await admin.list(search, sort, 3 * DAY)).rows.map((row) => row.username);
  assert.deepEqual(await names(""), ["bo22", "anna7"]);
  assert.deepEqual(await names("", "played"), ["anna7", "bo22"]);
  assert.deepEqual(await names("", "username; DROP TABLE accounts"), ["bo22", "anna7"]);
  assert.deepEqual(await names(" ANNA"), ["anna7"]);
  assert.deepEqual(await names("åsa"), ["anna7"], "även stora Å i namnet");
  assert.deepEqual(await names("%"), []);
  const { total, rows } = await admin.list("anna", "", 3 * DAY);
  assert.equal(total, 2);
  assert.deepEqual([rows[0].last_login, rows[0].played, rows[0].locked], [DAY, 1, 0]);
  assert.doesNotMatch(JSON.stringify([rows, await admin.get(1, 3 * DAY)]), /pin|salt|hash/);
});

test("ett konto: statistik, inloggningar och dagens ord utan orden", async () => {
  const { players, admin, token } = await setup();
  await players.saveDaily(token, "sv", 8, ["MUSIK", "KAFFE"], 2 * DAY);
  const found = (await admin.get(1, 3 * DAY))!;
  assert.deepEqual(found.logins, [DAY]);
  assert.deepEqual(found.daily, [{ lang: "sv", number: 8, guesses: 2 }]);
  assert.equal(await admin.get(99), null);
});

test("vem som värvade vem, och hur länkarna har öppnats", async () => {
  const { players, admin, token } = await setup();
  const code = (await players.get(token, 2 * DAY))!.shareCode!;
  await players.countShare({ code, kind: "room" }, null, 2 * DAY);
  await players.signUp({ username: "cia1", pin: "4829", name: "Cia", share: { code, kind: "room" } }, 2 * DAY);
  const [anna, cia] = [(await admin.get(1))!, (await admin.get(3))!];
  assert.deepEqual(cia.referrer, { id: 1, username: "anna7", name: "Åsa Disco", via: "room" });
  assert.equal(anna.referrer, null);
  assert.deepEqual(anna.recruits, [{ id: 3, username: "cia1", name: "Cia", via: "room", created_at: 2 * DAY }]);
  assert.deepEqual(anna.shares, [{ kind: "room", guests: 1, members: 0, last_at: 2 * DAY }]);
});

test("låsa upp", async () => {
  const { players, admin } = await setup();
  for (let i = 0; i < 5; i++) await players.logIn({ username: "anna7", pin: "1122" }, 3 * DAY);
  assert.equal(((await players.logIn({ username: "anna7", pin: "4829" }, 3 * DAY)) as any).error, "locked");
  assert.equal((await admin.list("anna", "", 3 * DAY)).rows[0].locked, 1);
  assert.equal(await admin.unlock(1, boss), null);
  assert.ok(((await players.logIn({ username: "anna7", pin: "4829" }, 3 * DAY)) as any).token, "samma pinkod som förut");
});

test("ny pinkod låser upp, loggar ut och slutar den gamla", async () => {
  const { db, players, admin, token } = await setup();
  for (let i = 0; i < 5; i++) await players.logIn({ username: "anna7", pin: "1122" }, 3 * DAY);
  const { pin }: any = await admin.resetPin(1, "", boss, 3 * DAY);
  assert.match(pin, /^\d{4}$/);
  assert.equal(await players.get(token, 3 * DAY), null, "utloggad");
  if (pin !== "4829") assert.equal(((await players.logIn({ username: "anna7", pin: "4829" }, 3 * DAY)) as any).error, "bad_login");
  assert.ok(((await players.logIn({ username: "anna7", pin }, 3 * DAY)) as any).token);
  assert.deepEqual(await admin.resetPin(1, "9174", boss), { pin: "9174" });
  for (const [value, error] of [["123", "bad_pin"], [1234, "bad_pin"], ["1234", "weak_pin"]]) assert.deepEqual(await admin.resetPin(1, value, boss), { error });
  assert.doesNotMatch(JSON.stringify(db.prepare("SELECT * FROM admin_log").all()), new RegExp(`9174|"${pin}"`), "koden står inte i loggen");
});

const jpeg = (fill: number) => `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, fill, fill, 0xff, 0xd9]).toString("base64")}`;

test("en bild på kontot: spelaren kan välja bort den och tillbaka, och figuren kommer tillbaka när den tas bort", async () => {
  const { db, players, admin, token } = await setup();
  const me = () => players.get(token, 3 * DAY) as any;
  assert.equal(await admin.setPhoto(1, jpeg(1), boss), null);
  const first = (await me()).photo;
  assert.match(first, /^photo-[0-9a-f]{16}$/);
  assert.equal((await me()).avatar, first);
  assert.deepEqual(await players.player(token, 3 * DAY), { id: 1, photo: first });

  const choose = (avatar: string) => players.update(token, { name: "Åsa", avatar, color: "pink" }, 3 * DAY) as any;
  assert.equal((await choose("viking")).avatar, "viking");
  assert.equal((await choose(first)).avatar, first);
  assert.equal(await admin.setPhoto(1, jpeg(2), boss), null);
  const second = (await me()).photo;
  assert.notEqual(second, first, "ny adress");
  assert.equal((await choose(first)).avatar, second, "den gamla går inte att välja");
  assert.equal(db.prepare("SELECT count(*) AS n FROM photos").get()!.n, 1);

  assert.equal((await admin.get(1))!.account.has_photo, 1);
  assert.equal(await admin.removePhoto(1, boss), null);
  assert.deepEqual([(await me()).avatar, (await me()).photo], ["dog", null], "figuren från innan bilden sattes");
  await admin.setPhoto(1, jpeg(1), boss);
  await choose("panda");
  await admin.removePhoto(1, boss);
  assert.equal((await me()).avatar, "panda", "en figur man själv har valt är kvar");
  assert.deepEqual(await admin.setPhoto(99, jpeg(1), boss), { error: "not_found" });
  assert.equal(db.prepare("SELECT count(*) AS n FROM photos").get()!.n, 0);
});

test("ingen kan ta någon annans bild, och bilden raderas med kontot", async () => {
  const { db, players, admin } = await setup();
  await admin.setPhoto(1, jpeg(1), boss);
  const { avatar } = (await admin.get(1))!.account;
  const { token }: any = await players.logIn({ username: "bo22", pin: "7306" }, 3 * DAY);
  assert.notEqual((await players.update(token, { name: "Bosse", avatar }, 3 * DAY) as any).avatar, avatar);
  const thief: any = await players.signUp({ username: "tjuv1", pin: "9174", name: "Tjuven", avatar }, 3 * DAY);
  assert.notEqual(thief.account.avatar, avatar);
  await admin.remove(1, "anna7", boss);
  assert.equal(db.prepare("SELECT count(*) AS n FROM photos").get()!.n, 0);
});

test("bara små JPEG-bilder sparas", () => {
  assert.ok(readPhoto(jpeg(1)));
  const wrap = (bytes: number[] | Buffer, type = "jpeg") => `data:image/${type};base64,${Buffer.from(bytes).toString("base64")}`;
  for (const bad of [null, "", "hej", jpeg(1).replace("jpeg", "svg+xml"), wrap([1, 2, 3, 4]), wrap([0xff, 0xd8, 0xff, 0]), wrap([0x89, 0x50, 0x4e, 0x47], "png"), `${jpeg(1)}"onload`,
    wrap(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(70_000), Buffer.from([0xff, 0xd9])]))]) assert.equal(readPhoto(bad), null);
});

test("byta namn", async () => {
  const { admin } = await setup();
  assert.equal(await admin.rename(1, " Nya  Åsa ", boss), null);
  assert.equal((await admin.get(1))!.account.name, "Nya Åsa");
  assert.deepEqual(await admin.rename(1, "!!", boss), { error: "bad_name" });
  assert.deepEqual(await admin.rename(1, "Anna 7", boss), { error: "same_name" });
});

test("radera kontot, men bara med rätt användarnamn", async () => {
  const { db, players, admin, token } = await setup();
  await players.recordSolo(token, "daily", "sv", true, "1", 3 * DAY);
  await players.saveDaily(token, "sv", 8, ["MUSIK"], 3 * DAY);
  assert.deepEqual(await admin.remove(1, "bo22", boss), { error: "wrong_username" });
  assert.equal(await admin.remove(1, "anna7", boss), null);
  for (const table of ["stats", "daily"]) assert.equal(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n, 0, table);
  assert.deepEqual((await admin.list("", "")).rows.map((row) => row.username), ["bo22"]);
});

test("loggen säger vem som gjorde vad, och inget loggas för ett konto som inte finns", async () => {
  const { admin } = await setup();
  await admin.rename(1, "Nya Åsa", boss, 10);
  await admin.remove(1, "anna7", boss, 20);
  for (const result of [await admin.unlock(1, boss), await admin.rename(1, "Någon", boss), await admin.remove(1, "anna7", boss), await admin.resetPin(1, "", boss)]) {
    assert.deepEqual(result, { error: "not_found" });
  }
  assert.deepEqual(await admin.log(), [
    { at: 20, action: "delete", username: "anna7", detail: "", admin_name: "Bosse Boss" },
    { at: 10, action: "name", username: "anna7", detail: "Åsa Disco → Nya Åsa", admin_name: "Bosse Boss" },
  ]);
});

test("dagens ord har rätt datum, och visas först när dagen är slut överallt", () => {
  const noon = Date.UTC(2027, 0, 2, 12);
  const number = dayNumber("2027-01-02", noon)!;
  assert.deepEqual(dayOf(number, noon), { date: "2027-01-02", over: false });
  assert.equal(dayOf(number, Date.UTC(2027, 0, 3, 11, 59)).over, false);
  assert.equal(dayOf(number, Date.UTC(2027, 0, 3, 12)).over, true);
});
