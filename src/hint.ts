import type { Mark } from "./judge.ts";
import { shuffledIndex } from "./random.ts";

/** Så många gula bokstäver man kan be om på ett ord i Slumpa */
export const MAX_HINTS = 3;

/**
 * En bokstav i ordet som spelaren inte känner till, eller null om alla är kända.
 * Fröet avgör vilken, så att ordningen inte avslöjar platsen och samma fråga alltid ger samma svar.
 */
export function pickHint(answer: string, guesses: string[], marks: string[], given: string, seed: number, round: number): string | null {
  const known = new Set(given);
  guesses.forEach((word, r) => [...word].forEach((letter, i) => {
    if ((marks[r][i] as Mark) !== "x") known.add(letter);
  }));
  const unknown = [...new Set(answer)].filter((letter) => !known.has(letter));
  return unknown.length ? unknown[shuffledIndex(seed, round, unknown.length)] : null;
}
