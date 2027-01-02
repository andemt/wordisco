import assert from "node:assert/strict";
import { test } from "node:test";
import { ACCOUNT_AVATARS as drawnForAccounts, AVATARS as drawn, BOT_AVATAR as drawnBot, COLORS as painted } from "../public/avatars.js";
import { ACCOUNT_AVATARS, act, advance, AVATARS, BOT_ACCOUNT, BOT_AVATAR, COLORS, createRoom, join, lastGuess, finishAs, letOneWin, matchResults, MAX_BOTS, mayClose, nextWake, playBots, seesGuess, upgradeRoom, viewFor, type Message, type Room, type Words } from "../src/room-state.ts";

const words: Words = {
  pick: (lang, _length, _seed, count) =>
    lang === "sv" ? { word: count ? "KAFFE" : "MUSIK", display: count ? "kaffe" : "musik" } : { word: "MUSIC", display: "music" },
  isValid: (_lang, word) => word !== "QQQQQ",
  solutions: (lang) => (lang === "sv" ? ["MUSIK", "KAFFE", "MAMMA", "PAPPA", "HUNDE", "KATTE", "BILAR", "STOLE"] : ["MUSIC", "HOUSE", "WATER"]),
};
const [anna, bo] = ["anna", "bo"];

function setup(settings = {}) {
  const room = createRoom("K7PX", "sv", 1, 0);
  join(room, anna, " Anna ", "sv", 0);
  join(room, bo, "Bo", "en", 0);
  act(room, anna, { type: "settings", settings }, 0, words);
  return room;
}
/** Utför och låter sedan rummet gå vidare, som room.ts gör */
function play(room: Room, who: string, message: Message, now: number) {
  const error = act(room, who, message, now, words);
  advance(room, now);
  return error;
}
const guess = (word: string, round = 1): Message => ({ type: "guess", word, round });

test("bara admin får ändra inställningar och starta", () => {
  const room = setup();
  assert.equal(room.admin, 1);
  assert.equal(play(room, bo, { type: "settings", settings: { rounds: 5 } }, 0), "not_admin");
  assert.equal(play(room, bo, { type: "start" }, 0), "not_admin");
  assert.equal(play(room, anna, { type: "settings", settings: { rounds: 5, minutes: 999, lang: "xx" as any } }, 0), null);
  assert.deepEqual([room.settings.rounds, room.settings.minutes, room.settings.lang], [5, 3, "sv"]);
});

test("admin kan avbryta matchen", () => {
  const room = setup({ rounds: 3 });
  assert.equal(play(room, anna, { type: "lobby" }, 0), "bad_request", "ingen match att avbryta");
  play(room, anna, { type: "start" }, 0);
  play(room, anna, guess("MUSIK"), 4000);
  assert.equal(play(room, bo, { type: "lobby" }, 5000), "not_admin");
  assert.equal(play(room, anna, { type: "lobby" }, 5000), null);
  assert.equal(room.phase, "lobby");
  assert.equal(play(room, bo, guess("KAFFE"), 6000), "round_over");
  play(room, anna, { type: "start" }, 7000);
  assert.deepEqual([room.phase, room.round], ["playing", 1], "nästa match börjar om");
  assert.deepEqual(Object.values(room.players).map((p) => p.score + p.points), [0, 0]);
});

test("ett nytt rum börjar med de sparade inställningarna", () => {
  const { settings } = createRoom("K7PX", "sv", 1, 0, { rounds: 5, lang: "en", hostPlays: false, minutes: 999, length: 9 });
  assert.deepEqual([settings.rounds, settings.lang, settings.hostPlays], [5, "en", false]);
  assert.deepEqual([settings.minutes, settings.length], [3, 5], "ogiltiga värden hoppas över");
  for (const broken of [undefined, null, "x", 5, []]) assert.equal(createRoom("K7PX", "sv", 1, 0, broken).settings.lang, "sv");
});

