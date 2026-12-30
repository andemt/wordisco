// Dagens ord i webbläsaren, och hur det förhåller sig till det som är sparat på kontot.
// Inget här får kräva en webbläsare, så att det går att testa.

/** Varje konto har sitt eget spel i webbläsaren, så att två i familjen kan spela på samma skärm */
export const dailyKey = (username, lang, date) => `daily:${lang}:${date}${username ? `:${username}` : ""}`;

/**
 * Spelet som gäller när samma ord finns både i webbläsaren och på kontot. Kontot går före, för där
 * hamnar alla enheters gissningar. Har webbläsaren samma spel fast längre har kontot missat något, och
 * då är `upload` sant.
 */
export function pickGame(local, saved) {
  if (!local?.guesses.length) return { game: saved ?? null, upload: false };
  const ahead = local.guesses.length > (saved?.guesses.length ?? 0) && (saved?.guesses ?? []).every((word, i) => word === local.guesses[i]);
  return ahead ? { game: local, upload: true } : { game: saved, upload: false };
}

/** Ger kontot det man har spelat utan konto i samma webbläsare. Bara när man skapar kontot, som med statistiken. */
export function adoptGuest(store, username, lang, date) {
  const guest = store.get(dailyKey(null, lang, date));
  if (!guest) return;
  store.set(dailyKey(username, lang, date), guest);
  store.set(dailyKey(null, lang, date), null);
}

/** Spel från före den 31 december 2026 saknar uppgift om vems de är. Den som är inloggad får dem. Kan tas bort 2027. */
export function adoptOld(store, username, lang, date) {
  if (store.get(dailyKey(username, lang, date))) return;
  const old = store.get(dailyKey(null, lang, date));
  if (old && !old.guest) adoptGuest(store, username, lang, date);
}
