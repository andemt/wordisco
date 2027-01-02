import { isName, nameChars } from "../public/site.js";
import { BOT_LEVELS, BOTS, isBotLevel, planGuesses, type BotLevel, type Skill } from "./bots.ts";
import { judge } from "./judge.ts";
import { isLang, languages, normalize, type Lang } from "./languages.ts";
import { shuffledIndex } from "./random.ts";

// Reglerna för ett rum: vem som får göra vad, rundor och poäng. Ren logik utan
// nätverk och klocka, så att den går att testa. Anslutningarna sköts i room.ts.

export const MAX_PLAYERS = 10;
/** När värden bara tittar, till exempel på en konferens */
export const MAX_AUDIENCE = 50;
/** Bottar som admin kan lägga till. De räknas in i spelarna, men en människa går alltid före. */
export const MAX_BOTS = BOTS.length;
export const ROUNDS = [1, 3, 5];
export const MINUTES = [2, 3, 5];
/** Antal gula och gröna bokstäver man kan få, och hur många det får bli tillsammans */
export const HELP_COUNTS = [0, 1, 2, 3];
export const HELP_MAX = 4;
/** Figurerna och färgerna ritas i public/avatars.js */
export const AVATARS = ["skeleton", "ghost", "unicorn", "dog", "penguin", "car", "cucumber", "dinosaur"];
/** Bara för den som är inloggad */
export const ACCOUNT_AVATARS = ["viking", "alien", "heart", "speed110", "bigfoot", "panda", "ninja", "glasses"];
/** Bara för bottar. Ingen människa får ha den, så att man alltid ser vem som är en bot. */
export const BOT_AVATAR = "robot";
/** Figuren om man får ha den, annars undefined. `photo` är bilden som admin har satt på kontot, om det finns någon. */
export const pickAvatar = (value: unknown, loggedIn: boolean, photo: string | null = null) =>
  [...AVATARS, ...(loggedIn ? ACCOUNT_AVATARS : []), ...(photo ? [photo] : [])].find((a) => a === value);
export const COLORS = ["pink", "orange", "amber", "lime", "green", "sky", "violet", "cream"];
const LENGTH = 5;
const MAX_GUESSES = 6;
const COUNTDOWN = 3_000;
/** Så länge väntar vi på någon som tappat anslutningen */
const GRACE = 30_000;
/** En värd som tittar får längre tid på sig, för ingen i publiken ska ta över scenen i onödan */
const HOST_GRACE = 3 * 60_000;
/** Ett rum som ingen använder raderas */
const EXPIRES = 24 * 60 * 60_000;

export interface Settings {
  /** same = alla spelar på `lang`, free = var och en väljer själv */
  langMode: "same" | "free";
  lang: Lang;
  rounds: number;
  minutes: number;
  /** Det som avgör: minst antal gissningar eller snabbast. Saknas i rum från före inställningen, och då är det gissningar. */
  winBy?: "guesses" | "speed";
  length: number;
  /** false = värden (admin) tittar på alla bräden men spelar inte själv */
  hostPlays: boolean;
  /** Försprång. Alla som får hjälp får lika mycket. Saknas i rum från före inställningen. */
  headStart?: boolean;
  /** Gula: bokstäver som finns i ordet */
  helpY?: number;
  /** Gröna: bokstäver på rätt plats */
  helpG?: number;
  /** Hur bra bottarna är, lika för alla. Saknas i rum från före inställningen, och då är det medel. */
  botLevel?: BotLevel;
}

/** Bokstäverna man får från start. `green` är en rad med mellanslag på de okända platserna. */
export interface Hint { yellow: string; green: string }

export interface Player {
  id: number;
  /** Kontot, om spelaren är inloggad. Visas aldrig för någon. */
  account?: number | null;
  /** Styrs av servern och har ingen anslutning */
  bot?: boolean;
  name: string;
  avatar: string;
  color: string;
  lang: Lang;
  /** När anslutningen bröts, null = ansluten */
  offlineAt: number | null;
  score: number;
  /** Är med i den pågående rundan. Den som kommer in sent får vänta till nästa. */
  inRound: boolean;
  /** Får hjälp när försprång är på */
  helped?: boolean;
  /** Hjälpen i den här rundan. Visas bara för spelaren själv. */
  hint?: Hint | null;
  // Per spelare, inte per rum, så att andra sorters hjälp går att lägga till
  maxGuesses: number;
  endsAt: number;
  guesses: string[];
  marks: string[];
  done: boolean;
  won: boolean;
  points: number;
}