test("den som inte klarar ordet får tröstpoäng för sin bästa gissning", () => {
  for (const winBy of ["guesses", "speed"]) {
    const room = setup({ rounds: 1, minutes: 2, winBy });
    play(room, anna, { type: "start" }, 0);
    // Ordet är MUSIK
    play(room, anna, guess("MAMMA"), 4000);   // en grön
    assert.equal(room.players[anna].points, 5);
    play(room, anna, guess("KUSIN"), 5000);   // tre gröna och en gul
    play(room, anna, guess("PAPPA"), 6000);   // bara grått tar inte bort poängen
    assert.equal(viewFor(room, anna, 6000).players.find((p) => p.name === "Anna")!.points, 0, "visas först när rundan är slut");
    advance(room, 1_000_000);
    assert.deepEqual(Object.values(room.players).map((p) => p.score), [16, 0], "ingen gissning ger 0");
  }
});

test("en hel match med poäng", () => {
  const room = setup({ rounds: 1, minutes: 2, winBy: "guesses" });
  play(room, anna, { type: "start" }, 0);
  assert.equal(play(room, anna, guess("MUSIK"), 1000), "round_over", "nedräkningen pågår");
  assert.equal(play(room, anna, guess("QQQQQ"), 4000), "unknown_word");
  assert.equal(play(room, anna, guess("KAFFE"), 4000), null);
  assert.equal(play(room, anna, guess("MUSIK"), 63_000), null);
  assert.equal(room.phase, "playing", "Bo är inte klar");
  assert.equal(play(room, anna, guess("KAFFE"), 64_000), "round_over");
  for (let i = 0; i < 6; i++) play(room, bo, guess("KAFFE"), 65_000);
  assert.equal(room.phase, "finished");
  // Andra gissningen: 500, halva tiden kvar: 50
  assert.deepEqual(Object.values(room.players).map((p) => p.score), [550, 1], "Bo får tröstpoäng för en gul");
  assert.equal(play(room, anna, { type: "lobby" }, 66_000), null);
  assert.equal(room.phase, "lobby");
});

test("minst gissningar eller snabbast avgör", () => {
  const scores = (winBy?: unknown) => {
    const room = setup({ rounds: 1, minutes: 2, winBy });
    play(room, anna, { type: "start" }, 0);
    play(room, bo, guess("KAFFE"), 4000);
    play(room, bo, guess("MUSIK"), 4000);
    play(room, anna, guess("MUSIK"), 122_500);
    return Object.values(room.players).map((p) => p.score);
  };
  assert.deepEqual(scores("guesses"), [600, 598], "en gissning färre slår alltid tiden");
  assert.deepEqual(scores("speed"), [102, 596]);
  assert.deepEqual(scores(), [102, 596], "snabbast är förvalt");
  assert.deepEqual(scores("annat"), [102, 596], "ogiltiga värden hoppas över");
});

test("ingen ser andras bokstäver eller ordet under rundan", () => {
  const room = setup({ rounds: 1 });
  play(room, anna, { type: "start" }, 0);
  play(room, anna, guess("KAFFE"), 4000);
  play(room, anna, guess("MUSIK"), 5000);
  const seen = JSON.stringify(viewFor(room, bo, 5000)).toUpperCase();
  for (const secret of ["KAFFE", "MUSIK", '"ANNA":']) assert.ok(!seen.includes(secret), secret);
  assert.deepEqual(viewFor(room, bo, 5000).players[0].marks.length, 2);
  for (let i = 0; i < 6; i++) play(room, bo, guess("KAFFE"), 6000);
  assert.deepEqual(viewFor(room, bo, 6000).answers, { sv: "musik" });
});

test("valfritt språk ger varsitt ord", () => {
  const room = setup({ langMode: "free", rounds: 1 });
  play(room, anna, { type: "start" }, 0);
  assert.equal(play(room, bo, guess("MUSIC"), 4000), null);
  assert.equal(room.players[bo].won, true);
  assert.equal(room.players[anna].won, false);
  play(room, anna, guess("MUSIK"), 4000);
  assert.deepEqual(viewFor(room, anna, 4000).answers, { sv: "musik", en: "music" });
});

test("tiden tar slut", () => {
  const room = setup({ minutes: 2 });
  play(room, anna, { type: "start" }, 0);
  assert.equal(nextWake(room, 0), 123_000);
  advance(room, 122_999);
  assert.equal(room.phase, "playing");
  advance(room, 123_000);
  assert.equal(room.phase, "roundEnd");
  play(room, anna, { type: "start" }, 130_000);
  assert.equal(room.round, 2);
  assert.equal(play(room, bo, guess("KAFFE", 1), 134_000), "round_over", "gissning från förra rundan");
  assert.equal(play(room, bo, guess("KAFFE", 2), 134_000), null);
  assert.ok(room.players[bo].won);
});

