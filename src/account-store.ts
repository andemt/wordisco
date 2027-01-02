import { shareFrom } from "../public/site.js";
import { languages } from "./languages.ts";
import { AVATARS, cleanName, COLORS, pickAvatar, type MatchResult } from "./room-state.ts";

// Konton, inloggningar, statistik och dagens ord i D1. Tabellerna finns i migrations/.
//
// Varje fråga är ett eget anrop, och andra anrop kan hinna emellan. Räkna därför aldrig
// ut ett nytt värde här av ett som nyss lästes. Låt databasen göra det i en enda fråga.

/** Det vi använder av D1, så att testerna kan köra mot Nodes egen SQLite */
export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first(): Promise<any>;
}
export interface Database {
  prepare(query: string): Statement;
  /** Allt eller inget sparas */
  batch(statements: Statement[]): Promise<{ results: any[] }[]>;
}

export type Mode = "daily" | "random" | "disco";
export interface Stats { played: number; won: number; streak: number }
export interface Account {
  username: string;
  name: string;
  avatar: string;
  color: string;
  /** Bilden som admin har satt på kontot. Spelaren kan välja den bland figurerna. */
  photo: string | null;
  /** Sist i länkar man delar. Slumpad, så den får andra se. */
  shareCode: string | null;
  /** Nyckeln är "daily:sv", "random:en" eller "disco" */
  stats: Record<string, Stats>;
}
type Fields = Record<string, unknown>;
/** `left` är hur många försök som är kvar innan kontot låses, efter en fel pinkod */
type Failure = { error: string; left?: number };
type SignedIn = { token: string; account: Account };

export const DAY = 86_400_000;
export const SESSION_DAYS = 365;
/**
 * Var femte fel i rad låser kontot: först en kvart, sedan dubbelt så länge varje gång, högst ett dygn.
 * Fyra siffror är bara 10 000 koder, men så här tar det ändå år att prova alla.
 */
const MAX_FAILS = 5;
const LOCK = 15 * 60_000;
/** Ryms i gratisplanens 10 ms processortid. Ändras den slutar alla sparade pinkoder att fungera. */
const ITERATIONS = 20_000;

const hex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, "0")).join("");
export const randomHex = (length: number) => hex(crypto.getRandomValues(new Uint8Array(length)));
const text = (value: string) => new TextEncoder().encode(value);

export async function hashPin(pin: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", text(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: text(salt), iterations: ITERATIONS }, key, 256));
}
/** Databasen har bara ett avtryck av inloggningen, så att den som läser den inte kan logga in */
const hashToken = async (token: string) => hex(await crypto.subtle.digest("SHA-256", text(token)));

const cleanUsername = (value: unknown) => {
  const username = typeof value === "string" ? value.trim().toLowerCase() : "";
  return /^[a-z0-9]{3,16}$/.test(username) ? username : null;
};
export const isPin = (value: unknown): value is string => typeof value === "string" && /^\d{4}$/.test(value);
/** Vanliga koder som inte följer något av mönstren i isWeak */
const COMMON_PINS = ["1004", "2000", "2001", "2002", "2580", "0852", "2468", "1357", "1990", "1998", "1999", "1984"];
/** Det första någon provar: 0000, 1234, 9876, 7890, 1212, 1122 och COMMON_PINS */
export const isWeak = (pin: string) =>
  [0, 1, 9].some((step) => [...pin].every((n, i) => !i || +n === (+pin[i - 1] + step) % 10)) ||
  /^(\d\d)\1$|^(\d)\2(\d)\3$/.test(pin) || COMMON_PINS.includes(pin);
/** Användarnamnet är halva inloggningen, så det får inte visas för andra som namn */
export const reveals = (name: string, username: string) => name.toLowerCase().replace(/\s/g, "") === username;

/** En delad länk. `code` är "-" om den som delade var utloggad. */
export interface Share { code: string; kind: "room" | "game" }
/** Det webbläsaren skickar när man skapar konto, eller null om det inte stämmer */
export function readShare(raw: unknown): Share | null {
  const { code, kind } = (raw ?? {}) as Fields;
  return typeof code === "string" && shareFrom(`s=${code}`) === code && (kind === "room" || kind === "game") ? { code, kind } : null;
}