/** En gissning som en bot ska göra. `at` är när den visas och `scoreAt` tiden som ger poäng. */
export interface Turn { at: number; scoreAt: number; token: string; word: string }

export interface Room {
  code: string;
  settings: Settings;
  phase: "lobby" | "playing" | "roundEnd" | "finished";
  /** Nyckeln är spelarens hemliga id, som aldrig visas för någon annan */
  players: Record<string, Player>;
  admin: number;
  nextId: number;
  round: number;
  startsAt: number;
  /** Frö och räknare för slumpade ord, så att inget ord upprepas i rummet */
  seed: number;
  wordCount: number;
  words: Partial<Record<Lang, { word: string; display: string }>>;
  usedAt: number;
  /** Bottarnas gissningar som är kvar i rundan, i tidsordning. Skickas aldrig till någon. */
  turns?: Turn[];
}

/** Ordlistorna, inskickade utifrån så att reglerna går att testa utan dem */
export interface Words {
  pick(lang: Lang, length: number, seed: number, count: number): { word: string; display: string };
  isValid(lang: Lang, word: string): boolean;
  /** Alla lösningsord, till bottarna */
  solutions(lang: Lang, length: number): string[];
}

export type Message =
  | { type: "settings"; settings: Partial<Settings> }
  | { type: "lang"; lang: Lang }
  | { type: "help"; player: number; on: boolean }
  | { type: "addBot" }
  | { type: "removeBot"; player: number }
  | { type: "start" }
  | { type: "lobby" }
  | { type: "guess"; word: string; round: number }
  | { type: "leave" };

const list = (room: Room) => Object.values(room.players).sort((a, b) => a.id - b.id);
/** Värden som bara tittar. Rum från före inställningen saknar värdet, och då spelar värden. */
const watches = (room: Room, player: Player) => room.settings.hostPlays === false && player.id === room.admin;
const goneAt = (room: Room, player: Player) =>
  player.offlineAt === null ? Infinity : player.offlineAt + (watches(room, player) ? HOST_GRACE : GRACE);
const gone = (room: Room, player: Player, now: number) => now >= goneAt(room, player);
export const langOf = (room: Room, player: Player) => (room.settings.langMode === "same" ? room.settings.lang : player.lang);

/** Försprånget hette `handicap` till december 2026. Rum som sparades då får det nya namnet när de läses in. */
export function upgradeRoom(room: Room): Room {
  const { handicap, ...settings } = room.settings as Settings & { handicap?: boolean };
  return handicap === undefined ? room : { ...room, settings: { headStart: handicap, ...settings } };
}

/** `saved` är inställningarna från förra gången, från webbläsaren. Det som inte är giltigt hoppas över. */
export function createRoom(code: string, lang: Lang, seed: number, now: number, saved?: unknown): Room {
  const settings: Settings = { langMode: "same", lang, rounds: 3, minutes: 3, winBy: "speed", length: LENGTH, hostPlays: true, headStart: false, helpY: 1, helpG: 0, botLevel: "medium" };
  return {
    code,
    settings: { ...settings, ...pickSettings(settings, saved as Partial<Settings> | undefined) },
    phase: "lobby",
    players: {},
    admin: 0,
    nextId: 1,
    round: 0,
    startsAt: 0,
    seed,
    wordCount: 0,
    words: {},
    usedAt: now,
  };
}

/** Ett namn som andra får se, eller "" om det inte går att använda */
export function cleanName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const name = nameChars(raw).replace(/ +/g, " ").trim().slice(0, 14).trim();
  return isName(name) ? name : "";
}