test("tappad anslutning: kom tillbaka, eller bli överhoppad", () => {
  const room = setup();
  play(room, anna, { type: "start" }, 0);
  play(room, anna, guess("KAFFE"), 4000);
  room.players[anna].offlineAt = 5000;
  advance(room, 6000);
  play(room, bo, guess("MUSIK"), 7000);
  assert.equal(room.phase, "playing", "vi väntar på Anna");
  assert.equal(room.admin, 1);
  assert.equal(join(room, anna, "Anna", "sv", 8000), null);
  assert.deepEqual(viewFor(room, anna, 8000).me.guesses, ["KAFFE"]);
  room.players[anna].offlineAt = 9000;
  assert.equal(nextWake(room, 9000), 39_000);
  advance(room, 39_000);
  assert.equal(room.phase, "roundEnd");
  assert.equal(room.admin, 2, "Bo tar över");
});

test("den som kommer in sent får vänta, och admin kan lämna", () => {
  const room = setup();
  play(room, anna, { type: "start" }, 0);
  join(room, "cia", "Cia", "sv", 4000);
  assert.equal(play(room, "cia", guess("MUSIK"), 5000), "round_over");
  // Under tiden tittar hen på de andra, men ser bara färgerna
  play(room, bo, guess("KAFFE"), 5000);
  const late = viewFor(room, "cia", 5000);
  assert.deepEqual([late.me.watches, late.players[1].marks.length, late.players[2].inRound], [false, 1, false]);
  assert.ok(!/KAFFE|MUSIK/i.test(JSON.stringify(late)));
  assert.equal(seesGuess(room, "cia", bo), true, "får varje ny gissning");
  play(room, anna, { type: "leave" }, 6000);
  assert.equal(room.admin, 2);
  play(room, bo, guess("MUSIK"), 7000);
  assert.equal(room.phase, "roundEnd");
  play(room, bo, { type: "start" }, 8000);
  assert.ok(room.players.cia.inRound);
});

test("bara admin får stänga rummet", () => {
  const room = setup();
  assert.equal(mayClose(room, anna), true);
  assert.equal(mayClose(room, bo), false);
  assert.equal(mayClose(room, "okänd"), false);
  play(room, anna, { type: "leave" }, 0);
  assert.equal(mayClose(room, bo), true, "Bo har tagit över");
});

test("en värd som tittar", () => {
  const room = setup({ hostPlays: false, rounds: 1, minutes: 2 });
  assert.equal(play(room, bo, { type: "settings", settings: { hostPlays: true } }, 0), "not_admin");
  // 50 får spela, utöver värden. Bo är redan med.
  for (let i = 0; i < 49; i++) assert.equal(join(room, `g${i}`, `Gg${i}`, "sv", 0), null);
  assert.equal(join(room, "en för mycket", "Xx", "sv", 0), "room_full");
  assert.equal(play(room, anna, { type: "settings", settings: { hostPlays: true } }, 0), "bad_request", "värden får inte plats");
  play(room, anna, { type: "start" }, 0);
  assert.equal(play(room, anna, guess("MUSIK"), 4000), "round_over", "värden spelar inte");
  play(room, bo, guess("KAFFE"), 4000);

  const host = viewFor(room, anna, 4000);
  assert.deepEqual([host.me.watches, host.players.length, host.players[1].marks.length], [true, 51, 1]);
  assert.ok(!JSON.stringify(host).includes("KAFFE") && !JSON.stringify(host).toUpperCase().includes("MUSIK"));
  assert.ok(host.me.endsAt > 4000, "värden ser klockan");
  assert.equal(viewFor(room, bo, 4000).players.length, 2, "spelare får bara sig själv och värden");

  const { marks } = room.players[bo];
  assert.deepEqual(lastGuess(room, bo, 4000), { type: "guess", now: 4000, id: 2, marks: marks[0], done: false, won: false }, "bara färgerna");
  assert.equal(seesGuess(room, anna, bo), true, "värden får gissningen");
  assert.equal(seesGuess(room, "g0", bo), false, "de andra spelarna får den inte");

  room.players[anna].offlineAt = 5000;
  advance(room, 40_000);
  assert.equal(room.admin, 1, "värden får längre tid på sig");
  room.players[anna].offlineAt = null;
  advance(room, 123_000);
  assert.equal(room.phase, "finished");
  assert.equal(viewFor(room, bo, 123_000).players.length, 51);
});

