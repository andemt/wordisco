// Startsidan och spel för en: dagens ord och slumpat ord. Spel i rum finns i room.js. All rättning sker på servern; här finns aldrig lösningen förrän spelet är slut.

import "/arrow.js";
import "/sign.js";
import { adoptOld, dailyKey, pickGame } from "/daily.js";
import { digitalClock } from "/clock.js";
import { charBoxes, fieldKeyboard } from "/fields.js";
import { description, langName, loadTexts, setLabel, setTextLang, t } from "/i18n.js";
import { closeProfile, drawButton, leaveProfile, myUsername, onAccount, onRoomAccount, openDrawer as openProfile, refresh, saveSolo, soloStats, unsavedProfile } from "/profile.js";
import * as room from "/room.js";
import { go, goHome, onRoute, replace, route, syncAddress } from "/route.js";
import { codeFrom, langFrom, LANGS, splitPath, withLang } from "/site.js";
import { $, aimDrawer, answerTiles, api, colorKeys, drawBoard, drawKeyboard, drawRow, dropdown, el, flag, offline, openDrawer, party, revealRow, setActiveRow, shakeRow, store, toast, today, typeLetter } from "/ui.js";

// Discokulan bakom brädet är bara dekoration, så den hämtas först när resten av sidan är laddad och ritad
const loadBall = () => (window.requestIdleCallback ?? ((run) => setTimeout(run, 50)))(() => import("/board-ball.js").catch(() => {}), { timeout: 200 });   // Safari saknar requestIdleCallback
if (document.readyState === "complete") loadBall(); else addEventListener("load", loadBall, { once: true });

// Spelspråket. Texterna följer med när man byter, se chooseLang. Det man själv har valt går före
// språket i adressen, som går före webbläsarens.
let lang = store.get("lang");
if (!LANGS.includes(lang)) lang = splitPath(location.pathname).lang ?? langFrom(navigator.language);
const loadedLang = lang;       // språket när sidan laddades, se show()

let keepResult = true;         // laddar man om sidan ser man resultatet i Slumpa igen, annars börjar ett nytt ord
let mode = null;               // null = startsidan, annars "daily", "random", "create", "demo" eller "room"
let date, info, game;          // info kommer från servern, game sparas i webbläsaren
let current = "";
let busy = true;
let restoring = false;         // på väg tillbaka till vyn man var i, se show()
let onReturn = null;           // körs när man är tillbaka där, se leaveAccount()
let creating = false;          // ett rum håller på att skapas
let loadId = 0;                // gör att svar för ett spel man lämnat ignoreras

const newGame = () => ({ guesses: [], marks: [], over: false, won: false });

// Var spelet sparas, och vad servern behöver för att hitta rätt ord
const gameKey = () => (mode === "daily" ? dailyKey(myUsername(), lang, date) : `random:${lang}`);
const wordId = () => (mode === "daily" ? { mode, date } : { mode, seed: game.seed, round: game.round });

/**
 * Hämtar dagens ord från kontot, som kan vara spelat på en annan enhet, och skickar det som bara finns här.
 * Utan konto görs inget anrop. Utan nät gäller det vi har.
 */
async function syncDaily() {
  const [username, day] = [myUsername(), today()];
  if (!username) return;
  for (const it of LANGS) adoptOld(store, username, it, day);
  try {
    const { games } = await api(`/api/solo/daily?date=${day}`);
    if (!games) return;        // inloggningen har gått ut
    await Promise.all(LANGS.map(async (it) => {
      const key = dailyKey(username, it, day);
      const { game: picked, upload } = pickGame(store.get(key), games[it]);
      if (!upload) return picked && store.set(key, picked);
      const { stats } = await api("/api/solo/guess", { lang: it, mode: "daily", date: day, guesses: picked.guesses, upload: true });
      if (stats && myUsername() === username) saveSolo("daily", it, picked, stats);
    }));
  } catch { /* nästa gång */ }
}
/** Ritar om startsidan när svaret har kommit */
async function syncStart() {
  await syncDaily();
  if (!mode) drawStart();
}

// Slumpläget har ett frö per spelare och räknar upp en runda i taget, så att ord inte upprepas
const newRandom = (previous) => ({
  ...newGame(),
  seed: previous?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0],
  round: previous ? previous.round + 1 : 0,
});