/** Går med, kommer tillbaka eller byter namn och utseende. Ger en felkod om det inte går. */
export function join(room: Room, token: string, name: unknown, lang: unknown, now: number, look: { avatar?: unknown; color?: unknown } = {}, account: number | null = null, photo: string | null = null): string | null {
  const avatar = pickAvatar(look.avatar, account !== null, photo);
  const color = COLORS.find((c) => c === look.color);
  const clean = cleanName(name);
  if (!clean) return "bad_name";
  room.usedAt = now;
  const known = room.players[token];
  if (known) {
    known.name = clean;
    known.avatar = avatar ?? known.avatar;
    known.color = color ?? known.color;
    known.offlineAt = null;
    known.account = account;
    return null;
  }
  if (isFull(room)) {
    // En bot lämnar plats, den som kom sist
    const bot = Object.entries(room.players).filter(([, p]) => p.bot).sort(([, a], [, b]) => b.id - a.id)[0];
    if (!bot) return "room_full";
    delete room.players[bot[0]];
  }
  const player = addPlayer(room, token, {
    account,
    name: clean,
    avatar: avatar ?? AVATARS[0],
    color: color ?? COLORS[0],
    lang: isLang(lang) ? lang : room.settings.lang,
  });
  room.admin ||= player.id;
  return null;
}

/** En värd som tittar tar ingen plats */
const isFull = (room: Room) =>
  list(room).filter((p) => !watches(room, p)).length >= (room.settings.hostPlays === false ? MAX_AUDIENCE : MAX_PLAYERS);

function addPlayer(room: Room, token: string, who: Pick<Player, "account" | "bot" | "name" | "avatar" | "color" | "lang">): Player {
  return (room.players[token] = {
    ...who,
    id: room.nextId++,
    offlineAt: null,
    score: 0,
    inRound: false,
    maxGuesses: MAX_GUESSES,
    endsAt: 0,
    guesses: [],
    marks: [],
    done: false,
    won: false,
    points: 0,
  });
}

/** Med valfritt språk spelar bottarna på samma språk som den första människan, så att de får samma ord */
function matchBotLang(room: Room) {
  const human = list(room).find((p) => !p.bot && !watches(room, p));
  if (human) for (const p of list(room)) if (p.bot) p.lang = human.lang;
}

/** Utför något en spelare bett om. Ger en felkod om det inte är tillåtet. */
export function act(room: Room, token: string, message: Message, now: number, words: Words): string | null {
  const player = room.players[token];
  if (!player) return "not_joined";
  const isAdmin = player.id === room.admin;
  room.usedAt = now;

  switch (message.type) {
    case "settings": {
      if (!isAdmin) return "not_admin";
      if (room.phase !== "lobby") return "bad_request";
      // Annars skulle man komma runt gränsen genom att titta medan alla går med
      if (message.settings?.hostPlays && Object.keys(room.players).length > MAX_PLAYERS) return "bad_request";
      room.settings = { ...room.settings, ...pickSettings(room.settings, message.settings) };
      return null;
    }
    case "lang":
      if (room.phase !== "lobby" || !isLang(message.lang)) return "bad_request";
      player.lang = message.lang;
      matchBotLang(room);
      return null;
    case "help": {
      if (!isAdmin) return "not_admin";
      const target = list(room).find((p) => p.id === message.player);
      if (room.phase !== "lobby" || !target || target.bot || typeof message.on !== "boolean") return "bad_request";
      target.helped = message.on;
      return null;
    }
    case "addBot": {
      if (!isAdmin) return "not_admin";
      const taken = list(room).filter((p) => p.bot).map((p) => p.name);
      const free = BOTS.find(({ name }) => !taken.includes(name));
      if (room.phase !== "lobby" || !free || isFull(room)) return "bad_request";
      // Nyckeln är för kort för att en webbläsare ska kunna gå med som boten, se room.ts
      addPlayer(room, `bot-${free.name}`, { ...free, bot: true, avatar: BOT_AVATAR, lang: room.settings.lang });
      matchBotLang(room);
      return null;
    }
    case "removeBot": {
      if (!isAdmin) return "not_admin";
      const bot = Object.entries(room.players).find(([, p]) => p.bot && p.id === message.player);
      if (room.phase !== "lobby" || !bot) return "bad_request";
      delete room.players[bot[0]];
      return null;
    }
    case "start":
      if (!isAdmin) return "not_admin";
      if (room.phase === "playing" || room.phase === "finished") return "bad_request";
      // En tittande värd behöver två som tävlar för att börja. Mitt i en match räcker det att någon är kvar.
      // Bottar räknas, men minst en av dem som spelar måste vara en människa.
      const ready = list(room).filter((p) => !watches(room, p) && !gone(room, p, now));
      if (ready.every((p) => p.bot) || ready.length < (room.phase === "lobby" && room.settings.hostPlays === false ? 2 : 1)) return "no_players";
      if (room.phase === "lobby") {
        for (const [key, p] of Object.entries(room.players)) {
          if (gone(room, p, now)) delete room.players[key];
          else p.score = 0;
        }
        room.round = 0;
      }
      startRound(room, now, words);
      return null;
    case "lobby":
      if (!isAdmin) return "not_admin";
      // Efter matchen, eller mitt i den om admin avbryter. Poängen nollas när nästa match startar.
      if (room.phase === "lobby") return "bad_request";
      room.phase = "lobby";
      room.turns = [];
      return null;
    case "guess":
      return guess(room, player, message, now, words);
    case "leave":
      delete room.players[token];
      return null;
    default:
      return "bad_request";
  }
}