test("tar någon över efter en tittande värd spelar den vidare", () => {
  const room = setup({ hostPlays: false });
  join(room, "cia", "Cia", "sv", 0);
  play(room, anna, { type: "start" }, 0);
  play(room, anna, { type: "leave" }, 4000);
  assert.deepEqual([room.admin, room.settings.hostPlays], [2, true]);
  assert.equal(play(room, bo, guess("MUSIK"), 5000), null);
});

test("en tittande värd behöver minst två spelare", () => {
  const room = createRoom("K7PX", "sv", 1, 0);
  join(room, anna, "Anna", "sv", 0);
  act(room, anna, { type: "settings", settings: { hostPlays: false } }, 0, words);
  assert.equal(play(room, anna, { type: "start" }, 0), "no_players");
  join(room, bo, "Bo", "sv", 0);
  assert.equal(play(room, anna, { type: "start" }, 0), "no_players", "en räcker inte");
  join(room, "cia", "Cia", "sv", 0);
  assert.equal(play(room, anna, { type: "start" }, 0), null);
  // Lämnar en mitt i matchen kan den andra spela klart
  play(room, "cia", { type: "leave" }, 4000);
  play(room, bo, guess("MUSIK"), 5000);
  assert.equal(room.phase, "roundEnd");
  assert.equal(play(room, anna, { type: "start" }, 6000), null);
});

test("figur och färg", () => {
  assert.deepEqual(drawn, AVATARS, "samma figurer på servern och i webbläsaren");
  assert.deepEqual(drawnForAccounts, ACCOUNT_AVATARS);
  assert.deepEqual(painted, COLORS);
  const room = setup();
  join(room, bo, "Bo", "sv", 0, { avatar: "cucumber", color: "violet" });
  assert.deepEqual([room.players[bo].avatar, room.players[bo].color], ["cucumber", "violet"]);
  join(room, bo, "Bo", "sv", 0, { avatar: "<script>", color: 7 });
  const seen = viewFor(room, anna, 0).players[1];
  assert.deepEqual([seen.avatar, seen.color], ["cucumber", "violet"], "ogiltiga val ändrar inget");
  join(room, bo, "Bo", "sv", 0, { avatar: "viking" });
  assert.equal(room.players[bo].avatar, "cucumber", "vikingen är bara för inloggade");
  join(room, bo, "Bo", "sv", 0, { avatar: "viking" }, 1);
  assert.equal(room.players[bo].avatar, "viking");
  const photo = "photo-0123456789abcdef";
  join(room, bo, "Bo", "sv", 0, { avatar: photo }, 1, null);
  assert.equal(room.players[bo].avatar, "viking", "bilden hör inte till kontot");
  join(room, bo, "Bo", "sv", 0, { avatar: photo }, 1, photo);
  assert.equal(room.players[bo].avatar, photo);
});

test("värden kan bara byta till att spela om högst 10 är med", () => {
  const room = setup({ hostPlays: false });
  for (let i = 0; i < 9; i++) join(room, `g${i}`, `Gg${i}`, "sv", 0);
  const hostPlays: Message = { type: "settings", settings: { hostPlays: true } };
  assert.equal(play(room, anna, hostPlays, 0), "bad_request", "11 med värden");
  assert.equal(room.settings.hostPlays, false);
  play(room, "g8", { type: "leave" }, 0);
  assert.equal(play(room, anna, hostPlays, 0), null, "10 med värden");
});

test("någon tar över efter en tittande värd i ett stort rum", () => {
  const room = setup({ hostPlays: false });
  for (let i = 0; i < 20; i++) join(room, `g${i}`, `Gg${i}`, "sv", 0);
  play(room, anna, { type: "leave" }, 0);
  assert.deepEqual([room.admin, room.settings.hostPlays], [2, true]);
  assert.equal(join(room, "ny", "Xx", "sv", 0), "room_full");
  play(room, bo, { type: "start" }, 0);
  assert.ok(viewFor(room, "g0", 4000).players.length <= 2, "alla ser bara sitt eget bräde, och värdens");
});

