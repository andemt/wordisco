import { languages } from "./languages.ts";
import { AVATARS, cleanName, COLORS, pickAvatar } from "./room-state.ts";

// Konton, inloggningar och statistik. Ren logik mot en SQL-databas, så att den går
// att testa med Nodes egen SQLite. Databasen ligger i src/accounts.ts.

/** Det vi använder av Cloudflares `ctx.storage.sql` */
export interface Sql {
  exec(query: string, ...values: (string | number | null)[]): { toArray(): Record<string, any>[] };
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
const lockTime = (fails: number) => Math.min(DAY, LOCK * 2 ** (fails / MAX_FAILS - 1));
/** Workers tillåter högst 100 000 */
const ITERATIONS = 100_000;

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
  private sql: Sql;

  constructor(sql: Sql) {
    this.sql = sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL, avatar TEXT NOT NULL, color TEXT NOT NULL,
      salt TEXT NOT NULL, pin_hash TEXT NOT NULL, fails INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL, expires_at INTEGER NOT NULL) WITHOUT ROWID`);
    // lang är tom för disco. last är det senast räknade spelet.
    sql.exec(`CREATE TABLE IF NOT EXISTS stats (
      account_id INTEGER NOT NULL, mode TEXT NOT NULL, lang TEXT NOT NULL, played INTEGER NOT NULL, won INTEGER NOT NULL,
      streak INTEGER NOT NULL, last TEXT NOT NULL, PRIMARY KEY (account_id, mode, lang)) WITHOUT ROWID`);
  }

  private one(query: string, ...values: (string | number | null)[]) {
    return this.sql.exec(query, ...values).toArray()[0];
  }

  async signUp(body: Fields, now: number): Promise<SignedIn | Failure> {
    const username = cleanUsername(body.username);
    if (!username) return { error: "bad_username" };
    const name = cleanName(body.name);
    if (!name) return { error: "bad_name" };
    if (reveals(name, username)) return { error: "same_name" };
    if (!isPin(body.pin)) return { error: "bad_pin" };
    if (isWeak(body.pin)) return { error: "weak_pin" };
    const taken = () => !!this.one("SELECT id FROM accounts WHERE username = ?", username);
    if (taken()) return { error: "username_taken" };

    const salt = randomHex(16);
    const pinHash = await hashPin(body.pin, salt);
    // Någon annan kan ha hunnit före medan vi räknade
    if (taken()) return { error: "username_taken" };
    const { id } = this.one(
      "INSERT INTO accounts (username, name, avatar, color, salt, pin_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
      username, name, pickAvatar(body.avatar, true) ?? AVATARS[0], COLORS.find((c) => c === body.color) ?? COLORS[0], salt, pinHash, now);
    this.importStats(id, body.stats);
    return this.signedIn(id, now);
  }

  async logIn(body: Fields, now: number): Promise<SignedIn | Failure> {
    const username = cleanUsername(body.username);
    const account = username && this.one("SELECT id, salt, pin_hash, fails, locked_until FROM accounts WHERE username = ?", username);
    if (!account || !isPin(body.pin)) return { error: "bad_login" };
    if (now < account.locked_until) return { error: "locked" };
    // Räkna försöket innan koden kontrolleras, så att många samtidiga försök inte slinker igenom
    const fails = account.fails + 1;
    const locks = fails % MAX_FAILS === 0;
    this.sql.exec("UPDATE accounts SET fails = ?, locked_until = ? WHERE id = ?", fails, locks ? now + lockTime(fails) : 0, account.id);
    if ((await hashPin(body.pin, account.salt)) !== account.pin_hash) return { error: locks ? "locked" : "bad_login" };
    this.sql.exec("UPDATE accounts SET fails = 0, locked_until = 0 WHERE id = ?", account.id);
    return this.signedIn(account.id, now);
  }

  async logOut(token: string) {
    this.sql.exec("DELETE FROM sessions WHERE token_hash = ?", await hashToken(token));
  }

  /** Vem inloggningen gäller, eller null */
  async accountId(token: string, now: number): Promise<number | null> {
    const session = this.one("SELECT account_id FROM sessions WHERE token_hash = ? AND expires_at > ?", await hashToken(token), now);
    return session?.account_id ?? null;
  }

  async get(token: string, now: number): Promise<Account | null> {
    const id = await this.accountId(token, now);
    return id === null ? null : this.view(id);
  }

  async update(token: string, body: Fields, now: number): Promise<Account | Failure> {
    const id = await this.accountId(token, now);
    if (id === null) return { error: "logged_out" };
    const old = this.view(id);
    const name = cleanName(body.name);
    if (!name) return { error: "bad_name" };
    if (reveals(name, old.username)) return { error: "same_name" };
    this.sql.exec("UPDATE accounts SET name = ?, avatar = ?, color = ? WHERE id = ?",
      name, pickAvatar(body.avatar, true) ?? old.avatar, COLORS.find((c) => c === body.color) ?? old.color, id);
    return this.view(id);
  }

  /**
   * Räknar ett färdigt spel. `game` är dagens nummer eller något annat som skiljer spelet
   * från det förra, så att samma spel inte räknas två gånger.
   */
  record(id: number, mode: Mode, lang: string, won: boolean, game: string): Stats {
    const old = this.one("SELECT played, won, streak, last FROM stats WHERE account_id = ? AND mode = ? AND lang = ?", id, mode, lang);
    const stats: Stats = { played: old?.played ?? 0, won: old?.won ?? 0, streak: old?.streak ?? 0 };
    if (old && (mode === "daily" ? Number(game) <= Number(old.last) : game === old.last)) return stats;
    stats.played++;
    if (won) stats.won++;
    // En missad dag bryter raden
    const unbroken = mode !== "daily" || Number(old?.last) === Number(game) - 1;
    stats.streak = !won ? 0 : unbroken ? stats.streak + 1 : 1;
    this.write(id, mode, lang, stats, game);
    return stats;
  }

  private write(id: number, mode: Mode, lang: string, stats: Stats, last: string) {
    this.sql.exec("INSERT OR REPLACE INTO stats (account_id, mode, lang, played, won, streak, last) VALUES (?, ?, ?, ?, ?, ?, ?)",
      id, mode, lang, stats.played, stats.won, stats.streak, last);
  }

  /** Det man spelat ensam innan man skaffade kontot. Det kommer från webbläsaren, så orimliga värden hoppas över. */
  private importStats(id: number, raw: unknown) {
    if (typeof raw !== "object" || raw === null) return;
    for (const mode of ["daily", "random"] as const) {
      for (const lang of Object.keys(languages)) {
        const value = (raw as Record<string, any>)[`${mode}:${lang}`];
        const { played, won, streak, last } = value ?? {};
        if (![played, won, streak, last].every((n) => Number.isInteger(n) && n >= 0 && n <= 100_000)) continue;
        if (!played || won > played || streak > won) continue;
        this.write(id, mode, lang, { played, won, streak }, mode === "daily" ? String(last) : "");
      }
    }
  }

  private async signedIn(id: number, now: number): Promise<SignedIn> {
    const token = randomHex(32);
    const tokenHash = await hashToken(token);
    this.sql.exec("DELETE FROM sessions WHERE account_id = ? AND expires_at <= ?", id, now);
    this.sql.exec("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)", tokenHash, id, now + SESSION_DAYS * DAY);
    return { token, account: this.view(id) };
  }

  private view(id: number): Account {
    const { username, name, avatar, color } = this.one("SELECT username, name, avatar, color FROM accounts WHERE id = ?", id);
    const rows = this.sql.exec("SELECT mode, lang, played, won, streak FROM stats WHERE account_id = ?", id).toArray();
    const stats = Object.fromEntries(rows.map(({ mode, lang, played, won, streak }) => [lang ? `${mode}:${lang}` : mode, { played, won, streak }]));
    return { username, name, avatar, color, stats };
  }
}