/** Kontots egen bild, som den heter bland figurerna. I en fråga som läser från accounts. */
const PHOTO = "(SELECT 'photo-' || photos.id FROM photos WHERE photos.account_id = accounts.id) AS photo";

/** Tar bort kontot och allt som hör till det. Används också av adminsidan. */
export const removal = (db: Database, id: number): Statement[] => [
  db.prepare("DELETE FROM stats WHERE account_id = ?").bind(id),
  db.prepare("DELETE FROM daily WHERE account_id = ?").bind(id),
  db.prepare("DELETE FROM sessions WHERE account_id = ?").bind(id),
  db.prepare("DELETE FROM shares WHERE account_id = ?").bind(id),
  db.prepare("DELETE FROM photos WHERE account_id = ?").bind(id),
  db.prepare("UPDATE accounts SET referred_by = NULL, referred_via = NULL WHERE referred_by = ?").bind(id),
  db.prepare("DELETE FROM accounts WHERE id = ?").bind(id),
];

export class AccountStore {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  private sql(query: string, ...values: (string | number | null)[]) {
    return this.db.prepare(query).bind(...values);
  }

  async signUp(body: Fields, now = Date.now()): Promise<SignedIn | Failure> {
    const username = cleanUsername(body.username);
    if (!username) return { error: "bad_username" };
    const name = cleanName(body.name);
    if (!name) return { error: "bad_name" };
    if (reveals(name, username)) return { error: "same_name" };
    if (!isPin(body.pin)) return { error: "bad_pin" };
    if (isWeak(body.pin)) return { error: "weak_pin" };

    const salt = randomHex(16);
    const created = await this.sql(
      `INSERT INTO accounts (username, name, avatar, color, salt, pin_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (username) DO NOTHING RETURNING id`,
      username, name, pickAvatar(body.avatar, true) ?? AVATARS[0], COLORS.find((c) => c === body.color) ?? COLORS[0],
      salt, await hashPin(body.pin, salt), now).first();
    if (!created) return { error: "username_taken" };
    return this.signIn(created.id, now, [...this.importStats(created.id, body.stats), ...this.refer(created.id, body.share)]);
  }

  /** Kom man genom någons delade länk sparas vem det var. Det syns bara på adminsidan. */
  private refer(id: number, raw: unknown): Statement[] {
    const share = readShare(raw);
    if (!share || share.code === "-") return [];
    return [this.sql(
      "UPDATE accounts SET (referred_by, referred_via) = (SELECT id, ?3 FROM accounts WHERE share_code = ?2 AND id <> ?1) WHERE id = ?1",
      id, share.code, share.kind)];
  }

  /** Någon öppnade en delad länk. Räknas för den som delade, men inte när man öppnar sin egen. `token` är besökarens inloggning. */
  async countShare({ code, kind }: Share, token: string | null, now = Date.now()) {
    await this.db.batch([this.sql(
      `INSERT INTO shares (account_id, kind, guests, members, last_at)
       SELECT owner, ?2, visitor IS NULL, visitor IS NOT NULL, ?4 FROM (
         SELECT id AS owner, (SELECT account_id FROM sessions WHERE token_hash = ?3 AND expires_at > ?4) AS visitor
         FROM accounts WHERE share_code = ?1) WHERE visitor IS NOT owner
       ON CONFLICT (account_id, kind) DO UPDATE SET
         guests = guests + excluded.guests, members = members + excluded.members, last_at = excluded.last_at`,
      code, kind, token && await hashToken(token), now)]);
  }

  async logIn(body: Fields, now = Date.now()): Promise<SignedIn | Failure> {
    const username = cleanUsername(body.username);
    if (!username) return { error: "bad_login" };
    const checked = await this.checkPin(username, body.pin, now);
    if ("error" in checked) return checked;
    return this.signIn(checked.id, now, [this.unlock(checked.id)]);
  }