test("namn och antal spelare", () => {
  const room = setup();
  assert.equal(join(room, "x", "   ", "sv", 0), "bad_name");
  assert.equal(join(room, "x", "🕺 🕺", "sv", 0), "bad_name");
  assert.equal(join(room, "x", "B 12", "sv", 0), "bad_name", "minst två bokstäver");
  assert.equal(join(room, bo, "<B> 🕺 o!", "sv", 0), null);
  assert.equal(room.players[bo].name, "B o!");
  assert.equal(room.players[anna].name, "Anna");
  for (let i = 0; i < 8; i++) assert.equal(join(room, `p${i}`, "Pp", "sv", 0), null);
  assert.equal(join(room, "x", "Xx", "sv", 0), "room_full");
  assert.equal(join(room, bo, "Bosse", "sv", 0), null);
});

test("statistik för dem som har konto", () => {
  const room = setup({ rounds: 1 });
  join(room, anna, "Anna", "sv", 0, {}, 4711);
  play(room, anna, { type: "start" }, 0);
  play(room, anna, guess("MUSIK"), 4000);
  for (let i = 0; i < 6; i++) play(room, bo, guess("KAFFE"), 5000);
  assert.equal(room.phase, "finished");
  assert.deepEqual(matchResults(room), [{ account: 4711, won: true }], "Bo har inget konto");
  assert.ok(!JSON.stringify(viewFor(room, bo, 5000)).includes("4711"), "kontot visas inte för andra");
  assert.deepEqual(viewFor(room, bo, 5000).players.map((p: any) => p.member), [true, false], "bara att man är inloggad");

  join(room, bo, "Bo", "sv", 0, {}, 12);
  room.players[bo].score = room.players[anna].score;
  assert.deepEqual(matchResults(room).map((r) => r.won), [false, false], "oavgjort");
  play(room, bo, { type: "leave" }, 6000);
  assert.deepEqual(matchResults(room), [], "ingen motståndare");
});

test("försprång: bara admin väljer, och bara den som får hjälp ser den", () => {
  const room = setup({ headStart: true, helpY: 2, helpG: 2, rounds: 3 });
  const cia = "cia";
  join(room, cia, "Cia", "sv", 0);
  assert.equal(play(room, bo, { type: "help", player: 2, on: true }, 0), "not_admin");
  assert.equal(play(room, anna, { type: "help", player: 99, on: true }, 0), "bad_request");
  for (const player of [2, 3]) assert.equal(play(room, anna, { type: "help", player, on: true }, 0), null);
  play(room, anna, { type: "settings", settings: { helpY: 3 } }, 0);
  play(room, anna, { type: "settings", settings: { helpG: "1" as any } }, 0);
  play(room, anna, { type: "settings", settings: { helpY: 0, helpG: 0 } }, 0);
  play(room, anna, { type: "settings", settings: { helpY: 0, helpG: 4 } }, 0);
  assert.deepEqual([room.settings.helpY, room.settings.helpG], [2, 2], "högst 3 av varje och 4 tillsammans");
  assert.deepEqual(viewFor(room, anna, 0).players.map((p) => p.helped), [false, true, true]);
  assert.deepEqual(viewFor(room, bo, 0).players.map((p) => p.helped), [false, true, true], "alla ser vilka som får hjälp");

  play(room, anna, { type: "start" }, 0);
  assert.equal(play(room, anna, { type: "help", player: 2, on: false }, 0), "bad_request", "ändras bara i lobbyn");
  assert.equal(viewFor(room, anna, 0).me.hint, null);
  const { yellow, green } = viewFor(room, bo, 0).me.hint!;
  assert.equal(green.length, 5);
  assert.equal(green.replaceAll(" ", "").length, 2);
  [...green].forEach((letter, i) => assert.ok(letter === " " || letter === "MUSIK"[i]));
  assert.equal(yellow.length, 2);
  for (const letter of yellow) assert.ok("MUSIK".includes(letter) && !green.includes(letter), "gula är andra bokstäver än gröna");
  assert.deepEqual(viewFor(room, cia, 0).me.hint, { yellow, green }, "alla får samma hjälp");
});

