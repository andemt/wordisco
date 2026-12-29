import { DEMO_NAMES } from "../public/site.js";
import { any, between, planGuesses, type Skill } from "./bots.ts";
import type { Lang } from "./languages.ts";
import * as rules from "./room-state.ts";

// Demon på /demo: ett låtsasrum där slumpade spelare kommer in och gissar. Den följer samma regler som ett
// riktigt rum, men hela läget ligger i webbläsaren och följer med i varje anrop. Allt som ska hända är bestämt
// i förväg, så webbläsaren får veta det direkt och behöver bara fråga igen när spelaren själv gör något.

/** Du. De andra heter bot0, bot1 och så vidare. */
export const ME = "me";
/** Höj när Demo eller antalet gäster ändras. Då börjar de som har en äldre demo sparad i fliken om i lobbyn. */
const VERSION = 1;
const GUESTS = 20;
/** Så många kommer in när värden spelar, så att ni blir 10. När värden tittar kommer alla. */
const PLAYING_GUESTS = rules.MAX_PLAYERS - 1;
/** Skydd mot ett trasigt läge. En runda har högst 20 × 6 gissningar. */
const MAX_EVENTS = 200;
const FIRST_GUEST = 2000;
/** Så mycket snabbare kommer de in när värden tittar, så att det hinner bli många */
const WATCH_SPEED = 4;
/** Så mycket är kvar av rundan när man har spolat */
const SKIP_TO = 5000;

interface Guest { token: string; name: string; avatar: string; color: string; lang: Lang; member: boolean; wait: number }
interface Turn { at: number; token: string; word: string }
/** Låtsasspelarna gissar likadant oavsett inställningen för bottar, som inte finns i demon */
const SKILL: Skill = { sloppy: 0.25, first: [4000, 14_000], pause: [6000, 18_000] };

export interface Demo {
  version: number;
  room: rules.Room;
  /** De som inte har kommit in än */
  guests: Guest[];
  nextGuest: number;
  /** Låtsasspelarnas gissningar i rundan, i tidsordning */
  turns: Turn[];
}

export type DemoMessage = rules.Message | { type: "skip" } | { type: "join"; name: unknown; lang?: unknown; avatar?: unknown; color?: unknown };
export interface Request { state?: Demo | null; lang: Lang; settings?: unknown; message: DemoMessage }
/** Som från ett riktigt rum. `now` är när det händer, och kan ligga framåt i tiden. */
type Update = ReturnType<typeof rules.viewFor> | ReturnType<typeof rules.lastGuess>;

const ALLOWED = ["settings", "lang", "help", "start", "lobby", "guess"];

function newGuests(myName: unknown, langs: Lang[]): Guest[] {
  const names = DEMO_NAMES.filter((name) => name !== myName);
  return Array.from({ length: GUESTS }, (_, i) => {
    const member = Math.random() < 0.25;
    return {
      token: `bot${i}`,
      name: names.splice(Math.floor(Math.random() * names.length), 1)[0],
      avatar: any(member ? rules.ACCOUNT_AVATARS : rules.AVATARS),
      color: any(rules.COLORS),
      lang: any(langs),
      member,
      wait: between(1500, 6000),
    };
  });
}

/** Alla gissningar för rundan */
function planTurns(room: rules.Room, words: rules.Words): Turn[] {
  const turns: Turn[] = [];
  for (const [token, player] of Object.entries(room.players)) {
    if (token === ME || !player.inRound) continue;
    turns.push(...rules.planFor(room, player, words, SKILL).map((turn) => ({ ...turn, token })));
  }
  return turns.sort((a, b) => a.at - b.at);
}

const watching = (room: rules.Room) => room.settings.hostPlays === false;
/** Tiden till nästa som kommer in */
const nextWait = ({ room, guests }: Demo) => (guests[0]?.wait ?? 0) / (watching(room) ? WATCH_SPEED : 1);

/** När värden byter till att spela får högst 10 vara med. De som kom sist går, och kommer tillbaka om värden vill titta igen. */
function dropExtra({ room, guests }: Demo) {
  const extra = Object.entries(room.players).sort(([, a], [, b]) => a.id - b.id).slice(rules.MAX_PLAYERS);
  for (const [token] of extra) delete room.players[token];
  guests.unshift(...extra.map(([token, { name, avatar, color, lang, account }]) =>
    ({ token, name, avatar, color, lang, member: !!account, wait: between(1500, 6000) })));
}

function nextEvent({ room, guests, nextGuest, turns }: Demo): number {
  const players = Object.values(room.players);
  if (room.phase === "lobby") {
    const max = watching(room) ? GUESTS : PLAYING_GUESTS;
    return guests.length && players.length - 1 < max ? nextGuest : Infinity;
  }
  if (room.phase !== "playing") return Infinity;
  const ends = players.filter((p) => p.inRound && !p.done).map((p) => p.endsAt);
  return Math.min(turns[0]?.at ?? Infinity, ...ends);
}