function pickSettings(old: Settings, raw: Partial<Settings> | undefined): Partial<Settings> {
  const picked: Partial<Settings> = {};
  if (raw?.langMode === "same" || raw?.langMode === "free") picked.langMode = raw.langMode;
  if (isLang(raw?.lang)) picked.lang = raw.lang;
  if (ROUNDS.includes(raw?.rounds as number)) picked.rounds = raw!.rounds;
  if (typeof raw?.hostPlays === "boolean") picked.hostPlays = raw.hostPlays;
  if (MINUTES.includes(raw?.minutes as number)) picked.minutes = raw!.minutes;
  if (raw?.winBy === "guesses" || raw?.winBy === "speed") picked.winBy = raw.winBy;
  if (isBotLevel(raw?.botLevel)) picked.botLevel = raw.botLevel;
  if (typeof raw?.headStart === "boolean") picked.headStart = raw.headStart;
  const { helpY = old.helpY ?? 1, helpG = old.helpG ?? 0 } = raw ?? {};
  const help = helpY + helpG;
  if (HELP_COUNTS.includes(helpY) && HELP_COUNTS.includes(helpG) && help >= 1 && help <= HELP_MAX) Object.assign(picked, { helpY, helpG });
  return picked;
}

function startRound(room: Room, now: number, words: Words) {
  room.phase = "playing";
  room.round++;
  room.startsAt = now + COUNTDOWN;
  room.words = {};
  matchBotLang(room);
  for (const player of list(room)) {
    const endsAt = room.startsAt + room.settings.minutes * 60_000;
    if (watches(room, player)) {
      Object.assign(player, { inRound: false, guesses: [], marks: [], done: false, won: false, points: 0, endsAt, hint: null });
      continue;
    }
    const lang = langOf(room, player);
    room.words[lang] ??= words.pick(lang, room.settings.length, room.seed, room.wordCount);
    Object.assign(player, {
      inRound: true, guesses: [], marks: [], done: false, won: false, points: 0, endsAt,
      hint: room.settings.headStart && player.helped ? hintFor(room, room.words[lang]!.word) : null,
    });
  }
  room.wordCount++;
  const skill = BOT_LEVELS[room.settings.botLevel ?? "medium"];
  room.turns = Object.entries(room.players).filter(([, p]) => p.bot)
    .flatMap(([token, p]) => planFor(room, p, words, skill).map(({ at, word }) => ({ at, scoreAt: at, token, word })))
    .sort((a, b) => a.at - b.at);
}

/** Gissningarna för en bot, eller en låtsasspelare i demon. Rundan ska ha börjat. */
export function planFor(room: Room, player: Player, words: Words, skill: Skill) {
  const lang = langOf(room, player);
  const { startsAt, settings: { length } } = room;
  const { hint, endsAt, maxGuesses } = player;
  return planGuesses({ all: words.solutions(lang, length), answer: room.words[lang]!.word, hint, startsAt, endsAt, maxGuesses }, skill);
}

/** När alla människor är klara gör bottarna resten av sina gissningar på så här lång tid */
const HURRY = 5000;

/**
 * Gör bottarnas gissningar fram till nu. Ger nycklarna för dem som gissade, en gång per gissning.
 * Anropas före advance().
 */