test("försprång: rum från före namnbytet behåller sin inställning", () => {
  const room = setup();
  const { headStart: _, ...settings } = room.settings;
  const old = { ...room, settings: { ...settings, handicap: true } } as Room;
  assert.deepEqual(upgradeRoom(old).settings, { ...settings, headStart: true });
  assert.equal(upgradeRoom(room), room);
});

test("försprång: gula bokstäver visas en gång var, och av betyder ingen hjälp", () => {
  const mamma: Words = { pick: () => ({ word: "MAMMA", display: "mamma" }), isValid: () => true, solutions: () => ["MAMMA"] };
  const room = setup({ headStart: true, helpY: 3, helpG: 0 });
  act(room, anna, { type: "help", player: 2, on: true }, 0, mamma);
  const off = structuredClone(room);
  act(room, anna, { type: "start" }, 0, mamma);
  assert.deepEqual(viewFor(room, bo, 0).me.hint, { yellow: "AM", green: "     " });
  act(off, anna, { type: "settings", settings: { headStart: false } }, 0, mamma);
  act(off, anna, { type: "start" }, 0, mamma);
  assert.equal(viewFor(off, bo, 0).me.hint, null);
});

test("testpanelen: en låtsasspelare vinner, aldrig oavgjort", () => {
  const start = () => {
    const room = setup({ rounds: 1, minutes: 2 });
    join(room, "cleo", "Cleo", "sv", 0);
    play(room, anna, { type: "start" }, 0);
    return room;
  };
  const tokens = [bo, "cleo"];
  const scores = (room: Room) => {
    advance(room, 200_000);
    assert.equal(room.phase, "finished");
    return Object.values(room.players).map((p) => p.score);
  };

  let room = start();
  letOneWin(room, tokens, 100_000);
  assert.equal(room.players[bo].won, true, "ingen hade klarat det");
  assert.equal(scores(room).filter((score) => score > 0).length, 1);

  room = start();
  for (const token of tokens) for (let i = 0; i < 6; i++) play(room, token, guess("KAFFE"), 5000);
  letOneWin(room, tokens, 100_000);
  assert.deepEqual([room.players[bo].won, room.players[bo].marks.length], [true, 6], "även när alla har gissat slut");

  room = start();
  for (const token of tokens) play(room, token, guess("MUSIK"), 5000);
  letOneWin(room, tokens, 100_000);
  const [, first, second] = scores(room);
  assert.equal(first, second + 1, "lika många poäng skiljs åt");

  room = start();
  play(room, anna, guess("MUSIK"), 5000);
  letOneWin(room, tokens, 100_000);
  assert.deepEqual(scores(room).slice(1), [0, 0], "en riktig spelare som leder får vinna");
});

test("testpanelen: en inloggad låtsasspelare får kontofigurer men ingen statistik", () => {
  const room = setup({ rounds: 1 });
  join(room, anna, "Anna", "sv", 0, {}, 4711);
  join(room, bo, "Bo", "sv", 0, { avatar: ACCOUNT_AVATARS[0] }, BOT_ACCOUNT);
  assert.equal(room.players[bo].avatar, ACCOUNT_AVATARS[0]);
  assert.deepEqual(viewFor(room, anna, 0).players.map((p: any) => p.member), [true, true]);
  play(room, anna, { type: "start" }, 0);
  play(room, bo, guess("MUSIK"), 4000);
  for (let i = 0; i < 6; i++) play(room, anna, guess("KAFFE"), 5000);
  assert.deepEqual(matchResults(room), [{ account: 4711, won: false }]);
});