  /** Rätt pinkod? Fel räknas mot låsningen. Den som får ett id ska också köra `unlock`, som nollställer räkningen. */
  private async checkPin(username: string, pin: unknown, now: number): Promise<{ id: number } | Failure> {
    if (!isPin(pin)) return { error: "bad_login" };
    // Räkna försöket innan koden kontrolleras, och i samma fråga som låsningen, så att
    // många samtidiga försök inte slinker igenom. Låstiden dubblas, men 2^7 räcker till ett dygn.
    const account = await this.sql(
      `UPDATE accounts SET fails = fails + 1, locked_until = CASE WHEN (fails + 1) % ?1 = 0
         THEN ?2 + min(?3, ?4 * (1 << min(7, (fails + 1) / ?1 - 1))) ELSE 0 END
       WHERE username = ?5 AND locked_until <= ?2 RETURNING id, salt, pin_hash, locked_until, fails`,
      MAX_FAILS, now, DAY, LOCK, username).first();
    if (!account) {
      const exists = await this.sql("SELECT id FROM accounts WHERE username = ?", username).first();
      return { error: exists ? "locked" : "bad_login" };
    }
    if ((await hashPin(pin, account.salt)) !== account.pin_hash) {
      return account.locked_until ? { error: "locked" } : { error: "bad_login", left: MAX_FAILS - account.fails % MAX_FAILS };
    }
    return { id: account.id };
  }

  private unlock(id: number) {
    return this.sql("UPDATE accounts SET fails = 0, locked_until = 0 WHERE id = ?", id);
  }

  /** Den som är inloggad måste också kunna pinkoden för att byta den eller radera kontot */
  private async confirm(token: string, pin: unknown, now: number): Promise<{ id: number } | Failure> {
    const account = await this.sql(
      `SELECT username FROM accounts
       WHERE id = (SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?)`, await hashToken(token), now).first();
    if (!account) return { error: "logged_out" };
    const checked = await this.checkPin(account.username, pin, now);
    return "error" in checked && checked.error === "bad_login" ? { ...checked, error: "wrong_pin" } : checked;
  }

  /** Byter pinkod från `pin` till `newPin`. Alla andra enheter loggas ut, för någon kan ha kommit in med den gamla. */
  async changePin(token: string, body: Fields, now = Date.now()): Promise<Account | Failure> {
    if (!isPin(body.newPin)) return { error: "bad_pin" };
    if (isWeak(body.newPin)) return { error: "weak_pin" };
    if (body.newPin === body.pin) return { error: "same_pin" };   // före kontrollen, så att det inte räknas som ett försök
    const checked = await this.confirm(token, body.pin, now);
    if ("error" in checked) return checked;
    const salt = randomHex(16);
    return this.view(checked.id, [
      this.unlock(checked.id),
      this.sql("UPDATE accounts SET salt = ?, pin_hash = ? WHERE id = ?", salt, await hashPin(body.newPin, salt), checked.id),
      this.sql("DELETE FROM sessions WHERE account_id = ? AND token_hash <> ?", checked.id, await hashToken(token)),
    ]);
  }

  /** Raderar kontot med statistik och inloggningar. Det går inte att ångra. Ger null när det är gjort. */
  async remove(token: string, body: Fields, now = Date.now()): Promise<Failure | null> {
    const checked = await this.confirm(token, body.pin, now);
    if ("error" in checked) return checked;
    await this.db.batch(removal(this.db, checked.id));
    return null;
  }

  async logOut(token: string) {
    await this.db.batch([this.sql("DELETE FROM sessions WHERE token_hash = ?", await hashToken(token))]);
  }

  /** Vem inloggningen gäller, eller null */
  async accountId(token: string, now = Date.now()): Promise<number | null> {
    const session = await this.sql("SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?", await hashToken(token), now).first();
    return session?.account_id ?? null;
  }

  /** Det ett rum behöver veta om den som ansluter */
  async player(token: string, now = Date.now()): Promise<{ id: number; photo: string | null } | null> {
    return this.sql(`SELECT id, ${PHOTO} FROM accounts WHERE id = (SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?)`,
      await hashToken(token), now).first();
  }