export function playBots(room: Room, now: number): string[] {
  if (room.phase !== "playing" || !room.turns?.length) return [];
  // Ingen ska behöva vänta på bottar. Poängen räknas ändå på tiden de skulle ha gissat.
  const left = room.turns.at(-1)!.at - now;
  if (left > HURRY && now >= room.startsAt && list(room).every((p) => p.bot || !p.inRound || p.done || gone(room, p, now))) {
    for (const turn of room.turns) turn.at = Math.round(now + Math.max(0, turn.at - now) * HURRY / left);
  }
  const guessed: string[] = [];
  while (room.turns.length && room.turns[0].at <= now) {
    const { token, word, scoreAt } = room.turns.shift()!;
    const bot = room.players[token];
    if (!bot?.inRound || bot.done) continue;       // boten har lämnat plats, eller testpanelen har avgjort rundan
    addGuess(room, bot, word, scoreAt);
    guessed.push(token);
  }
  return guessed;
}

/** Slumpar hjälpen ur rummets frö, så att alla som får hjälp med samma ord får samma bokstäver */
function hintFor(room: Room, word: string): Hint {
  const { helpY = 1, helpG = 0 } = room.settings;
  const pick = <T>(choices: T[], count: number, seed: number) =>
    Array.from({ length: Math.min(count, choices.length) }, (_, i) => choices[shuffledIndex(seed, i, choices.length)]);
  const seed = room.seed + room.wordCount;
  const places = pick([...word].map((_, i) => i), helpG, seed);
  const green = [...word].map((letter, i) => (places.includes(i) ? letter : " ")).join("");
  // Varje gul bokstav är en ny bokstav, aldrig en som redan är grön. Ord som MAMMA kan därför ge färre.
  const others = [...new Set(word)].filter((letter) => !green.includes(letter));
  // I bokstavsordning, så att ordningen inte säger något
  const yellow = pick(others, helpY, seed + 1_000_000).sort().join("");
  return { yellow, green };
}

function guess(room: Room, player: Player, message: { word: string; round: number }, now: number, words: Words) {
  if (room.phase !== "playing" || !player.inRound || player.done) return "round_over";
  // En gissning som skickades precis när en ny runda började gäller inte den nya
  if (message.round !== room.round || now < room.startsAt) return "round_over";
  if (now >= player.endsAt) return "round_over";
  if (typeof message.word !== "string" || message.word.length > 20) return "bad_request";
  const lang = langOf(room, player);
  const word = normalize(message.word, lang);
  if (word.length !== room.settings.length) return "bad_length";
  if (!words.isValid(lang, word)) return "unknown_word";

  addGuess(room, player, word, now);
  return null;
}

/** Rättar en giltig gissning och räknar poängen */
function addGuess(room: Room, player: Player, word: string, now: number) {
  const answer = room.words[langOf(room, player)]!.word;
  player.guesses.push(word);
  player.marks.push(judge(word, answer).join(""));
  player.won = word === answer;
  player.done = player.won || player.guesses.length >= player.maxGuesses;
  player.points = player.won ? pointsFor(room, player, now) : consolation(player);
}

/**
 * Minst gissningar: 100 poäng per gissning man har kvar (inklusive den man löste på). Tiden ger högst 99,
 * så den skiljer bara dem som behövde lika många. Snabbast: bara tiden räknas, från 600 ner till 100.
 */
function pointsFor(room: Room, player: Player, now: number) {
  const left = Math.min(1, Math.max(0, (player.endsAt - now) / (player.endsAt - room.startsAt)));
  if (room.settings.winBy === "speed") return 100 + Math.round(500 * left);
  return 100 * (player.maxGuesses + 1 - player.guesses.length) + Math.round(99 * left);
}

/** Tröstpoäng för den som inte klarar ordet: 5 per grön och 1 per gul i den bästa gissningen */
function consolation(player: Player) {
  const count = (marks: string, mark: string) => marks.split(mark).length - 1;
  return Math.max(0, ...player.marks.map((marks) => 5 * count(marks, "g") + count(marks, "y")));
}

/**
 * Bara för testpanelen, se dev.ts: ser till att någon klarar ordet och att en ensam spelare leder.
 * `tokens` är låtsasspelarna. Riktiga spelares poäng ändras aldrig.
 */
