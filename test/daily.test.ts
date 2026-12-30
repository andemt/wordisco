import assert from "node:assert/strict";
import { test } from "node:test";
import { adoptGuest, adoptOld, dailyKey, pickGame } from "../public/daily.js";

const game = (...guesses: string[]) => ({ guesses });
const openStore = () => {
  const data = new Map<string, any>();
  return { get: (key: string) => data.get(key) ?? null, set: (key: string, value: any) => void data.set(key, value) };
};

test("spelet i webbläsaren eller på kontot", () => {
  assert.deepEqual(pickGame(null, undefined), { game: null, upload: false });
  assert.deepEqual(pickGame(null, game("A")), { game: game("A"), upload: false });
  assert.deepEqual(pickGame(game(), game("A")), { game: game("A"), upload: false });
  assert.deepEqual(pickGame(game("A"), game("A", "B")), { game: game("A", "B"), upload: false }, "spelat vidare på en annan enhet");
  assert.deepEqual(pickGame(game("X", "Y"), game("A")), { game: game("A"), upload: false }, "olika spel: kontot gäller");
  assert.deepEqual(pickGame(game("A", "B"), game("A")), { game: game("A", "B"), upload: true });
  assert.deepEqual(pickGame(game("A"), undefined), { game: game("A"), upload: true });
});

test("två konton och en gäst i samma webbläsare", () => {
  const store = openStore();
  const [guest, anna, bo] = [null, "anna7", "bo77"].map((name) => dailyKey(name, "sv", "2026-12-30"));
  store.set(guest, { ...game("A"), guest: true });
  adoptOld(store, "bo77", "sv", "2026-12-30");
  assert.equal(store.get(bo), null, "gästens spel blir inte Bos när han loggar in");
  adoptGuest(store, "anna7", "sv", "2026-12-30");
  assert.deepEqual(store.get(anna).guesses, ["A"], "men Annas när hon skapar konto");
  assert.equal(store.get(guest), null);
  store.set(guest, game("GAMMAL"));
  adoptOld(store, "bo77", "sv", "2026-12-30");
  assert.deepEqual(store.get(bo).guesses, ["GAMMAL"], "spel från före ändringen");
});