  async get(token: string, now = Date.now()): Promise<Account | null> {
    const id = await this.accountId(token, now);
    return id === null ? null : this.view(id);
  }

  async update(token: string, body: Fields, now = Date.now()): Promise<Account | Failure> {
    const old = await this.sql(
      `SELECT id, username, avatar, color, ${PHOTO} FROM accounts
       WHERE id = (SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?)`, await hashToken(token), now).first();
    if (!old) return { error: "logged_out" };
    const name = cleanName(body.name);
    if (!name) return { error: "bad_name" };
    if (reveals(name, old.username)) return { error: "same_name" };
    return this.view(old.id, [this.sql("UPDATE accounts SET name = ?, avatar = ?, color = ? WHERE id = ?",
      name, pickAvatar(body.avatar, true, old.photo) ?? old.avatar, COLORS.find((c) => c === body.color) ?? old.color, old.id)]);
  }

  /** Ett färdigt spel för en. Ger null om inloggningen inte gäller. */
  async recordSolo(token: string, mode: Mode, lang: string, won: boolean, game: string, now = Date.now()): Promise<Stats | null> {
    const id = await this.accountId(token, now);
    if (id === null) return null;
    const [, { results }] = await this.db.batch([
      this.count(id, mode, lang, won, game),
      this.sql("SELECT played, won, streak FROM stats WHERE account_id = ? AND mode = ? AND lang = ?", id, mode, lang),
    ]);
    return results[0];
  }

  /**
   * Sparar dagens ord efter en gissning. `guesses` är alla gissningar hittills. De måste börja med dem som
   * redan är sparade, annars har man spelat vidare på en annan enhet. Då sparas inget och svaret är false.
   * Ger null om inloggningen inte gäller.
   */
  async saveDaily(token: string, lang: string, number: number, guesses: string[], now = Date.now()): Promise<boolean | null> {
    const [hash, words] = [await hashToken(token), guesses.join(",")];
    const [, { results }] = await this.db.batch([
      this.sql(
        `INSERT INTO daily (account_id, lang, number, guesses)
         SELECT account_id, ?2, ?3, ?4 FROM sessions WHERE token_hash = ?1 AND expires_at > ?5
         ON CONFLICT (account_id, lang) DO UPDATE SET number = ?3, guesses = ?4
         WHERE number < ?3 OR (number = ?3 AND instr(?4, guesses || ',') = 1)`, hash, lang, number, words, now),
      this.sql(
        `SELECT number, guesses FROM daily WHERE lang = ?2 AND account_id =
         (SELECT account_id FROM sessions WHERE token_hash = ?1 AND expires_at > ?3)`, hash, lang, now),
    ]);
    if (!results.length) return null;
    // Är det sparade nyare är spelaren kvar i gårdagen, i en annan tidszon. Det får hen spela klart, men det sparas inte.
    return results[0].number > number || results[0].guesses === words;
  }

  /** Dagens ord på alla språk, eller null om inloggningen inte gäller */
  async getDaily(token: string, number: number, now = Date.now()): Promise<{ lang: string; guesses: string[] }[] | null> {
    const id = await this.accountId(token, now);
    if (id === null) return null;
    const [{ results }] = await this.db.batch([this.sql("SELECT lang, guesses FROM daily WHERE account_id = ? AND number = ?", id, number)]);
    return results.map(({ lang, guesses }) => ({ lang, guesses: guesses.split(",") }));
  }

  /**
   * Bara för testpanelen, se dev.ts: glömmer dagens ord, så att det går att spela igen. Är det redan räknat
   * dras det av från statistiken. Efter en förlust går det inte att veta hur lång raden var, så den blir 0.
   */
  async forgetDaily(token: string, lang: string, number: number, won: boolean, now = Date.now()) {
    const id = await this.accountId(token, now);
    if (id === null) return;
    await this.db.batch([
      this.sql("DELETE FROM daily WHERE account_id = ? AND lang = ? AND number = ?", id, lang, number),
      this.sql(
        `UPDATE stats SET played = played - 1, won = won - ?4, streak = MAX(streak - 1, 0), last = ?5
         WHERE account_id = ?1 AND mode = 'daily' AND lang = ?2 AND CAST(last AS INTEGER) = ?3`, id, lang, number, Number(won), String(number - 1)),
    ]);
  }