export function letOneWin(room: Room, tokens: string[], now: number) {
  if (room.phase !== "playing" || now < room.startsAt) return;
  const active = list(room).filter((p) => p.inRound);
  const total = (p: Player) => p.score + p.points;
  const best = (players: Player[]) => players.reduce<Player | undefined>((a, b) => (a && total(a) >= total(b) ? a : b), undefined);
  const tied = () => active.filter((p) => total(p) === total(best(active)!)).length > 1;

  const solved = active.some((p) => p.won);
  if (solved && !tied()) return;
  const bots = tokens.map((token) => room.players[token]).filter((p) => p?.inRound);
  const winner = best(bots.filter((p) => p.won)) ?? best(bots);
  if (!winner) return;
  solve(room, winner, now);
  if (tied()) winner.points += total(best(active)!) - total(winner) + 1;
}

/** Bara för testpanelen: spelaren klarar ordet, om hen inte redan har gjort det */
function solve(room: Room, player: Player, now: number) {
  if (player.won) return;
  const answer = room.words[langOf(room, player)]!.word;
  // Den som redan har gissat slut får sin sista gissning utbytt
  const kept = Math.min(player.guesses.length, player.maxGuesses - 1);
  player.guesses = [...player.guesses.slice(0, kept), answer];
  player.marks = [...player.marks.slice(0, kept), judge(answer, answer).join("")];
  player.done = player.won = true;
  player.points = pointsFor(room, player, now);
}

/**
 * Bara för testpanelen, se dev.ts: avslutar rundan så att spelaren hamnar på plats `place` i resultatlistan.
 * De som ska ligga före får klara ordet, och poängen jämkas så att ingen hamnar lika med spelaren.
 */
export function finishAs(room: Room, token: string, place: number, now: number) {
  const me = room.players[token];
  if (room.phase !== "playing" || now < room.startsAt || !me?.inRound) return;
  const active = list(room).filter((p) => p.inRound);
  if (!Number.isInteger(place) || place < 1 || place > active.length) return;
  const total = (p: Player) => p.score + p.points;
  const others = active.filter((p) => p !== me).sort((a, b) => total(b) - total(a));

  solve(room, me, now);
  // Sämre än etta: så få poäng som möjligt, så att de andra inte behöver få orimligt många
  if (place > 1) me.points = 100;
  const below = others[place - 1];
  if (below) me.points = Math.max(me.points, total(below) + 1 - me.score);
  let last = me;
  for (const p of others.slice(0, place - 1).reverse()) {
    solve(room, p, now);
    p.points = Math.max(p.points, total(last) + 25 - p.score);
    last = p;
  }
  for (const p of active) p.done = true;
}

/** Det som händer av sig självt: tiden tar slut, alla är klara, admin har försvunnit */
export function advance(room: Room, now: number) {
  const players = list(room);
  if (room.phase === "playing") {
    const active = players.filter((p) => p.inRound);
    for (const p of active) if (now >= p.endsAt) p.done = true;
    // En bot som inte har fler gissningar att göra hann inte klart, och den väntar vi inte på
    const idle = (p: Player) => !!p.bot && !room.turns?.some((turn) => room.players[turn.token] === p);
    if (active.every((p) => p.done || gone(room, p, now) || idle(p))) {
      for (const p of active) {
        p.done = true;
        p.score += p.points;
      }
      room.turns = [];
      room.phase = room.round >= room.settings.rounds ? "finished" : "roundEnd";
    }
  }
  const admin = players.find((p) => p.id === room.admin);
  if (!admin || gone(room, admin, now)) {
    const next = players.find((p) => p.offlineAt === null && !p.bot);   // aldrig en bot
    if (next) {
      room.admin = next.id;
      // Den som tar över var med för att spela
      room.settings = { ...room.settings, hostPlays: true };
    }
    else if (!admin) room.admin = players.find((p) => !p.bot)?.id ?? 0;
  }
}

/** Testpanelens och demons inloggade låtsasspelare. Inget riktigt konto, så det räknas aldrig i statistiken. */
export const BOT_ACCOUNT = -1;

export interface MatchResult { account: number; won: boolean }

/**
 * Statistiken efter en match, för dem som har konto. Oavgjort är ingen vinst,
 * och en match utan motståndare räknas inte. Bottar räknas inte alls: en match mot bara bottar
 * ger ingen statistik, och i andra avgörs vinsten mellan människorna.
 */
