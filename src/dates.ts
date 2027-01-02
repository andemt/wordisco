const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Dagen då dagens ord nummer 1 spelades */
const FIRST_DAY = Date.UTC(2026, 11, 26);

/** Vilken dag ett av dagens ord gäller, och om den är slut överallt, även i UTC-12, så att ordet kan visas */
export function dayOf(number: number, now: number): { date: string; over: boolean } {
  const start = FIRST_DAY + (number - 1) * DAY;
  return { date: new Date(start).toISOString().slice(0, 10), over: now >= start + DAY + 12 * HOUR };
}

/**
 * Översätter spelarens lokala datum till dagens nummer.
 * Ger null om datumet inte är "i dag" någonstans på jorden, så att ingen kan
 * tjuvkika på morgondagens ord. Zonerna går från UTC-12 till UTC+14.
 */
export function dayNumber(date: unknown, now: number): number | null {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const start = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(start) || new Date(start).toISOString().slice(0, 10) !== date) return null;
  if (now < start - 14 * HOUR || now >= start + DAY + 12 * HOUR) return null;
  const number = Math.round((start - FIRST_DAY) / DAY) + 1;
  return number >= 1 ? number : null;
}