// Lådorna på startsidan har egna adresser, så att de finns kvar när man laddar om
const DRAWERS = {
  "/language": { id: "drawer", open: openLanguages },
  "/about": { id: "about-drawer", open: openAbout },
  "/share": { id: "share-drawer", open: () => shareGame("share-drawer") },
  "/join": { id: "join-drawer", open: openJoin },
  "/profile": { id: "profile-drawer", open: openProfile },
  "/profile/change": { id: "profile-drawer", open: openProfile },
  "/account": { id: "profile-drawer", open: openProfile },
  "/account/signup": { id: "profile-drawer", open: openProfile },
  "/account/login": { id: "profile-drawer", open: openProfile },
  "/account/change-pin": { id: "profile-drawer", open: openProfile },
  "/account/delete": { id: "profile-drawer", open: openProfile },
};

/** Visar vyn som adressen står på, se route.js */
function show(event) {
  syncAddress();
  const { path, code } = route();
  if (restoring) {
    const then = onReturn;
    restoring = false;
    onReturn = null;
    return void then?.();
  }
  // Logga in och Skapa konto ovanpå namnsidan i Disco, se goAccount i route.js
  const account = history.state?.account;
  const sameRoom = code ? code === room.activeCode() : path === "/create" && room.drafting();
  if (account && !sameRoom) return history.go(-1 - history.state.accountStep);   // efter en omladdning börjar man om från rummet
  if (account) return myUsername() || room.inMatch() ? leaveAccount() : void openProfile(`/account/${account}`);
  if (sameRoom && $("profile-drawer").open) return $("profile-drawer").close();   // bakåt därifrån. Namnsidan ligger kvar under.
  // Webbläsarens knappar har redan bytt vy. Gå tillbaka och fråga först om det finns osparade ändringar.
  const leave = unsavedProfile() ? leaveProfile : room.unsavedName() ? room.leaveName : null;
  if (event?.type === "popstate" && leave) {
    restoring = true;
    // Bara Logga in och Skapa konto kan ligga framåt i historiken
    const ahead = path === "/account/login" || path === "/account/signup";
    history.go(ahead ? -1 : 1);
    return leave(() => history.go(ahead ? 1 : -1));
  }
  if (path === "/demo" && room.inDemo()) return room.onStep();
  // Webbläsarens bakåtknapp har redan lämnat rummet. Gå tillbaka dit och fråga först.
  if (!code && room.needsConfirm()) {
    restoring = true;
    history.forward();
    return room.askBack();
  }
  // Ett steg bakåt eller framåt inne i samma rum, till exempel från lobbyn till inställningarna
  if (code && code === room.activeCode()) return room.onStep();
  if (path === "/create" && room.drafting()) return room.onStep();
  mode = code ? "room" : ["/daily", "/random", "/create", "/demo"].includes(path) ? path.slice(1) : null;
  const wanted = DRAWERS[path];
  document.querySelectorAll(".drawer").forEach((drawer) => drawer.id !== wanted?.id && drawer.close());
  room.exit();
  $("share-dialog").close();   // den kan ligga ovanpå Om när man backar
  $("start").hidden = !!mode;
  $("game").hidden = !mode;
  const solo = mode === "daily" || mode === "random";
  drawMenu(mode === "random");
  $("game").classList.toggle("random", mode === "random");
  $("mode-flag").hidden = !solo;
  if (solo) $("mode-flag").replaceChildren(flag(lang));
  $("ask-hint").hidden = $("restart").hidden = $("next").hidden = $("countdown").hidden = true;   // visas av showEnd när ordet är hämtat
  answerBand.remove();
  if (solo) return void load();
  keepResult = false;
  loadId++;                    // avbryt det som pågår i spelet
  busy = true;
  info = game = undefined;
  if (mode === "room") return room.enter(code, lang, goHome);
  if (mode === "demo") return room.enterDemo(lang, goHome);
  if (mode === "create") return room.draft(lang, goHome, createRoom);
  drawStart();
  wanted?.open(path);
  // Safari verkar bara läsa manifestet en gång per sidladdning. Efter ett språkbyte laddas startsidan därför om,
  // annars skulle ikonen på hemskärmen öppna det gamla språket.
  const installed = matchMedia("(display-mode: standalone)").matches;
  if (path === "/" && lang !== loadedLang && navigator.onLine && !installed) void reloadStart();
}
/** Stänger Logga in eller Skapa konto ovanpå rummet och backar förbi deras steg. `then` körs när historiken står på rummet igen. */
function leaveAccount(then) {
  if (then) onReturn = then;
  if (restoring) return;       // redan på väg
  if (!history.state?.account) {
    onReturn = null;
    return void then?.();
  }
  restoring = true;
  $("profile-drawer").close();
  history.go(-1 - history.state.accountStep);
}
/** Laddar om startsidan när språklådan har glidit ner. Har man hunnit gå vidare laddas den om nästa gång man är där. */
async function reloadStart() {
  await Promise.allSettled($("drawer").getAnimations().map((animation) => animation.finished));
  if (route().path === "/" && lang !== loadedLang) location.reload();
}

