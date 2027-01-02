import { DAY, hashPin, isPin, isWeak, randomHex, removal, reveals, SESSION_DAYS, type Database, type Statement } from "./account-store.ts";
import type { Admin } from "./auth.ts";
import { readPhoto } from "./photos.ts";
import { cleanName } from "./room-state.ts";

// Det adminsidan gör med kontona. Allt som ändras sparas i admin_log, i samma anrop som ändringen.

type Failure = { error: string };
type Value = string | number | null;

export const MAX_ROWS = 200;
const SORTS: Record<string, string> = {
  created: "created_at DESC",
  seen: "last_login DESC",
  played: "played DESC",
  username: "username",
};
/** SQLite gör bara om A–Z till små bokstäver */
const LOWER_NAME = [..."ÅÄÖÆØÉÈÊËÀÂÇÑÍÓÚÜ"].reduce((sql, c) => `replace(${sql}, '${c}', '${c.toLowerCase()}')`, "lower(a.name)");
/** En inloggning gäller i ett år, så tiden den går ut visar också när den gjordes */
const YEAR = SESSION_DAYS * DAY;

export class AdminStore {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  private sql(query: string, ...values: Value[]) {
    return this.db.prepare(query).bind(...values);
  }

  async list(search: string, sort: string, now = Date.now()) {
    const [{ results: rows }, { results: [{ total }] }] = await this.db.batch([
      this.sql(
        `SELECT a.id, a.username, a.name, a.avatar, a.color, a.created_at, a.fails, a.locked_until > ?2 AS locked,
           (SELECT max(expires_at) - ?3 FROM sessions WHERE account_id = a.id) AS last_login,
           (SELECT coalesce(sum(played), 0) FROM stats WHERE account_id = a.id) AS played
         FROM accounts a WHERE ?1 = '' OR instr(a.username, ?1) OR instr(${LOWER_NAME}, ?1)
         ORDER BY ${Object.hasOwn(SORTS, sort) ? SORTS[sort] : SORTS.created}, id LIMIT ${MAX_ROWS}`,
        search.trim().toLowerCase().slice(0, 30), now, YEAR),
      this.sql("SELECT count(*) AS total FROM accounts"),
    ]);
    return { total, rows };
  }

  /** Ett konto. Visar hur det har spelats, så att man kan fråga spelaren något för att veta att det är rätt person. */
  async get(id: number, now = Date.now()) {
    const answers = await this.db.batch([
      this.sql(
        `SELECT id, username, name, avatar, color, created_at, fails, locked_until, locked_until > ?2 AS locked,
           EXISTS (SELECT 1 FROM photos WHERE account_id = ?1) AS has_photo FROM accounts WHERE id = ?1`, id, now),
      this.sql("SELECT mode, lang, played, won, streak FROM stats WHERE account_id = ? ORDER BY mode, lang", id),
      this.sql("SELECT expires_at - ?2 AS at FROM sessions WHERE account_id = ?1 AND expires_at > ?3 ORDER BY at DESC", id, YEAR, now),
      // Hur många gissningar, men aldrig orden
      this.sql("SELECT lang, number, length(guesses) - length(replace(guesses, ',', '')) + 1 AS guesses FROM daily WHERE account_id = ? ORDER BY number DESC, lang", id),
      this.sql("SELECT r.id, r.username, r.name, a.referred_via AS via FROM accounts a JOIN accounts r ON r.id = a.referred_by WHERE a.id = ?", id),
      this.sql(`SELECT id, username, name, referred_via AS via, created_at FROM accounts WHERE referred_by = ? ORDER BY created_at DESC, id LIMIT ${MAX_ROWS}`, id),
      this.sql("SELECT kind, guests, members, last_at FROM shares WHERE account_id = ? ORDER BY kind DESC", id),
    ]);
    const [[account], stats, logins, daily, [referrer = null], recruits, shares] = answers.map((answer) => answer.results);
    return account ? { account, stats, logins: logins.map(({ at }) => at as number), daily, referrer, recruits, shares } : null;
  }

  /** Nollställer fel pinkoder och låsningen. Pinkoden är kvar. */
  async unlock(id: number, admin: Admin, now = Date.now()): Promise<Failure | null> {
    return this.change(id, admin, now, "unlock", "", [this.sql("UPDATE accounts SET fails = 0, locked_until = 0 WHERE id = ?", id)]);
  }

