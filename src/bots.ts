import { judge } from "./judge.ts";
import type { Hint } from "./room-state.ts";

// Hur bottar gissar, både i vanliga rum och i demon. Allt bestäms när rundan börjar.

/** Millisekunder, från och till */
type Range = [number, number];

export interface Skill {
  /** Hur ofta gissningen är vilket ord som helst, i stället för ett som passar ledtrådarna */
  sloppy: number;
  /** Tid till första gissningen */
  first: Range;
  /** Tid mellan gissningarna */
  pause: Range;
}

export const BOT_LEVELS = {
  easy: { sloppy: 0.65, first: [12_000, 25_000], pause: [14_000, 28_000] },
  medium: { sloppy: 0.35, first: [9_000, 20_000], pause: [11_000, 24_000] },
  hard: { sloppy: 0, first: [5_000, 14_000], pause: [7_000, 18_000] },
} satisfies Record<string, Skill>;
export type BotLevel = keyof typeof BOT_LEVELS;
export const isBotLevel = (value: unknown): value is BotLevel => typeof value === "string" && Object.hasOwn(BOT_LEVELS, value);

/** Namnen fungerar på alla språk, så de översätts inte. Det finns lika många som det får vara bottar i ett rum. */
export const BOTS = [
  { name: "Bip", color: "sky" },
  { name: "Bop", color: "lime" },
  { name: "Boogie", color: "pink" },
];

export const between = (from: number, to: number) => Math.round(from + Math.random() * (to - from));
export const any = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** Sållar bort de flesta ord snabbt, så att starten håller sig under gratisplanens 10 ms */
function sameGreens(word: string, other: string, marks: string) {
  for (let i = 0; i < marks.length; i++) if ((marks[i] === "g") !== (word[i] === other[i])) return false;
  return true;
}

interface Round { all: string[]; answer: string; hint?: Hint | null; startsAt: number; endsAt: number; maxGuesses: number }

/** En bots gissningar i en runda. Svaret används bara för att rätta dem, aldrig för att välja ord. */
export function planGuesses({ all, answer, hint, startsAt, endsAt, maxGuesses }: Round, skill: Skill): { at: number; word: string }[] {
  const plan: { at: number; word: string }[] = [];
  const { yellow = "", green = "" } = hint ?? {};
  let left = all.filter((word) => [...yellow].every((letter) => word.includes(letter))
    && [...green].every((letter, i) => letter === " " || word[i] === letter));
  let at = startsAt + between(...skill.first);
  while (plan.length < maxGuesses && at < endsAt) {
    const sloppy = Math.random() < skill.sloppy;
    const word = any(sloppy ? all.filter((other) => !plan.some((turn) => turn.word === other)) : left);
    plan.push({ at, word });
    if (word === answer) break;
    const marks = judge(word, answer).join("");
    left = left.filter((other) => sameGreens(word, other, marks) && judge(word, other).join("") === marks);
    at += between(...skill.pause);
  }
  return plan;
}