function drawStart() {
  date = today();
  const status = (saved) => !saved?.guesses.length ? null
    : !saved.over ? t("start.going", { n: saved.guesses.length, max: 6 })
    : saved.won ? t("start.solved", { n: saved.guesses.length }) : t("start.missed");
  const random = store.get(`random:${lang}`);
  const daily = store.get(dailyKey(myUsername(), lang, date));
  $("daily-date").textContent = Number(date.slice(-2));
  $("status-daily").textContent = status(daily) ?? t("start.fresh");
  // toggleAttribute, för svg har ingen egenskap som heter hidden
  $("daily-done").toggleAttribute("hidden", !daily?.won);
  $("daily-missed").toggleAttribute("hidden", !daily?.over || daily.won);
  $("status-random").textContent = (random?.over ? null : status(random)) ?? t("start.unlimited");
  drawButton();
  $("lang").querySelector("img").src = `/flags/${lang}.svg`;
  $("lang").dataset.flag = lang; // ringens färg, och var korset sitter, se style.css
  setLabel($("lang"), t("start.changeLang", { name: langName(lang) }));
  document.querySelectorAll("#drawer button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
}

/** Pilen uppe till vänster, och knappen i sidfoten där man skriver sitt namn, gör samma sak som webbläsarens bakåtknapp: ett steg i taget */
function goBack() {
  room.leaveName(stepAway);
}
function stepAway() {
  if ((mode === "room" || mode === "demo") && room.canStepBack()) history.back();
  else if (room.needsConfirm()) room.askBack();
  else goHome();
}

async function load() {
  const id = ++loadId;
  busy = true;
  date = today();
  current = "";
  $("mode-title").textContent = t(`mode.${mode}`);
  // Är ordet redan klart visas resultatet direkt. Annars syns tangentbordets sidfot tills servern har svarat, och det blinkar till.
  const saved = store.get(gameKey());
  if (saved?.over && (mode === "daily" || keepResult)) {
    game = saved;
    showEnd();
  }
  try {
    const [data] = await Promise.all([api(`/api/solo?lang=${lang}`), mode === "daily" && syncDaily()]);
    if (id !== loadId) return;
    info = data;
  } catch {
    if (id === loadId) showLoadError();
    return;
  }
  game = store.get(gameKey());
  if (mode === "daily") game ??= { ...newGame(), ...(!myUsername() && { guest: true }) };   // guest: se adoptOld
  else if (!game || (game.over && !keepResult)) store.set(gameKey(), game = newRandom(game));
  keepResult = false;
  drawBoard(info.maxGuesses, info.length);
  for (let r = 0; r <= game.guesses.length && r < info.maxGuesses; r++) drawRow(r, game.guesses[r], game.marks[r]);
  setActiveRow(game.over ? null : game.guesses.length);
  drawKeyboard(info.keyboard);
  colorKeys(game);
  showEnd();
  busy = false;
}

/** I Slumpa på dator byter frågetecknet och Nytt ord plats i mitten: den ena åker ner under fönstrets kant och sedan åker den andra upp.
 *  Se .leaving och .arriving i style.css. På andra skärmar finns det inga animationer, så då väntar vi inte alls. */
const moved = (button) => Promise.allSettled(button.getAnimations().map((animation) => animation.finished));
/** Knappen stannar där nere tills klassen tas bort */
function sink(button) {
  button.classList.add("leaving");
  return moved(button);
}
async function rise(button) {
  if (button.hidden) return;
  button.classList.add("arriving");
  await moved(button);
  button.classList.remove("arriving");
}

async function nextWord() {
  const button = $("next"), id = loadId;
  if (button.classList.contains("leaving")) return;
  await sink(button);
  if (id === loadId) await load();   // man kan ha gått därifrån medan den åkte ner
  button.classList.remove("leaving");
  await rise($("ask-hint"));
}

function showLoadError() {
  $("result").hidden = $("countdown").hidden = true;
  $("board").replaceChildren();
  $("keyboard").replaceChildren(...offline(load));
  $("keyboard").hidden = false;
}

function press(key) {
  if (!mode || busy || game.over || $("hint-drawer").open || $("restart-drawer").open) return;
  if (key === "Enter") return submit();
  if (key === "Backspace") current = current.slice(0, -1);
  else current = typeLetter(current, key, info, info.length);
  drawRow(game.guesses.length, current);
}

async function submit() {
  const r = game.guesses.length;
  if (current.length < info.length) {
    toast(t("message.short"));
    return shakeRow(r);
  }
  busy = true;
  const id = loadId;
  const [key, playedMode, playedLang] = [gameKey(), mode, lang];
  const guesses = [...game.guesses, current];
  let data;
  try {
    data = await api("/api/solo/guess", { lang, guesses, ...wordId() });
  } catch (error) {
    if (id !== loadId) return;
    if (error.code === "bad_date") {
      toast(t("message.newDay"));
      return load();
    }
    if (error.code === "other_device") {
      toast(t("message.otherDevice"));
      return load();
    }
    toast(error.code === "unknown_word" ? t("message.unknownWord") : t("message.offline"));
    shakeRow(r);
    busy = false;
    return;
  }
  const { stats, ...judged } = data;
  const next = { ...game, ...judged, guesses };
  store.set(key, next);
  if (next.over) saveSolo(playedMode, playedLang, next, stats);
  if (id !== loadId) return;           // spelaren gick till start medan vi väntade

  game = next;
  current = "";
  await revealRow(r, guesses[r], game.marks[r]);
  if (id !== loadId) return;
  setActiveRow(game.over ? null : game.guesses.length);
  colorKeys(game);
  const hint = $("ask-hint");
  await Promise.all([game.won && party(), game.over && !hint.hidden && sink(hint)]);
  hint.classList.remove("leaving");
  if (id !== loadId) return;
  busy = false;
  showEnd(true);
  if (game.over) void rise($("next"));
}

/** Frågetecknet i Slumpa: frågar om man vill ha en gul bokstav */
function openHint() {
  if (busy || game.over) return;
  const left = info.maxHints - (game.hint?.yellow.length ?? 0);
  $("hint-text").textContent = left ? t("hint.text", { n: left, max: info.maxHints }) : t("hint.none", { max: info.maxHints });
  $("hint-get").hidden = !left;
  openDrawer($("hint-drawer"));
}

async function getHint() {
  $("hint-drawer").close();    // först, så att meddelandet inte hamnar bakom lådan
  if (busy) return;
  busy = true;
  const id = loadId;
  const given = game.hint?.yellow ?? "";
  try {
    const { letter } = await api("/api/solo/hint", { lang, guesses: game.guesses, given, ...wordId() });
    if (id !== loadId) return;
    // Samma form som försprånget i rum, så att colorKeys känner igen den
    game = { ...game, hint: { yellow: given + letter, green: "" } };
    store.set(gameKey(), game);
    colorKeys(game);
    toast(t("hint.got", { letter }));
  } catch (error) {
    if (id !== loadId) return;
    toast(error.code === "all_known" ? t("hint.allKnown") : t("message.offline"));
  }
  busy = false;
}

/** Börja ny i Slumpa: hoppar över ordet utan att räkna det */
function restart() {
  $("restart-drawer").close();
  if (busy || mode !== "random" || game.over) return;
  store.set(gameKey(), newRandom(game));
  load();
}

// blur: annars öppnar Enter menyn i stället för att gissa
const menu = dropdown($("menu-toggle"), $("menu"), { blur: true });
/** Slumpa på mobil, medan man spelar: huset, Hjälp och Börja ny ligger i en meny, med ikon och text. Se .menu i style.css. Annars är de plattor, se .plate. */
const small = matchMedia("(max-width: 599px) and (orientation: portrait), (max-height: 500px) and (orientation: landscape)");
let wantsMenu = false;
function drawMenu(wants = wantsMenu) {
  menu.close();
  wantsMenu = wants;
  const inMenu = wants && small.matches;
  document.body.classList.toggle("menu", inMenu);
  for (const id of ["home", "ask-hint", "restart"]) $(id).classList.toggle("plate", !inMenu && (mode === "daily" || mode === "random"));
}
small.addEventListener("change", () => drawMenu());

/** "Ordet var" och ordet i gröna rutor, mitt på brädet, som tonas ner bakom. drawBoard tar bort det när ett nytt bräde ritas. */
const answerBand = el("p", { id: "result-answer" });

function showEnd(focus = false) {
  drawMenu(mode === "random" && !game.over);
  $("ask-hint").hidden = $("restart").hidden = mode !== "random" || game.over;
  $("next").hidden = mode !== "random" || !game.over;
  $("restart").disabled = !game.guesses.length;   // ordet är redan nytt
  $("result").hidden = !game.over;
  $("keyboard").hidden = game.over;
  $("legend").hidden = game.over;
  $("countdown").hidden = mode !== "daily" || !game.over;
  if (!game.over) return;
  $("result-title").textContent = game.won ? t("result.wins")[game.guesses.length - 1] : t("result.lost");
  answerBand.replaceChildren(t("room.wordWas"), " ", ...answerTiles(lang, game.answer));
  // Har man klarat ordet står det redan på brädet, om det inte stavas med accenter: ELEVE är "élève"
  const onBoard = game.won && game.answer.toUpperCase() === game.guesses.at(-1);
  if (onBoard || !$("board").childElementCount) answerBand.remove();   // brädet kan vara tomt tills servern har svarat, se load
  else $("board").append(answerBand);
  const stats = soloStats(mode, lang);
  $("stats").replaceChildren(...["played", "won", "streak"].map((name) =>
    el("div", {}, el("dt", { textContent: t(`result.${name}`) }), el("dd", { textContent: stats[name] }))));
  tick();
  if (focus) $("result-title").focus({ preventScroll: true });
}

/** Klockan i Dagens ord ligger överst på skärmen, men på bred dator och liggande mobil i resultatet. Samma villkor som i style.css. */
const inResult = matchMedia("(min-width: 960px) and (min-height: 501px), (max-height: 500px) and (orientation: landscape)");
function placeCountdown() {
  if (inResult.matches) $("result").append($("countdown"));
  else document.querySelector("main").prepend($("countdown"));
}
inResult.addEventListener("change", placeCountdown);
placeCountdown();

function tick() {
  if (mode !== "daily" || !game?.over) return;
  if (date !== today()) return void load();
  const now = new Date();
  const left = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000);
  const parts = [left / 3600, (left / 60) % 60, left % 60].map((n) => String(Math.floor(n)).padStart(2, "0"));
  // Tiden står sist på alla språk, så klockan hamnar på en egen rad under texten
  $("countdown").replaceChildren(el("span", { textContent: t("result.countdown", { time: "" }) }), digitalClock(parts.join(":")));
}

