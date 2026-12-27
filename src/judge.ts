/** g = rätt plats, y = finns i ordet, x = finns inte */
export type Mark = "g" | "y" | "x";

/** Rättar en gissning. Fungerar för alla ordlängder. */
export function judge(guess: string, answer: string): Mark[] {
  const marks: Mark[] = Array(answer.length).fill("x");
  const left = new Map<string, number>();

  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) marks[i] = "g";
    else left.set(answer[i], (left.get(answer[i]) ?? 0) + 1);
  }
  for (let i = 0; i < answer.length; i++) {
    const n = left.get(guess[i]) ?? 0;
    if (marks[i] === "x" && n > 0) {
      marks[i] = "y";
      left.set(guess[i], n - 1);
    }
  }
  return marks;
}