test("testpanelen: jag väljer min plats och rundan tar slut", () => {
  for (const place of [1, 2, 3, 4]) {
    const room = setup({ rounds: 3, minutes: 2 });
    for (const name of ["cleo", "dan"]) join(room, name, name, "sv", 0);
    play(room, anna, { type: "start" }, 0);
    // De andra leder redan, både från förra rundan och i den här
    Object.assign(room.players[bo], { score: 900 });
    Object.assign(room.players.cleo, { score: 400 });
    play(room, bo, guess("MUSIK"), 4000);
    finishAs(room, anna, 5, 5000);
    advance(room, 5000);
    assert.equal(room.phase, "playing", "så många spelare finns inte");
    finishAs(room, anna, place, 5000);
    advance(room, 5000);
    assert.equal(room.phase, "roundEnd");
    const score = room.players[anna].score;
    const others = Object.entries(room.players).filter(([token]) => token !== anna).map(([, p]) => p.score);
    assert.equal(others.filter((other) => other > score).length, place - 1, `plats ${place}`);
    assert.ok(!others.includes(score), "inte oavgjort");
  }
});

test("den som kommer in mitt i en runda ser samma klocka som de andra", () => {
  const room = setup({ minutes: 2 });
  play(room, anna, { type: "start" }, 0);
  join(room, "sen", "Sen", "sv", 30_000);
  assert.equal(viewFor(room, "sen", 30_000).me.endsAt, viewFor(room, anna, 30_000).me.endsAt);
  assert.equal(viewFor(room, "sen", 30_000).me.endsAt, 123_000);
});

// ---------- Bottar ----------

/** Anna är admin och ensam, med så många bottar */
function withBots(count: number, settings = {}) {
  const room = createRoom("K7PX", "sv", 1, 0, settings);
  join(room, anna, "Anna", "sv", 0, {}, 4711);
  for (let i = 0; i < count; i++) assert.equal(act(room, anna, { type: "addBot" }, 0, words), null);
  return room;
}
const botsIn = (room: Room) => Object.values(room.players).filter((p) => p.bot);
/** Låter väckarklockan ringa tills rundan är slut, som i room.ts. Ger tiden då den tog slut. */
function runBots(room: Room, from: number) {
  let now = from;
  for (let i = 0; i < 100 && room.phase === "playing"; i++) {
    playBots(room, now);
    advance(room, now);
    if (room.phase === "playing") now = Math.max(now, nextWake(room, now));
  }
  assert.notEqual(room.phase, "playing");
  return now;
}

test("bottar: bara admin lägger till och tar bort dem, högst 3", () => {
  const room = withBots(MAX_BOTS);
  assert.equal(MAX_BOTS, 3);
  assert.equal(play(room, anna, { type: "addBot" }, 0), "bad_request", "inte fler än 3");
  join(room, bo, "Bo", "sv", 0, { avatar: BOT_AVATAR });
  assert.notEqual(room.players[bo].avatar, BOT_AVATAR, "en människa får inte se ut som en bot");
  assert.equal(drawnBot, BOT_AVATAR);
  assert.equal(play(room, bo, { type: "addBot" }, 0), "not_admin");
  const [bot] = botsIn(room);
  assert.equal(play(room, bo, { type: "removeBot", player: bot.id }, 0), "not_admin");
  assert.equal(play(room, anna, { type: "removeBot", player: room.players[bo].id }, 0), "bad_request", "bara bottar");
  assert.equal(play(room, anna, { type: "removeBot", player: bot.id }, 0), null);
  assert.equal(play(room, anna, { type: "addBot" }, 0), null);
  assert.equal(new Set(botsIn(room).map((p) => p.name)).size, 3, "olika namn");
  assert.deepEqual(viewFor(room, bo, 0).players.filter((p: any) => !p.bot).map((p) => p.name), ["Anna", "Bo"], "alla ser vilka som är bottar");
  play(room, anna, { type: "start" }, 0);
  assert.equal(play(room, anna, { type: "removeBot", player: botsIn(room)[0].id }, 0), "bad_request", "bara i lobbyn");
});

test("bottar: en kompis får en bots plats när rummet är fullt", () => {
  const room = withBots(3);
  for (let i = 0; i < 6; i++) join(room, `p${i}`, "Pp", "sv", 0);
  assert.equal(Object.keys(room.players).length, 10);
  for (let left = 2; left >= 0; left--) {
    assert.equal(join(room, `q${left}`, "Qq", "sv", 0), null);
    assert.deepEqual([Object.keys(room.players).length, botsIn(room).length], [10, left]);
  }
  assert.equal(join(room, "x", "Xx", "sv", 0), "room_full");
  assert.equal(play(room, anna, { type: "addBot" }, 0), "bad_request", "ingen plats");
});