/** Rummet skapas när man går från inställningarna till lobbyn, så att det inte blir ett rum av varje försök */
async function createRoom(settings) {
  if (creating) return;
  creating = true;
  try {
    const { code } = await api("/api/rooms", { lang, settings });
    if (mode === "create") {   // man kan ha gått därifrån medan vi väntade
      // Försprång är ett steg efter inställningarna. Backa dit, så att inget steg leder till utkastet.
      if (history.state?.step === "head-start") {
        await new Promise((done) => {
          addEventListener("popstate", done, { once: true });
          history.back();
        });
      }
      replace(`/${code}`, "settings");
      room.goTo("lobby");
    }
  } catch { toast(t("message.offline")); }
  creating = false;
}

// Ett val på startsidan byter både ord och texter
function chooseLang(choice) {
  lang = choice;
  store.set("lang", lang);
  setTextLang(lang);
  syncAddress();
  drawStart();
}

function openLanguages() {
  openDrawer($("drawer"), $("lang"));
  $("drawer").querySelector('[aria-pressed="true"]').focus();
}

addEventListener("resize", () => $("drawer").open && aimDrawer($("drawer"), $("lang")));   // så att pilen följer med knappen

function openAbout() {
  $("about-text").textContent = description();
  $("about-shot").src = `/screens/${lang}.webp`;
  $("about-shot").alt = t("about.shot");
  $("about-players").textContent = t("about.players", { max: room.MAX_AUDIENCE });
  $("about-players-text").textContent = t("about.playersText", { few: room.MAX_PLAYERS, max: room.MAX_AUDIENCE });
  $("about-langs").textContent = t("about.langs", { n: LANGS.length });
  $("about-flags").replaceChildren(...LANGS.map((it) => Object.assign(flag(it), { alt: langName(it), title: langName(it) })));
  if (!$("about-drawer").open) $("about-drawer").showModal();
}