  /** En färdig match i ett rum */
  async recordDisco(results: MatchResult[], game: string) {
    await this.db.batch(results.map(({ account, won }) => this.count(account, "disco", "", won, game)));
  }

  /**
   * Räknar ett färdigt spel. `game` är dagens nummer eller något annat som skiljer spelet
   * från det förra, så att samma spel inte räknas två gånger. En missad dag bryter raden.
   * Ett konto som har raderats mitt i en match räknas inte.
   */
  private count(id: number, mode: Mode, lang: string, won: boolean, game: string) {
    return this.sql(
      `INSERT INTO stats (account_id, mode, lang, played, won, streak, last)
       SELECT ?1, ?2, ?3, 1, ?4, ?4, ?5 WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?1)
       ON CONFLICT (account_id, mode, lang) DO UPDATE SET
         played = played + 1,
         won = won + ?4,
         streak = CASE WHEN ?4 = 0 THEN 0
           WHEN ?2 <> 'daily' OR CAST(last AS INTEGER) = CAST(?5 AS INTEGER) - 1 THEN streak + 1
           ELSE 1 END,
         last = ?5
       WHERE CASE WHEN ?2 = 'daily' THEN CAST(?5 AS INTEGER) > CAST(last AS INTEGER) ELSE last <> ?5 END`,
      id, mode, lang, Number(won), game);
  }

  /** Det man spelat ensam innan man skaffade kontot. Det kommer från webbläsaren, så orimliga värden hoppas över. */
  private importStats(id: number, raw: unknown): Statement[] {
    if (typeof raw !== "object" || raw === null) return [];
    const statements: Statement[] = [];
    for (const mode of ["daily", "random"] as const) {
      for (const lang of Object.keys(languages)) {
        const value = (raw as Record<string, any>)[`${mode}:${lang}`];
        const { played, won, streak, last } = value ?? {};
        if (![played, won, streak, last].every((n) => Number.isInteger(n) && n >= 0 && n <= 100_000)) continue;
        if (!played || won > played || streak > won) continue;
        statements.push(this.sql("INSERT INTO stats (account_id, mode, lang, played, won, streak, last) VALUES (?, ?, ?, ?, ?, ?, ?)",
          id, mode, lang, played, won, streak, mode === "daily" ? String(last) : ""));
      }
    }
    return statements;
  }

  /** Loggar in, och sparar `also` samtidigt */
  private async signIn(id: number, now: number, also: Statement[]): Promise<SignedIn> {
    const token = randomHex(32);
    const account = await this.view(id, [
      ...also,
      this.sql("DELETE FROM sessions WHERE account_id = ? AND expires_at <= ?", id, now),
      this.sql("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)", await hashToken(token), id, now + SESSION_DAYS * DAY),
    ]);
    return { token, account };
  }

  /** Kontot som spelaren själv ser det, efter att `first` har sparats */
  private async view(id: number, first: Statement[] = []): Promise<Account> {
    const answers = await this.db.batch([
      ...first,
      // Skulle koden vara upptagen händer inget, och då försöker vi igen nästa gång
      this.sql("UPDATE OR IGNORE accounts SET share_code = ? WHERE id = ? AND share_code IS NULL", randomHex(3), id),
      this.sql(`SELECT username, name, avatar, color, share_code, ${PHOTO} FROM accounts WHERE id = ?`, id),
      this.sql("SELECT mode, lang, played, won, streak FROM stats WHERE account_id = ?", id),
    ]);
    const [account, rows] = answers.slice(-2).map((answer) => answer.results);
    const stats = Object.fromEntries(rows.map(({ mode, lang, played, won, streak }) => [lang ? `${mode}:${lang}` : mode, { played, won, streak }]));
    const { username, name, avatar, color, photo, share_code: shareCode } = account[0];
    return { username, name, avatar, color, photo, shareCode, stats };
  }
}
