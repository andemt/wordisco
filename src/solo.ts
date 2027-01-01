import { accounts, sessionOf } from "./accounts.ts";
import { dayNumber } from "./dates.ts";
import { MAX_HINTS, pickHint } from "./hint.ts";
import { judge } from "./judge.ts";
import { isLang, languages, normalize, type Lang } from "./languages.ts";
import { record, whereFrom } from "./stats.ts";
import { dailySolution, isValidWord, randomSolution, type Solution } from "./words.ts";

const LENGTH = 5;
export const MAX_GUESSES = 6;

type Fields = Record<string, unknown>;

const error = (code: string, status = 400) => Response.json({ error: code }, { status });
const isCount = (value: unknown, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

/** GET /api/solo?lang=sv – det sidan behöver för att rita upp spelet */
export function getSetup(url: URL): Response {
  const lang = url.searchParams.get("lang");
  if (!isLang(lang)) return error("bad_lang");
  return Response.json({ length: LENGTH, maxGuesses: MAX_GUESSES, maxHints: MAX_HINTS, ...languages[lang] });
}

/** Dagens ord: { date }. Slumpat ord: { seed, round }. */
export function findSolution(lang: Lang, body: Fields): { solution: Solution; number?: number } | string {
  if (body.mode === "daily") {
    const number = dayNumber(body.date, Date.now());
    return number === null ? "bad_date" : { solution: dailySolution(lang, LENGTH, number), number };
  }
  if (body.mode === "random") {
    const { seed, round } = body;
    if (!isCount(seed, 0xffffffff) || !isCount(round, 1e6)) return "bad_request";
    return { solution: randomSolution(lang, LENGTH, seed, round) };
  }
  return "bad_request";
}

async function readBody(request: Request): Promise<Fields | null> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" ? body as Fields | null : null;
  } catch {
    return null;
  }
}

/** Rättar alla gissningar, eller ger ett fel om någon av dem inte är giltig */
function judgeAll(guesses: unknown[], lang: Lang, answer: string): { words: string[]; marks: string[]; won: boolean } | Response {
  const words: string[] = [];
  const marks: string[] = [];
  let won = false;
  for (const raw of guesses) {
    if (typeof raw !== "string" || raw.length > 20 || won) return error("bad_request");
    const word = normalize(raw, lang);
    if (word.length !== LENGTH) return error("bad_length");
    if (!isValidWord(lang, word)) return error("unknown_word", 422);
    words.push(word);
    marks.push(judge(word, answer).join(""));
    won = word === answer;
  }
  return { words, marks, won };
}

const isOver = ({ words, won }: { words: string[]; won: boolean }) => won || words.length === MAX_GUESSES;

/**
 * GET /api/solo/daily?date=2026-12-30 – dagens ord på alla språk, som det är sparat på kontot
 *
 * { games: { sv: { guesses, marks, won, over, number, answer } } }, eller { games: null } om man inte är inloggad.
 */
export async function getDaily(request: Request, env: Env, url: URL): Promise<Response> {
  const number = dayNumber(url.searchParams.get("date"), Date.now());
  if (number === null) return error("bad_date");
  const token = sessionOf(request);
  const saved = token && (await accounts(env).getDaily(token, number));
  if (!saved) return Response.json({ games: null });
  const games: Fields = {};
  for (const { lang, guesses } of saved) {
    if (!isLang(lang)) continue;
    const solution = dailySolution(lang, LENGTH, number);
    const judged = judgeAll(guesses, lang, solution.word);
    if (judged instanceof Response) continue;   // ordlistan har ändrats under dagen
    const over = isOver(judged);
    games[lang] = { guesses, marks: judged.marks, won: judged.won, over, number, ...(over && { answer: solution.display }) };
  }
  return Response.json({ games });
}

/**
 * POST /api/solo/hint  { lang, mode: "random", seed, round, guesses, given }
 *
 * Ger en bokstav som finns i ordet men som spelaren inte har hittat. `given` är de som
 * man redan har fått. Bara i Slumpa, för dagens ord är lika för alla.
 */
export async function hint(request: Request): Promise<Response> {
  const body = await readBody(request);
  if (!body || body.mode !== "random") return error("bad_request");
  const { lang, guesses, given } = body;
  if (!isLang(lang)) return error("bad_lang");
  const found = findSolution(lang, body);
  if (typeof found === "string") return error(found);
  if (!Array.isArray(guesses) || guesses.length >= MAX_GUESSES || typeof given !== "string") return error("bad_request");
  if (given.length >= MAX_HINTS) return error("no_hints_left");

  const { word } = found.solution;
  const judged = judgeAll(guesses, lang, word);
  if (judged instanceof Response) return judged;
  if (judged.won) return error("bad_request");
  const letter = pickHint(word, judged.words, judged.marks, given, body.seed as number, body.round as number);
  return letter ? Response.json({ letter }) : error("all_known");
}

/**
 * POST /api/solo/guess  { lang, mode, guesses, ... }
 *
 * Webbläsaren skickar alla gissningar hittills och servern rättar dem. Då går det att spela
 * utan konto. Lösningen följer med först när spelet är slut.
 * För den som är inloggad sparas dagens ord efter varje gissning, och när spelet är slut räknas
 * statistiken, som följer med som `stats`. Har man spelat vidare på en annan enhet blir svaret "other_device".
 * `upload` betyder att gissningarna redan är rättade en gång och bara ska sparas på kontot. De räknas inte igen i src/stats.ts.
 */
export async function guess(request: Request, env: Env): Promise<Response> {
  const body = await readBody(request);
  if (!body) return error("bad_request");
  const { lang, guesses } = body;
  if (!isLang(lang)) return error("bad_lang");
  const found = findSolution(lang, body);
  if (typeof found === "string") return error(found);
  if (!Array.isArray(guesses) || guesses.length < 1 || guesses.length > MAX_GUESSES) {
    return error("bad_request");
  }

  const { solution, number } = found;
  const judged = judgeAll(guesses, lang, solution.word);
  if (judged instanceof Response) return judged;
  const { marks, won } = judged;

  const over = isOver(judged);
  const token = sessionOf(request);
  if (token && number !== undefined) {
    // Går det inte att spara får man spela ändå. Webbläsaren skickar alla gissningar igen nästa gång.
    const saved = await accounts(env).saveDaily(token, lang, number, judged.words).catch((e: unknown) => (console.error(e), null));
    if (saved === false) return error("other_device", 409);
  }
  if (body.upload !== true) {
    const game = { lang, mode: number === undefined ? "random" : "daily", number, ...whereFrom(request) } as const;
    if (marks.length === 1) record(env, { event: "solo_start", ...game });
    if (over) record(env, { event: "solo_end", ...game, result: won ? "won" : "lost", guesses: marks.length });
  }
  let stats = null;
  if (token && over) {
    const [mode, game] = number === undefined ? ["random", `${body.seed}:${body.round}`] as const : ["daily", String(number)] as const;
    // Statistiken får aldrig stoppa spelet
    stats = await accounts(env).recordSolo(token, mode, lang, won, game).catch((e: unknown) => (console.error(e), null));
  }
  return Response.json({ marks, won, over, number, ...(over && { answer: solution.display }), ...(stats && { stats }) });
}