function openJoin() {
  $("code").value = $("code-error").textContent = "";
  // Står i de tomma rutorna på liggande mobil, i stället för labeln
  [...$("code").nextElementSibling.children].forEach((box, i) => { box.dataset.ghost = t("room.codeGhost")[i]; });
  if (!$("join-drawer").open) $("join-drawer").showModal();
  codeKeys.focus($("code"));
}

$("lang").addEventListener("click", () => go("/language"));
$("about").addEventListener("click", () => go("/about"));
/** Dela hela spelet: som dialog ovanpå Om, eller som låda på /share */
function shareGame(id) {
  return room.openShare({ path: withLang(lang, "/"), title: t("about.share"), qrLabel: t("about.qr"), id });
}
$("about-share").addEventListener("click", () => shareGame());
$("about-close").addEventListener("click", () => $("about-drawer").close());
$("drawer").addEventListener("click", (e) => {
  const choice = e.target.closest("[data-lang]");
  if (choice) chooseLang(choice.dataset.lang);
  if (choice) $("drawer").close();
});
/**
 * Safari och Firefox kan inte hålla kvar en dialog överst medan den stängs (overlay i style.css), så där försvinner lådan direkt.
 * Där glider den i stället ut härifrån, lika fort. Den mörka ytan är en skugga runt lådan, för ::backdrop är redan borta.
 */