/** Låter allt hända fram till `until`. `tell` får det som ett riktigt rum skulle ha skickat till dig. */
function run(demo: Demo, until: number, words: rules.Words, tell?: (update: Update) => void) {
  const { room, guests, turns } = demo;
  for (let i = 0; i < MAX_EVENTS; i++) {
    const now = nextEvent(demo);
    if (now === Infinity || !(now <= until)) return;
    let guesser: string | undefined;
    if (room.phase === "lobby") {
      const { token, name, lang, member, ...look } = guests.shift()!;
      rules.join(room, token, name, lang, now, look, member ? rules.BOT_ACCOUNT : null);
      demo.nextGuest = now + nextWait(demo);
    } else if (turns[0]?.at === now) {
      const { token, word } = turns.shift()!;
      if (!rules.act(room, token, { type: "guess", word, round: room.round }, now, words)) guesser = token;
    }
    rules.advance(room, now);
    if (!tell) continue;
    // Samma som i commit() i room.ts: tog rundan slut behövs hela läget, annars bara den nya raden
    if (!guesser || room.phase !== "playing") tell(rules.viewFor(room, ME, now));
    else if (rules.seesGuess(room, ME, guesser)) tell(rules.lastGuess(room, guesser, now));
  }
}

/** Ser till att minst hälften av låtsasspelarna klarar ordet. Bara gissningar som inte har synts än ändras. */
function letSomeWin({ room, turns }: Demo, now: number) {
  const bots = Object.entries(room.players).filter(([token, p]) => token !== ME && p.inRound);
  const answerOf = (player: rules.Player) => room.words[rules.langOf(room, player)]!.word;
  const losing = bots.filter(([token, p]) => !p.won && !turns.some((turn) => turn.token === token && turn.word === answerOf(p)));
  let missing = Math.ceil(bots.length / 2) - (bots.length - losing.length);
  for (const [token, player] of losing) {
    if (missing <= 0) break;
    if (player.done) continue;           // har redan gissat slut
    const last = turns.findLast((turn) => turn.token === token);
    if (last) last.word = answerOf(player);
    else turns.push({ at: Math.max(now, turns.at(-1)?.at ?? now) + 1000, token, word: answerOf(player) });
    missing--;
  }
}

/** Spolar tills 5 sekunder är kvar, för den som är klar och väntar, eller bara tittar. De andra hinner gissa det de skulle ha gissat. */
function skip(demo: Demo, now: number): string | null {
  const { room, turns } = demo;
  if (room.phase !== "playing" || now < room.startsAt || !(watching(room) || room.players[ME]?.done)) return "bad_request";
  letSomeWin(demo, now);
  const last = turns.at(-1)?.at ?? now;
  const speed = Math.min(1, (SKIP_TO - 500) / Math.max(1, last - now));
  for (const turn of turns) turn.at = Math.round(now + (turn.at - now) * speed);
  for (const player of Object.values(room.players)) player.endsAt = Math.min(player.endsAt, now + SKIP_TO);
  return null;
}

/** Utför det spelaren bad om. Ger det nya läget, och allt som händer tills spelaren gör något igen. */
export function playDemo({ state, lang, settings, message }: Request, now: number, words: rules.Words, langs: Lang[]): { state: Demo; now: number; updates: Update[] } | { error: string } {
  const joining = message.type === "join";
  if (!state && !joining) return { error: "not_joined" };
  if (state && state.version !== VERSION) return { error: "old_state" };
  const demo: Demo = state ?? {
    version: VERSION,
    room: rules.createRoom("DEMO", lang, Math.floor(Math.random() * 2 ** 32), now, settings),
    guests: newGuests(joining && message.name, langs),
    nextGuest: now + FIRST_GUEST,
    turns: [],
  };
  const { room } = demo;
  run(demo, now, words);

  // Före regeln i act(), som annars säger nej när de är fler än 10
  if (message.type === "settings" && message.settings?.hostPlays && room.phase === "lobby") dropExtra(demo);
  const error = joining ? rules.join(room, ME, message.name, message.lang, now, message)
    : message.type === "skip" ? skip(demo, now)
    : ALLOWED.includes(message.type) ? rules.act(room, ME, message as rules.Message, now, words) : "bad_request";
  if (error) return { error };
  if (message.type === "start") demo.turns = planTurns(room, words);
  if (message.type === "lobby") demo.turns = [];
  // Gästerna väntar medan man spelar, så att alla inte kommer på en gång efteråt
  const next = now + nextWait(demo);
  demo.nextGuest = demo.nextGuest < now ? next : Math.min(demo.nextGuest, next);
  rules.advance(room, now);

  const updates: Update[] = [rules.viewFor(room, ME, now)];
  run(structuredClone(demo), Infinity, words, (update) => updates.push(structuredClone(update)));
  return { state: demo, now, updates };
}
