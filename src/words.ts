import type { Lang } from "./languages.ts";
import { shuffledIndex } from "./random.ts";
import en5solutions from "./words/en-5-losningar.txt";
import en5guesses from "./words/en-5-gissningar.txt";
import es5solutions from "./words/es-5-losningar.txt";
import es5guesses from "./words/es-5-gissningar.txt";
import fr5solutions from "./words/fr-5-losningar.txt";
import fr5guesses from "./words/fr-5-gissningar.txt";
import no5solutions from "./words/no-5-losningar.txt";
import no5guesses from "./words/no-5-gissningar.txt";
import sv5solutions from "./words/sv-5-losningar.txt";
import sv5guesses from "./words/sv-5-gissningar.txt";

export interface Solution {
  word: string;
  /** Rättstavat, det som visas när spelet är slut */
  display: string;
}
interface WordList {
  solutions: Solution[];
  valid: Set<string>;
}

const files: Record<string, { solutions: string; guesses: string }> = {
  "sv-5": { solutions: sv5solutions, guesses: sv5guesses },
  "en-5": { solutions: en5solutions, guesses: en5guesses },
  "no-5": { solutions: no5solutions, guesses: no5guesses },
  "fr-5": { solutions: fr5solutions, guesses: fr5guesses },
  "es-5": { solutions: es5solutions, guesses: es5guesses },
};

// En lista läses in första gången den behövs och ligger sedan kvar i minnet
const cache = new Map<string, WordList>();

function getList(lang: Lang, length: number): WordList {
  const key = `${lang}-${length}`;
  let list = cache.get(key);
  if (!list) {
    const file = files[key];
    if (!file) throw new Error(`Ordlista saknas: ${key}`);
    const solutions = toSolutions(file.solutions);
    list = { solutions, valid: new Set([...solutions.map((s) => s.word), ...lines(file.guesses)]) };
    cache.set(key, list);
  }
  return list;
}

const lines = (text: string) => text.split(/\r?\n/).filter(Boolean);

const toSolutions = (text: string): Solution[] => lines(text).map((line) => {
  const [word, display = word.toLowerCase()] = line.split(";");
  // Flera ord kan bli samma: "PECHE;pêche,péché"
  return { word, display: display.replaceAll(",", ", ") };
});

export const isValidWord = (lang: Lang, word: string) => getList(lang, word.length).valid.has(word);

/** Alla lösningsord. Bara för bottarna i rummen, testpanelen och demon, se bots.ts, dev.ts och demo-state.ts. */
export const solutionWords = (lang: Lang, length: number) => getList(lang, length).solutions.map((s) => s.word);

/** Lösningsorden som de visas, i spelordning. Läser inte in alla giltiga gissningar, så att det går fort. Bara för adminsidan. */
export const solutionDisplays = (lang: Lang, length: number) => toSolutions(files[`${lang}-${length}`].solutions).map((s) => s.display);

/** Raderna i filen är spelordningen för dagens ord */
export function dailySolution(lang: Lang, length: number, number: number): Solution {
  const { solutions } = getList(lang, length);
  return solutions[(number - 1) % solutions.length];
}

export function randomSolution(lang: Lang, length: number, seed: number, round: number): Solution {
  const { solutions } = getList(lang, length);
  return solutions[shuffledIndex(seed, round, solutions.length)];
}