  /** Ny pinkod, slumpad om ingen anges. Kontot låses upp och alla enheter loggas ut. */
  async resetPin(id: number, pin: unknown, admin: Admin, now = Date.now()): Promise<{ pin: string } | Failure> {
    const next = pin === undefined || pin === "" ? randomPin() : pin;
    if (!isPin(next)) return { error: "bad_pin" };
    if (isWeak(next)) return { error: "weak_pin" };
    const salt = randomHex(16);
    const failed = await this.change(id, admin, now, "pin", "", [
      this.sql("UPDATE accounts SET salt = ?, pin_hash = ?, fails = 0, locked_until = 0 WHERE id = ?", salt, await hashPin(next, salt), id),
      this.sql("DELETE FROM sessions WHERE account_id = ?", id),
    ]);
    return failed ?? { pin: next };
  }

  /** Byter namnet som andra ser, med samma regler som i profilen */
  async rename(id: number, value: unknown, admin: Admin, now = Date.now()): Promise<Failure | null> {
    const name = cleanName(value);
    if (!name) return { error: "bad_name" };
    const account = await this.sql("SELECT username, name FROM accounts WHERE id = ?", id).first();
    if (account && reveals(name, account.username)) return { error: "same_name" };
    return this.change(id, admin, now, "name", `${account?.name} → ${name}`, [this.sql("UPDATE accounts SET name = ? WHERE id = ?", name, id)]);
  }

  /** Sätter en bild på kontot, i stället för figuren. En ny bild får alltid en ny adress, så att webbläsarna inte visar den gamla. */
  async setPhoto(id: number, value: unknown, admin: Admin, now = Date.now()): Promise<Failure | null> {
    const image = readPhoto(value);
    if (!image) return { error: "bad_photo" };
    const photo = randomHex(8);
    return this.change(id, admin, now, "photo", "", [
      this.sql(
        `INSERT INTO photos (account_id, id, image, figure, created_at)
         SELECT a.id, ?2, ?3, CASE WHEN a.avatar LIKE 'photo-%' THEN (SELECT figure FROM photos WHERE account_id = a.id) ELSE a.avatar END, ?4
         FROM accounts a WHERE a.id = ?1
         ON CONFLICT (account_id) DO UPDATE SET id = excluded.id, image = excluded.image, figure = excluded.figure, created_at = excluded.created_at`,
        id, photo, image, now),
      this.sql("UPDATE accounts SET avatar = ? WHERE id = ?", `photo-${photo}`, id),
    ]);
  }

  /** Tar bort bilden. Har spelaren den som figur kommer den tecknade från innan tillbaka. */
  async removePhoto(id: number, admin: Admin, now = Date.now()): Promise<Failure | null> {
    return this.change(id, admin, now, "no_photo", "", [
      this.sql("UPDATE accounts SET avatar = (SELECT figure FROM photos WHERE account_id = ?1) WHERE id = ?1 AND avatar LIKE 'photo-%'", id),
      this.sql("DELETE FROM photos WHERE account_id = ?", id),
    ]);
  }

  /** Raderar kontot. Användarnamnet måste stämma, så att det inte blir fel konto. Det går inte att ångra. */
  async remove(id: number, username: unknown, admin: Admin, now = Date.now()): Promise<Failure | null> {
    const account = await this.sql("SELECT username FROM accounts WHERE id = ?", id).first();
    if (account && username !== account.username) return { error: "wrong_username" };
    return this.change(id, admin, now, "delete", "", removal(this.db, id));
  }

  async log() {
    const [{ results }] = await this.db.batch([this.sql("SELECT at, action, username, detail, admin_name FROM admin_log ORDER BY id DESC LIMIT 100")]);
    return results;
  }

  /** Loggraden skrivs först, medan kontot finns. Finns det inte blir det ingen rad, och ändringen gör ingenting. */
  private async change(id: number, admin: Admin, now: number, action: string, detail: string, statements: Statement[]): Promise<Failure | null> {
    const [{ results }] = await this.db.batch([
      this.sql(
        `INSERT INTO admin_log (at, action, account_id, username, detail, admin_id, admin_name)
         SELECT ?2, ?3, id, username, ?4, ?5, ?6 FROM accounts WHERE id = ?1 RETURNING id`, id, now, action, detail, admin.id, admin.name),
      ...statements,
    ]);
    return results.length ? null : { error: "not_found" };
  }
}

function randomPin(): string {
  for (;;) {
    const pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10_000).padStart(4, "0");
    if (!isWeak(pin)) return pin;
  }
}
