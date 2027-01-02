import { langFrom, shareFrom, shareKind, splitPath } from "../public/site.js";
import type { Share } from "./account-store.ts";
import type { Room } from "./room-state.ts";

// Anonym statistik om spelet i Cloudflares Analytics Engine. Servern skriver den när något ändå händer, så webbläsaren
// gör inga extra anrop. Namn, rumskoder, konton och IP-adresser får aldrig sparas här.
// Kolumnerna förklaras i tools/stats-queries.md, och frågorna står i stats-queries.ts.

export interface Event {
  event: "visit" | "signup" | "solo_start" | "solo_end" | "match_start" | "match_end" | "match_cancel";
  lang?: string;
  country?: string;
  os?: string;
  form?: string;
  /** Sidan som öppnades */
  page?: string;
  mode?: "daily" | "random";
  result?: "won" | "lost";
  winBy?: string;
  host?: "plays" | "watches";
  headStart?: "yes" | "no";
  botLevel?: string;
  /** Kom genom en delad länk, från någon som var inloggad eller utloggad. Aldrig vem. */
  sharer?: "account" | "anon";
  guesses?: number;
  /** Dagens ords nummer */
  number?: number;
  humans?: number;
  bots?: number;
  rounds?: number;
  minutes?: number;
  /** Rundan man var på när matchen slutade */
  round?: number;
}

/** Ordningen är fast, eftersom frågorna läser efter plats. Lägg bara till nya fält sist. */
export function toPoint(e: Event) {
  return {
    indexes: [e.event],
    blobs: [e.event, e.lang, e.country, e.os, e.form, e.page, e.mode, e.result, e.winBy, e.host, e.headStart, e.botLevel, e.sharer].map((v) => v ?? ""),
    doubles: [e.guesses, e.number, e.humans, e.bots, e.rounds, e.minutes, e.round].map((v) => v ?? -1),
  };
}

/** Statistiken får aldrig stoppa spelet */
export function record(env: Env, event: Event) {
  try {
    env.STATS?.writeDataPoint(toPoint(event));
  } catch (e) {
    console.error(e);
  }
}

/** Land och ungefärlig enhet. En iPad ser ut som en Mac. */
export function whereFrom(request: Request): Pick<Event, "country" | "os" | "form"> {
  const ua = request.headers.get("User-Agent") ?? "";
  const os = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : /Windows/.test(ua) ? "windows"
    : /Macintosh/.test(ua) ? "macos" : /Linux|CrOS/.test(ua) ? "linux" : "other";
  const tablet = /iPad/.test(ua) || (os === "android" && !/Mobile/.test(ua));
  const form = tablet ? "tablet" : os === "ios" || os === "android" ? "mobile" : "desktop";
  return { country: (request.cf?.country as string | undefined) ?? "XX", os, form };
}

/**
 * Ett besök, eller null om det inte är en människa som kommer till spelet. Webbläsare säger själva att de öppnar en sida
 * (Sec-Fetch-Dest), vilket de flesta robotar och förhandsvisningar inte gör. Byter man språk laddas sidan om från
 * spelet självt, och det är inget nytt besök.
 */
export function visitOf(request: Request): Event | null {
  const header = (name: string) => request.headers.get(name) ?? "";
  if (request.method !== "GET" || header("Sec-Fetch-Dest") !== "document" || header("Sec-Fetch-Site") === "same-origin") return null;
  if (/prefetch|prerender/.test(header("Sec-Purpose")) || /bot|crawl|spider|preview|headless/i.test(header("User-Agent"))) return null;
  const url = new URL(request.url);
  const { lang, path } = splitPath(url.pathname);
  return {
    event: "visit",
    lang: lang ?? langFrom(header("Accept-Language").split(/[,;]/)[0]),
    // Koden till ett rum sparas aldrig
    page: shareKind(path) === "room" ? "room" : path,
    sharer: sharedBy(shareOf(url)).sharer,
    ...whereFrom(request),
  };
}

/** Den delade länken man öppnade, eller null */
export function shareOf(url: URL): Share | null {
  const code = shareFrom(url.search);
  return code ? { code, kind: shareKind(splitPath(url.pathname).path) } : null;
}

/** Det statistiken får veta om en delad länk: vad den gällde, och om den som delade var inloggad. Aldrig koden. */
export const sharedBy = (share: Share | null): Pick<Event, "sharer" | "page"> =>
  share ? { sharer: share.code === "-" ? "anon" : "account", page: share.kind === "room" ? "room" : "/" } : {};

/** En match i Disco. Bara antal och inställningar, aldrig vilka som spelade. */
export function matchEvent(event: "match_start" | "match_end" | "match_cancel", room: Room): Event {
  const { settings } = room;
  const players = Object.values(room.players).filter((p) => p.inRound);
  const bots = players.filter((p) => p.bot).length;
  return {
    event,
    lang: settings.langMode === "same" ? settings.lang : "free",
    winBy: settings.winBy ?? "guesses",
    host: settings.hostPlays === false ? "watches" : "plays",
    headStart: settings.headStart ? "yes" : "no",
    botLevel: bots ? settings.botLevel ?? "medium" : "",
    humans: players.length - bots,
    bots,
    rounds: settings.rounds,
    minutes: settings.minutes,
    round: room.round,
  };
}