function slideOut(drawer) {
  drawer.close = () => {
    if (!drawer.open) return;
    const { display, transitionDuration } = getComputedStyle(drawer), [away, fade] = ["--away", "--fade"].map((name) => getComputedStyle(drawer).getPropertyValue(name));
    const dim = getComputedStyle(drawer, "::backdrop").backgroundColor;
    HTMLDialogElement.prototype.close.call(drawer);
    if (parseFloat(transitionDuration) === 0) return;   // prispallen, egna vyer på liggande mobil och minskad rörelse
    drawer.style.display = display;
    const shadow = (color) => `0 0 0 200vmax ${color}`;
    drawer.animate([
      { translate: "0 0", opacity: 1, boxShadow: shadow(dim) },
      { translate: away, opacity: fade || 1, boxShadow: shadow("transparent") },
    ], { duration: 180, easing: "ease-in", fill: "forwards" }).onfinish = ({ target }) => {
      drawer.style.display = "";
      target.cancel();
    };
  };
}
if (!CSS.supports("overlay", "auto")) document.querySelectorAll(".drawer").forEach(slideOut);
document.querySelectorAll(".drawer").forEach((drawer) => {
  // Ett tryck på den mörka ytan utanför träffar själva dialogen
  drawer.addEventListener("click", (e) => {
    if (drawer.id === "podium") return;   // där ger hela skärmen konfetti, se room.js
    const box = drawer.getBoundingClientRect();
    if (e.target === drawer && (e.clientY < box.top || e.clientY > box.bottom || e.clientX < box.left || e.clientX > box.right)) drawer.id === "profile-drawer" ? closeProfile() : drawer.close();
  });
  // Stängs lådan på annat sätt än med bakåtknappen står adressen kvar på den
  drawer.addEventListener("close", () => {
    if (drawer.id === "profile-drawer" && history.state?.account) return leaveAccount();
    if (DRAWERS[route().path]?.id === drawer.id) goHome();
  });
});
// Mobilens tangentbord lägger sig över sidan. Lyft lådan så att den hamnar ovanför.
visualViewport?.addEventListener("resize", () => {
  const covered = Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop);
  document.documentElement.style.setProperty("--covered", `${covered}px`);
});
// Sidfoten får en skugga när det finns mer att scrolla fram under den, se .raised i style.css.
// Inte i dialogerna: där ligger knapparna sist i innehållet, och ingenting scrollar bakom dem.
const footers = [...document.querySelectorAll(".step-buttons, .drawer-footer, #keyboard")]
  .filter((footer) => !footer.parentElement.closest(".drawer-footer, dialog:not(.drawer)"));
