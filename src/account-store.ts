import { languages } from "./languages.ts";
import { AVATARS, cleanName, COLORS, pickAvatar, type MatchResult } from "./room-state.ts";

// Konton, inloggningar och statistik i D1. Tabellerna finns i migrations/.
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
  /** Nyckeln är "daily:sv", "random:en" eller "disco" */
  stats: Record<string, Stats>;
}
type Fields = Record<string, unknown>;
type Failure = { error: string };
type SignedIn = { token: string; account: Account };

const DAY = 86_400_000;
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
const randomHex = (length: number) => hex(crypto.getRandomValues(new Uint8Array(length)));
const text = (value: string) => new TextEncoder().encode(value);

async function hashPin(pin: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", text(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: text(salt), iterations: ITERATIONS }, key, 256));
}
/** Databasen har bara ett avtryck av inloggningen, så att den som läser den inte kan logga in */
const hashToken = async (token: string) => hex(await crypto.subtle.digest("SHA-256", text(token)));

const cleanUsername = (value: unknown) => {
  const username = typeof value === "string" ? value.trim().toLowerCase() : "";
  return /^[a-z0-9]{3,16}$/.test(username) ? username : null;
};
const isPin = (value: unknown): value is string => typeof value === "string" && /^\d{4}$/.test(value);
/** 0000, 1234 och liknande är det första någon provar */
const isWeak = (pin: string) => [0, 1, 9].some((step) => [...pin].every((n, i) => !i || +n === (+pin[i - 1] + step) % 10));
/** Användarnamnet är halva inloggningen, så det får inte visas för andra som namn */
const reveals = (name: string, username: string) => name.toLowerCase().replace(/\s/g, "") === username;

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
    return this.signIn(created.id, now, this.importStats(created.id, body.stats));
  }

  async logIn(body: Fields, now = Date.now()): Promise<SignedIn | Failure> {
    const username = cleanUsername(body.username);
    if (!username || !isPin(body.pin)) return { error: "bad_login" };
    // Räkna försöket innan koden kontrolleras, och i samma fråga som låsningen, så att
    // många samtidiga försök inte slinker igenom. Låstiden dubblas, men 2^7 räcker till ett dygn.
    const account = await this.sql(
      `UPDATE accounts SET fails = fails + 1, locked_until = CASE WHEN (fails + 1) % ?1 = 0
         THEN ?2 + min(?3, ?4 * (1 << min(7, (fails + 1) / ?1 - 1))) ELSE 0 END
       WHERE username = ?5 AND locked_until <= ?2 RETURNING id, salt, pin_hash, locked_until`,
      MAX_FAILS, now, DAY, LOCK, username).first();
    if (!account) {
      const exists = await this.sql("SELECT id FROM accounts WHERE username = ?", username).first();
      return { error: exists ? "locked" : "bad_login" };
    }
    if ((await hashPin(body.pin, account.salt)) !== account.pin_hash) return { error: account.locked_until ? "locked" : "bad_login" };
    return this.signIn(account.id, now, [this.sql("UPDATE accounts SET fails = 0, locked_until = 0 WHERE id = ?", account.id)]);
  }

  async logOut(token: string) {
    await this.db.batch([this.sql("DELETE FROM sessions WHERE token_hash = ?", await hashToken(token))]);
  }

  /** Vem inloggningen gäller, eller null */
  async accountId(token: string, now = Date.now()): Promise<number | null> {
    const session = await this.sql("SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?", await hashToken(token), now).first();
    return session?.account_id ?? null;
  }

  async get(token: string, now = Date.now()): Promise<Account | null> {
    const id = await this.accountId(token, now);
    return id === null ? null : this.view(id);
  }

  async update(token: string, body: Fields, now = Date.now()): Promise<Account | Failure> {
    const old = await this.sql(
      `SELECT id, username, avatar, color FROM accounts
       WHERE id = (SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?)`, await hashToken(token), now).first();
    if (!old) return { error: "logged_out" };
    const name = cleanName(body.name);
    if (!name) return { error: "bad_name" };
    if (reveals(name, old.username)) return { error: "same_name" };
    return this.view(old.id, [this.sql("UPDATE accounts SET name = ?, avatar = ?, color = ? WHERE id = ?",
      name, pickAvatar(body.avatar, true) ?? old.avatar, COLORS.find((c) => c === body.color) ?? old.color, old.id)]);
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

  /** En färdig match i ett rum */
  async recordDisco(results: MatchResult[], game: string) {
    await this.db.batch(results.map(({ account, won }) => this.count(account, "disco", "", won, game)));
  }

  /**
   * Räknar ett färdigt spel. `game` är dagens nummer eller något annat som skiljer spelet
   * från det förra, så att samma spel inte räknas två gånger. En missad dag bryter raden.
   */
  private count(id: number, mode: Mode, lang: string, won: boolean, game: string) {
    return this.sql(
      `INSERT INTO stats (account_id, mode, lang, played, won, streak, last) VALUES (?1, ?2, ?3, 1, ?4, ?4, ?5)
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
      this.sql("SELECT username, name, avatar, color FROM accounts WHERE id = ?", id),
      this.sql("SELECT mode, lang, played, won, streak FROM stats WHERE account_id = ?", id),
    ]);
    const [account, rows] = answers.slice(-2).map((answer) => answer.results);
    const stats = Object.fromEntries(rows.map(({ mode, lang, played, won, streak }) => [lang ? `${mode}:${lang}` : mode, { played, won, streak }]));
    const { username, name, avatar, color } = account[0];
    return { username, name, avatar, color, stats };
  }
}