export function matchResults(room: Room): MatchResult[] {
  const players = list(room).filter((p) => p.inRound && !p.bot);
  if (players.length < 2) return [];
  const best = Math.max(...players.map((p) => p.score));
  const winners = players.filter((p) => best > 0 && p.score === best);
  const results = new Map<number, MatchResult>();
  for (const p of players) {
    if (!p.account || p.account === BOT_ACCOUNT) continue;
    // Samma konto kan vara med från två enheter, men räknas en gång
    const won = (winners.length === 1 && winners[0] === p) || !!results.get(p.account)?.won;
    results.set(p.account, { account: p.account, won });
  }
  return [...results.values()];
}

/** Bara admin får stänga rummet för alla */
export const mayClose = (room: Room, token: string) => !!room.admin && room.players[token]?.id === room.admin;

export const isExpired = (room: Room, now: number) => now >= room.usedAt + EXPIRES;

/** Nästa tidpunkt då advance() eller radering behövs */
export function nextWake(room: Room, now: number): number {
  const times = [room.usedAt + EXPIRES];
  if (room.phase === "playing" && room.turns?.length) times.push(room.turns[0].at);
  for (const p of Object.values(room.players)) {
    if (room.phase === "playing" && p.inRound && !p.done) times.push(p.endsAt);
    if (p.offlineAt !== null && !gone(room, p, now)) times.push(goneAt(room, p));
  }
  return Math.min(...times);
}

/**
 * Får `me` se brädet för `p`? Är spelarna många skickas allas bräden bara till en värd som tittar, för att
 * spara trafik. Så är det även om värden bytte till att spela när rummet redan hade fler än vanligt.
 */
function sees(room: Room, me: Player, p: Player) {
  const many = room.settings.hostPlays === false || Object.keys(room.players).length > MAX_PLAYERS;
  const crowd = room.phase === "playing" && many && me.inRound;
  return !crowd || p === me || p.id === room.admin;
}

/** Den senaste gissningen, för dem som redan har fått hela läget. Bara färgerna, aldrig bokstäverna. */
export function lastGuess(room: Room, token: string, now: number) {
  const { id, marks, done, won } = room.players[token];
  return { type: "guess" as const, now, id, marks: marks[marks.length - 1], done, won };
}

/** Har spelaren nytta av att få veta vad `guesser` gissade? */
export const seesGuess = (room: Room, token: string, guesser: string) =>
  sees(room, room.players[token], room.players[guesser]);

/** När rundan tar slut, för den som inte spelar i den: en värd som tittar, eller den som kom in sent */
function roundEndsAt(room: Room) {
  const ends = list(room).filter((p) => p.inRound).map((p) => p.endsAt);
  return ends.length ? Math.max(...ends) : room.startsAt + room.settings.minutes * 60_000;
}

/** Det en viss spelare får se. Andras bokstäver och ordet självt är aldrig med under rundan. */
export function viewFor(room: Room, token: string, now: number) {
  const me = room.players[token];
  const over = room.phase === "roundEnd" || room.phase === "finished";
  const lang = langOf(room, me);
  return {
    type: "state" as const,
    now,
    code: room.code,
    phase: room.phase,
    settings: room.settings,
    admin: room.admin,
    round: room.round,
    startsAt: room.startsAt,
    me: {
      id: me.id,
      watches: watches(room, me),
      lang,
      guesses: me.guesses,
      endsAt: me.inRound ? me.endsAt : roundEndsAt(room),
      maxGuesses: me.maxGuesses,
      hint: me.hint ?? null,
      ...languages[lang],
    },
    players: list(room).filter((p) => sees(room, me, p)).map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      // Bara om man är inloggad, aldrig vilket konto
      member: !!p.account,
      ...(p.bot && { bot: true }),
      lang: langOf(room, p),
      online: p.offlineAt === null,
      inRound: p.inRound,
      marks: p.marks,
      maxGuesses: p.maxGuesses,
      done: p.done,
      won: p.won,
      points: over ? p.points : 0,
      score: p.score,
      // Alla får veta vem som har hjälp, men inte vilka bokstäver det är
      helped: !!p.helped,
    })),
    ...(over && {
      answers: Object.fromEntries(Object.entries(room.words).map(([key, value]) => [key, value.display])),
    }),
  };
}