// På liggande mobil finns ingen sidfot. Där tonar innehållet i stället ut uppe och nere när det finns mer åt det hållet,
// se .edges i style.css. Lobbyn, inställningarna och resultatet scrollar med sidan, de andra scrollar själva.
const pages = ["profile-drawer", "join-drawer", "name-form", "lobby", "standings"].map((id) => {
  const edges = Object.assign(document.createElement("div"), { className: "edges" });
  edges.setAttribute("aria-hidden", "true");
  $(id).append(edges);
  return { edges, scroller: ["lobby", "standings"].includes(id) ? document.documentElement : $(id) };
});
function drawEdges() {
  for (const { edges, scroller } of pages) {
    // Mobilens fält ändrar höjden på sidan medan man scrollar, och bara innerHeight följer med
    const height = scroller === document.documentElement ? innerHeight : scroller.clientHeight;
    // De sista 12 pixlarna är bara luft, se padding i style.css. Iphone stannar ibland någon pixel för tidigt.
    edges.classList.toggle("up", scroller.scrollTop > 12);
    edges.classList.toggle("down", scroller.scrollHeight - scroller.scrollTop - height > 12);
  }
}
/** Märker sidan och lådorna med .still när allt får plats. Då går de inte att dra i på mobil, se style.css. */
function markStill() {
  const root = document.documentElement;
  root.classList.toggle("still", root.scrollHeight - innerHeight <= 2);
  for (const dialog of document.querySelectorAll("dialog[open]")) dialog.classList.toggle("still", dialog.scrollHeight - dialog.clientHeight <= 2);
}
function raiseFooters() {
  drawEdges();
  markStill();
  const pageLeft = document.documentElement.scrollHeight - scrollY - innerHeight;
  for (const footer of footers) {
    const drawer = footer.closest("dialog");
    // Om scrollar inuti lådan, och profilen, kontostegen och Gå med gör det utom på liggande mobil
    const inner = { "about-drawer": $("about-page"), "join-drawer": $("code-form") }[drawer?.id] ?? (footer.closest("#profile-view") ? $("profile-page") : footer.id === "account-buttons" && $("account-form"));
    const box = inner && getComputedStyle(inner).overflowY === "auto" ? inner : drawer;
    const left = box ? box.scrollHeight - box.scrollTop - box.clientHeight : pageLeft;
    const fades = box?.id === "about-page";   // där tonar texten ut i stället, som listorna i lobbyn
    if (fades) {
      box.classList.toggle("more", left > 2);
      box.classList.toggle("above", box.scrollTop > 2);
    }
    footer.classList.toggle("raised", left > 2 && !fades); // avrundning kan ge någon pixel
  }
}
addEventListener("scroll", raiseFooters, { capture: true, passive: true }); // capture, så att lådornas scroll också hörs
addEventListener("resize", raiseFooters);
// Innehållet kan växa eller bytas ut utan att man scrollar
const footerContent = new ResizeObserver(raiseFooters);
footerContent.observe(document.body);
for (const node of $("name-form").children) footerContent.observe(node);
for (const node of [...$("profile-page").children, ...$("about-page").children, ...$("code-form").children, ...$("account-form").children]) footerContent.observe(node);
for (const dialog of document.querySelectorAll("dialog")) {
  for (const node of [dialog, ...dialog.children]) footerContent.observe(node);
}