test("bottar: en värd som tittar behöver minst en människa som spelar", () => {
  const room = withBots(3, { hostPlays: false });
  assert.equal(play(room, anna, { type: "start" }, 0), "no_players");
  join(room, bo, "Bo", "sv", 0);
  assert.equal(play(room, anna, { type: "start" }, 0), null, "en människa och bottar räcker");
  play(room, bo, { type: "leave" }, 1000);
  runBots(room, 4000);
  assert.equal(room.phase, "roundEnd");
  assert.equal(play(room, anna, { type: "start" }, 200_000), "no_players", "gäller också nästa runda");
});

test("bottar: de spelar en hel match, och deras ord och planer syns aldrig", () => {
  for (const botLevel of ["easy", "medium", "hard"] as const) {
    const room = withBots(3, { rounds: 3, botLevel });
    assert.equal(room.settings.botLevel, botLevel);
    let now = 0;
    for (let round = 1; round <= 3; round++) {
      assert.equal(play(room, anna, { type: "start" }, now), null);
      const seen = JSON.stringify(viewFor(room, anna, now));
      for (const secret of ["turns", "MUSIK", "KAFFE", "bot-"]) assert.ok(!seen.includes(secret), secret);
      now = runBots(room, now) + 1000;
      assert.ok(botsIn(room).every((p) => p.guesses.length > 0));
    }
    assert.equal(room.phase, "finished");
    assert.ok(botsIn(room).some((p) => p.score > 0));
  }
});

test("bottar: när människorna är klara går det fort, men poängen räknas på den tänkta tiden", () => {
  const room = withBots(1, { rounds: 1, winBy: "speed" });
  play(room, anna, { type: "start" }, 0);
  const [token] = Object.entries(room.players).find(([, p]) => p.bot)!;
  room.turns = [{ at: 60_000, scoreAt: 60_000, token, word: "KAFFE" }, { at: 93_000, scoreAt: 93_000, token, word: "MUSIK" }];
  play(room, anna, guess("MUSIK"), 4000);
  assert.ok(runBots(room, 4000) <= 9000);
  // Halva tiden av 3 minuter är kvar vid 93 s
  assert.equal(room.players[token].points, 350);
});

test("bottar: de väntar inte in tiden när de inte hinner mer", () => {
  const room = withBots(1, { rounds: 1 });
  play(room, anna, { type: "start" }, 0);
  room.turns = [];
  play(room, anna, guess("MUSIK"), 4000);
  assert.equal(room.phase, "finished");
});

test("bottar: en bot blir aldrig admin", () => {
  const room = withBots(2);
  join(room, bo, "Bo", "sv", 0);
  play(room, anna, { type: "leave" }, 0);
  assert.equal(room.admin, room.players[bo].id);
  play(room, bo, { type: "leave" }, 0);
  assert.equal(room.admin, 0);
  join(room, "cia", "Cia", "sv", 0);
  assert.equal(room.admin, room.players.cia.id);
});

test("bottar: statistiken räknar bara människorna", () => {
  const room = withBots(3, { rounds: 1 });
  play(room, anna, { type: "start" }, 0);
  runBots(room, 0);
  assert.deepEqual(matchResults(room), [], "ensam mot bottar räknas inte");
  play(room, anna, { type: "lobby" }, 200_000);
  join(room, bo, "Bo", "sv", 200_000, {}, 12);
  play(room, anna, { type: "start" }, 200_000);
  Object.assign(room.players[anna], { score: 500 });
  Object.assign(room.players[bo], { score: 300 });
  for (const bot of botsIn(room)) bot.score = 900;
  assert.deepEqual(matchResults(room), [{ account: 4711, won: true }, { account: 12, won: false }], "bäst av människorna vinner");
});

test("bottar: med valfritt språk får de samma ord som den första människan", () => {
  const room = withBots(2, { langMode: "free" });
  play(room, anna, { type: "lang", lang: "en" }, 0);
  assert.deepEqual(botsIn(room).map((p) => p.lang), ["en", "en"]);
  play(room, anna, { type: "start" }, 0);
  assert.deepEqual(Object.keys(room.words), ["en"]);
});