$("modes").addEventListener("click", (e) => {
  const choice = e.target.closest("[data-mode]");
  if (choice) go(`/${choice.dataset.mode}`);
});
$("create-room").addEventListener("click", () => go("/create"));
$("join-room").addEventListener("click", () => go("/join"));
$("join-home").addEventListener("click", () => $("join-drawer").close());
// Vårt eget tangentbord syns alltid här, även på dator
const codeKeys = fieldKeyboard($("code-keyboard"), { code: "code" }, { allowed: room.isCodeChar, closes: false, always: true });
charBoxes($("code"));
$("code").addEventListener("input", () => { $("code-error").textContent = ""; });
let joining = false;
$("code-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (joining) return;
  const text = $("code").value;
  const code = codeFrom(text);
  let error = code ? "" : t("room.badCode");
  if (code) {
    joining = true;
    try {
      if (!(await api(`/api/rooms/${code}`)).exists) error = t("room.notFound");
    } catch { error = t("message.offline"); }
    joining = false;
    // Spelaren kan ha stängt lådan eller ändrat koden medan vi väntade
    if (!$("join-drawer").open || $("code").value !== text) return;
  }
  // Rummet tar lådans plats i historiken, så att man inte backar till den
  if (!error) return replace(`/${code}`);
  $("code-error").textContent = error;
  $("code").focus();
});
$("next").addEventListener("click", nextWord);
$("menu-toggle").addEventListener("click", menu.toggle);
$("ask-hint").addEventListener("click", openHint);
$("restart").addEventListener("click", () => !busy && openDrawer($("restart-drawer")));
$("restart-go").addEventListener("click", restart);
$("restart-close").addEventListener("click", () => $("restart-drawer").close());
$("restart-drawer").addEventListener("close", () => $("restart").blur());   // som frågetecknet nedan
$("hint-get").addEventListener("click", getHint);
$("hint-close").addEventListener("click", () => $("hint-drawer").close());
// Annars får frågetecknet fokus igen, och då öppnar Enter lådan i stället för att gissa
$("hint-drawer").addEventListener("close", () => $("ask-hint").blur());
for (const id of ["home", "name-home", "name-back"]) $(id).addEventListener("click", goBack);
onRoute(show);
onRoomAccount({ open: room.openAccount, done: () => leaveAccount(room.loggedIn) });
const pressKey = (key) => (mode === "room" || mode === "demo" ? room.press(key) : press(key));
// Safari på iPhone visar :active, alltså nertryckta tangenter, bara om sidan lyssnar på touchstart
document.addEventListener("touchstart", () => {}, { passive: true });
$("keyboard").addEventListener("click", (e) => {
  const key = e.target.closest(".key");
  if (key) pressKey(key.dataset.key);
});
// Skärmtangenten sjunker medan man håller ner samma tangent på ett vanligt tangentbord.
// Ett attribut och inte en klass, för colorKeys i ui.js skriver över klasserna.
const held = new Map();
function holdKey(code, key) {
  const button = [...$("keyboard").querySelectorAll(".key")].find((it) => it.dataset.key === key);
  if (!button) return;
  button.dataset.down = "";
  held.set(code, button);
}
function releaseKeys() {
  for (const button of held.values()) button.removeAttribute("data-down");
  held.clear();
}
// Fokusringen på knappar behövs bara när man går runt med tangentbordet
addEventListener("keydown", (e) => { if (e.key === "Tab") document.documentElement.classList.add("tabbing"); }, true);
addEventListener("pointerdown", () => document.documentElement.classList.remove("tabbing"), true);
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input")) return;
  // Enter på en knapp ska trycka på knappen, men på skärmtangenterna ska den gissa
  if (e.key === "Enter" && e.target.closest("button") && !e.target.closest("#keyboard")) return;
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  holdKey(e.code, key);
  if (key === "Enter" || key === "Backspace") {
    e.preventDefault();
    pressKey(key);
  } else if (key.length === 1) pressKey(key);
});
document.addEventListener("keyup", (e) => {
  if (e.key === "Meta") return releaseKeys();   // Mac skickar inget keyup för tangenter som släpps medan Cmd är nere
  held.get(e.code)?.removeAttribute("data-down");
  held.delete(e.code);
});
addEventListener("blur", releaseKeys);
/** Har man gissat på en annan enhet medan den här låg i bakgrunden? */
async function catchUp() {
  const [id, before] = [loadId, game];
  await syncDaily();
  if (id === loadId && !busy && game === before && store.get(gameKey())?.guesses.length > game.guesses.length) load();
}
// Fliken kan ha legat öppen över natten
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (!mode) {
    drawStart();
    return void syncStart();
  }
  if (mode === "daily" && !busy && date !== today() && (game.over || !game.guesses.length)) load();
  else if (mode === "daily" && !busy && !game.over) void catchUp();
});

try {
  await loadTexts();
  setTextLang(lang);
  setInterval(tick, 1000);
  // Landar man direkt på en låda, som /profile, ska den inte glida upp. Efter första bilden animeras allt som vanligt.
  document.documentElement.classList.add("landing");
  show();
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove("landing")));
  // Lådan hämtar kontot själv
  if (!$("profile-drawer").open) void refresh();
  onAccount(syncStart);
  if (!mode) void syncStart();
} catch (error) {
  console.error(error);
  document.body.prepend(el("p", { textContent: "Spelet kunde inte laddas. Ladda om sidan. / Couldn't load the game. Reload the page.", style: "text-align:center" }));
}
