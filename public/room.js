// Spel i rum: lobby, match och resultat. Servern bestämmer allt och skickar hela
// läget vid varje ändring, utom när någon annan gissar: då kommer bara den nya raden.
// Här ritas det bara upp. Se src/room-state.ts.

import { avatar } from "/avatars.js";
import "/ball.js";
import { demoSocket } from "/demo.js";
import { fieldKeyboard } from "/fields.js";
import "/flag.js";
import { langName, setLabel, t } from "/i18n.js";
import { askUnsaved, isGuest, isUsername, keepForSignup, lookPicker, myLook, myName, saveProfile, setDemo, shareCode } from "/profile.js";
import { goAccount } from "/route.js";
import { codeFrom, isName, LANGS, withLang } from "/site.js";
import { adminFace, answerTiles, $, api, calm, colorKeys, copy, demoStore, drawBoard, drawKeyboard, drawRow, drawWaiter, el, fitWinner, flag, glidingName, openDrawer, party, podiumStep, revealRow, setActiveRow, setWaiting, shakeRow, stillNames, store, toast, typeLetter, wait, wonBy } from "/ui.js";
import { renderSVG } from "/vendor/uqr.js";

const NO_ROOM = 4004;
const LEFT = 4001;
const CLOSED = 4002;

export const isCodeChar = (char) => codeFrom(char.repeat(4)) !== null;

let code, startLang, goHome;
let create = null;             // skapar rummet, medan det bara är ett utkast på /create
let demo = false;              // låtsasrummet på /demo
let memory = store;            // var inställningar och stängda tips sparas. Demon har sin egen.
let socket, retry, retries, alive;
let view = null;               // det senaste från servern
let shown = null;              // det som är uppritat
let current = "";
let sending = false;
let drawing = false;
let clock = 0;                 // serverns klocka minus min
let leaving = false;           // spelaren har bekräftat, eller så är rummet borta
let visit = 0;                 // ökar när man lämnar rummet, så att gamla animationer avbryts

const now = () => Date.now() + clock;
/** Ger false om anslutningen är bruten */
function send(message) {
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(message));
  return true;
}
const mine = (state) => state.players.find((p) => p.id === state.me.id);
/** Den som kom in mitt i en runda tittar på de andra tills nästa börjar */
const isLate = (state) => state.phase === "playing" && !mine(state).inRound && !state.me.watches;
/** Ser allas bräden i stället för ett eget: en värd som tittar, eller den som kom in sent */
const spectates = (state) => state.me.watches || isLate(state);
/** Admins figur, i plattan där man väntar på hen */
const adminLook = (state) => avatar({ ...state.players.find((p) => p.id === state.admin), bare: true });
const adminName = (state) => state.players.find((p) => p.id === state.admin)?.name ?? "";

// Hemligt id som gör att servern känner igen spelaren efter ett avbrott
let token = store.get("player");
if (typeof token !== "string") {
  token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");
  store.set("player", token);
}

const SCREENS = ["name-form", "lobby", "standings"];
/** Visar en av skärmarna, eller själva spelet när id är "play" */
function screen(id) {
  for (const name of SCREENS) $(name).hidden = name !== id;
  document.querySelector("main").hidden = id !== "play";
  if (id !== "play") for (const name of ["keyboard", "waiting", "timer", "watch-footer"]) $(name).hidden = true;
  $("invite").hidden = id !== "lobby" || !code;
  // I demon: ögat medan man gissar, och spolknappen när man bara tittar eller är klar, se drawTurn
  $("peek").hidden = !demo || id !== "play" || !!shown?.me.watches;
  $("skip").hidden = !demo || id !== "play" || !shown?.me.watches;
  if (id !== "name-form") $("unsaved-drawer").close();   // till exempel när matchen startar
  if (id !== "lobby") $("word-lang-drawer").close();
  if (id !== "standings") {     // avbryt poängräkningen
    scoring++;
    counting = presenting = false;
    $("podium").close();
  }
  // I lobbyn och där man skriver sitt namn finns en knapp i sidfoten i stället, och på resultatet går man till lobbyn
  $("home").hidden = id === "lobby" || id === "name-form" || id === "standings" || (id === "play" && !!shown && playing(shown));
}

export function enter(roomCode, lang, home) {
  [code, startLang, goHome] = [roomCode, lang, home];
  document.body.classList.add("in-room");
  $("result").hidden = true;
  $("rivals").hidden = false;
  $("mode-title").textContent = t("room.title", { code });
  $("board").replaceChildren();
  buildLobby();
  screen(null);
  retries = 0;
  connect();
}

/** Demon på /demo: samma rum, men med låtsasspelare och utan server. Man är alltid admin. */
export function enterDemo(lang, home) {
  demo = true;
  memory = demoStore;
  setDemo(true);
  document.body.classList.add("demo");
  $("share-room").hidden = $("room-code").disabled = true;   // ingen kan gå med
  enter("DEMO", lang, home);
}
export const inDemo = () => demo;

function exitDemo() {
  demo = false;
  memory = store;
  setDemo(false);
  document.body.classList.remove("demo");
  $("share-room").hidden = $("room-code").disabled = false;
}

// ---------- Utkast ----------
// Den som skapar ett rum fyller i namn och inställningar innan rummet finns på servern. Det skapas när
// man går till lobbyn första gången. Till dess är `view` ett läge vi gör själva, med samma form som serverns.

export const drafting = () => !!create;

/** `done` får inställningarna och skapar rummet */
export function draft(lang, home, done) {
  [startLang, goHome, create] = [lang, home, done];
  document.body.classList.add("in-room");
  $("result").hidden = true;
  $("board").replaceChildren();
  buildLobby();
  if (myName()) startDraft();
  else showNameForm();
}

function startDraft() {
  // Namnfrågan är inget eget steg, så bakåt från inställningarna leder till startsidan
  if (!["settings", "head-start"].includes(step())) history.replaceState({ ...history.state, step: "settings" }, "");
  const { myLang = startLang, ...saved } = savedSettings();
  // Samma förval som createRoom i src/room-state.ts
  const settings = { langMode: "same", lang: startLang, rounds: 3, minutes: 3, winBy: "speed", hostPlays: true, headStart: false, helpY: 1, helpG: 0, botLevel: "medium", ...saved };
  const me = { id: 1, lang: myLang, watches: false };
  shown = null;
  screen(null);
  receive({ phase: "lobby", now: Date.now(), settings, admin: 1, me, players: [{ ...me, ...myLook(), name: myName(), online: true }] });
}

export function exit() {
  if (!code && !create) return;
  create = null;
  if (demo) exitDemo();
  visit++;
  hintSoon(false);
  $("share-dialog").close();
  clearTimeout(retry);
  const old = socket;
  socket = code = undefined;
  old?.close();
  view = shown = null;
  ahead = 0;
  current = "";
  sending = drawing = leaving = false;
  document.body.classList.remove("in-room");
  drawHome(null);
  document.body.classList.remove("watching", "admin");
  $("board").hidden = false;
  for (const id of ["rivals", "watch", "watch-status", "watch-late", "watch-more", "watch-footer", "count", "connection"]) $(id).hidden = true;
  screen("play");
  $("waiting").hidden = $("timer").hidden = true;
  $("game").classList.remove("final");
}

function connect() {
  clearTimeout(retry);
  const ws = demo ? demoSocket(startLang, savedSettings()) : new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/rooms/${code}/live`);
  socket?.close();
  socket = ws;
  alive = true;
  ws.onopen = () => {
    if (ws !== socket) return;
    const name = myName();
    if (name) join(name);
    else showNameForm();
  };
  ws.onmessage = (e) => {
    if (ws !== socket) return;
    alive = true;
    if (e.data === "pong") return;
    const message = JSON.parse(e.data);
    if (message.type === "state") receive(message);
    else if (message.type === "guess") receiveGuess(message);
    else if (message.type === "gone" || message.type === "closed") {
      if (!leaving) toast(message.type === "gone" ? t("room.notFound") : t("room.closedBy", { name: message.by }));
      quit();
    }
    else refused(message.code);
  };
  ws.onclose = (e) => {
    if (ws !== socket) return;
    if ([NO_ROOM, LEFT, CLOSED].includes(e.code)) return quit();
    sending = false;
    $("connection").hidden = retries === 0 && !view;
    retry = setTimeout(connect, Math.min(8000, 500 * 2 ** retries++));
  };
}

// Livstecken. Utan svar är anslutningen död, även om webbläsaren inte märkt det.
setInterval(() => {
  if (!code || socket?.readyState !== WebSocket.OPEN) return;
  if (!alive) return connect();
  alive = false;
  socket.send("ping");
}, 20_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && code && socket?.readyState !== WebSocket.OPEN) connect();
});
addEventListener("online", () => code && connect());

// ---------- Steg ----------
// Före matchen har rummet flera steg: inställningar och försprång (bara admin), lobby och namnbyte.
// Varje steg är en post i webbläsarens historik, så att bakåt går ett steg i taget.
// `from` är steget innan, och `depth` hur många steg in i rummet vi är.

const step = () => history.state?.step ?? "lobby";
export const activeCode = () => code;
let ahead = 0;                 // starten på rundan som man har gått till lobbyn från, före de andra
/** Är inte med i rundan som pågår eller nyss tog slut, och kan därför vänta i lobbyn. Inte admin: där skulle lobbyn visa Starta. */
const sitsOut = (state) => ["playing", "roundEnd"].includes(state.phase) && !mine(state).inRound && state.admin !== state.me.id;
/** När matchen är slut kan alla gå till lobbyn utan att vänta på admin. Den som kom in mitt i en runda kan göra det direkt, och är kvar där tills nästa börjar. Det gäller bara den egna skärmen, och servern vet inte om det. */
const isAhead = (state) => (state.phase === "finished" || sitsOut(state)) && state.startsAt === ahead;
const inLobby = (state) => state.phase === "lobby" || isAhead(state);
/** Är matchen eller resultatet framme? */
export const inMatch = () => !!view && !inLobby(view);
export const canStepBack = () => !!view && inLobby(view) && (history.state?.depth ?? 0) > 0;

export function goTo(next) {
  // Historiken kan redan stå på steget fast lobbyn visas, till exempel om man laddade om sidan medan man bytte namn
  if (next === step()) return onStep();
  if (history.state?.from === next) return history.back();
  const { fromStart, depth = 0 } = history.state ?? {};
  history.pushState({ fromStart, depth: depth + 1, step: next, from: step() }, "", location.href);
  onStep();
}

/** Visar steget som historiken står på */
export function onStep() {
  if (!view) return;
  $("word-lang-drawer").close();
  foldLangs();
  // Under en match finns inga steg. Bakåt betyder då att man avbryter eller lämnar.
  if (!inLobby(view)) return askBack();
  if (step() === "name") return showNameForm();
  $("name-form").hidden = true;
  drawLobby(view, view);
  scrollTo(0, 0);
}

// ---------- Lämna ----------

export const needsConfirm = () => !!view && !leaving && !create;

/** Lämnar rummet på riktigt. Den som bara stänger fliken behåller sin plats. */
function quit(message) {
  if (leaving) return;
  leaving = true;
  if (message) send(message);
  goHome();
}

/** Admin kan avbryta matchen för alla. Då är man kvar i rummet, och kan lämna det från lobbyn. */
const canAbort = (state) => state.admin === state.me.id && (state.phase === "playing" || state.phase === "roundEnd");
/** Den som spelar har ingen knapp ut under rundan, varken admin eller gäster. Då går man ut med webbläsarens bakåtknapp, eller mellan rundorna. */
const playing = (state) => !spectates(state);

/** Knappen i toppen under matchen, och webbläsarens bakåtknapp */
export function askBack() {
  // När matchen är slut går admin tillbaka till lobbyn, och alla andra följer med. Rummet lämnar man därifrån.
  if (view?.phase === "finished" && !isAhead(view) && view.admin === view.me.id) return void send({ type: "lobby" });
  if (view && sitsOut(view) && !isAhead(view)) return lobbyAlone();
  if (view && !create && canAbort(view)) askAbort();
  else askLeave();
}

/** Till lobbyn efter matchen. Admin tar med sig alla, och de andra går dit själva. */
function leaveResults() {
  if (view.admin === view.me.id) return void send({ type: "lobby" });
  lobbyAlone();
}

/** Visar lobbyn bara för mig. De andra är kvar i matchen eller på resultatet. */
function lobbyAlone() {
  ahead = view.startsAt;
  document.body.classList.remove("watching");
  // Steget kan vara kvar på namnbytet, om matchen började medan man bytte namn
  if (step() === "lobby") onStep();
  else goTo("lobby");
}

export function askLeave() {
  if (create) return goHome();   // det finns inget rum att lämna än
  if (!view || $("leave-drawer").open) return;
  drawLeave();
  openDrawer($("leave-drawer"));
}

/** Admin, under matchen: lådan Till lobbyn */
function askAbort() {
  openDrawer($("abort-drawer"));
}

/** "Anna, Bo, Cia +10 st" */
function someNames(players, max = 3) {
  const names = players.slice(0, max).map((p) => p.name).join(", ");
  return players.length > max ? t("room.namesMore", { names, n: players.length - max }) : names;
}

const isHost = () => !demo && view.admin === view.me.id;
/** Lådan för att gå ur rummet. Bocken stänger det för admin. */
function drawLeave() {
  const host = isHost();
  const others = host ? view.players.filter((p) => p.online && !p.bot && p.id !== view.me.id) : [];
  const score = !demo && view.phase !== "lobby" && view.phase !== "finished" && mine(view).inRound;
  $("leave-title").textContent = demo ? t("demo.end") : host ? t("room.closeAlone") : t("room.leave");
  $("leave-ask").textContent = demo ? t("demo.askEnd") : others.length ? t("room.askCloseAll") : host ? t("room.askClose") : t("room.askLeave");
  $("leave-why").textContent = others.length ? t("room.othersLeft", { names: someNames(others) }) : score ? t("room.loseScore") : "";
  setLabel($("leave-go"), others.length ? t("room.closeForAll") : $("leave-title").textContent);
}
for (const id of ["standings-abort", "watch-abort", "watch-lobby"]) $(id).addEventListener("click", askBack);
document.querySelectorAll(".go-home").forEach((button) => button.addEventListener("click", askBack));
$("leave-go").addEventListener("click", () => quit({ type: isHost() ? "close" : "leave" }));
$("leave-stay").addEventListener("click", () => $("leave-drawer").close());
$("abort-go").addEventListener("click", () => {
  send({ type: "lobby" });
  $("abort-drawer").close();
});
$("abort-close").addEventListener("click", () => $("abort-drawer").close());

// ---------- Namn och utseende ----------

const picker = lookPicker($("name-form"));
const nameKeys = fieldKeyboard($("name-keyboard"), { name: "name" }, { slides: true });
nameKeys.closeOutside($("name-form"));
let startName = "";            // namnet som stod i fältet från början

export const unsavedName = () => !leaving && !$("name-form").hidden
  && ($("name").value.trim() !== startName || picker.changed());

/** Samma fråga som i profilen, se leaveProfile i profile.js */
export function leaveName(leave) {
  if (!unsavedName()) return leave();
  askUnsaved({
    reset() {
      $("name").value = startName;
      picker.reset();
    },
    save() {
      const name = checkedName();
      if (!name) return false;
      saveProfile(name, picker.look);
      startName = name;
      picker.reset();
      // Är man inte inne i rummet än sparas det bara i profilen
      if (view && !create && !join(name)) connect();
      return true;
    },
    leave,
  });
}

/** Namnet i fältet, eller null och ett felmeddelande om det inte går att använda */
function checkedName() {
  const name = $("name").value.trim();
  const error = !isName(name) ? "bad_name" : isUsername(name) ? "same_name" : null;
  if (!error) return name;
  $("name-error").textContent = t(`account.error.${error}`);
  nameKeys.focus($("name"));
  return null;
}

function showNameForm() {
  $("name").value = startName = myName() || (view ? mine(view).name : "");
  $("name-error").textContent = "";
  $("mode-title").textContent = t("profile.heading");
  $("name-home").hidden = !!view;
  $("name-back").hidden = !view;
  $("name-join").hidden = $("name-account").hidden = !isGuest();
  $("name-done").firstElementChild.textContent = view ? t("room.save") : t("account.next");
  $("name-done").dataset.kind = view ? "save" : "create";   // bilden i knappen, se style.css. "create" är Nästa, också för den som går med i ett rum.
  $("name-done").classList.toggle("label-middle", !view);   // bandet över discokulans mitt på liggande mobil
  nameKeys.hide();
  picker.reset();
  screen("name-form");
  // Namnfältet får bara fokus om det är tomt. Samma regel som i profilen, se profile.js.
  if (!$("name").value) nameKeys.focus($("name"));
}

// ---------- Logga in eller skapa konto från namnsidan ----------
// Samma knappar och låda som i profilen. Formuläret läggs ovanpå rummet, se goAccount i route.js.

$("name-account").addEventListener("click", () => $("account-drawer").showModal());
for (const kind of ["signup", "login"]) $(`name-${kind}`).addEventListener("click", () => openAccount(kind));

export function openAccount(kind) {
  if (kind === "login") return leaveName(() => goAccount("login"));
  // Det man just valt följer med till kontot, som i profilen
  const typed = $("name").value.trim();
  keepForSignup(isName(typed) ? typed : myName(), picker.look);
  startName = typed;
  picker.reset();
  if (view && !create && myName()) join(myName());
  goAccount("signup");
}

/** Har loggat in eller skapat konto. Går till lobbyn, med kontots namn och figur. */
export function loggedIn() {
  if (create) {
    startDraft();
    return create(view.settings);
  }
  if (!code) return;           // har hunnit lämna rummet
  const waiting = !view || inLobby(view);   // annars har matchen börjat
  if (waiting) {
    shown = null;
    screen(null);
  }
  connect();                   // servern ser kontot först när man ansluter
  if (waiting && step() === "name") history.back();
}

/** Inställningarna från förra gången. Servern kontrollerar dem när rummet skapas. */
export function savedSettings() {
  const { handicap, ...saved } = memory.get("disco") ?? {};
  return handicap === undefined ? saved : { headStart: handicap, ...saved };   // försprånget hette handicap till december 2026
}
const join = (name) => send({ type: "join", token, name, lang: savedSettings().myLang ?? startLang, ...myLook() });

$("name").addEventListener("input", () => { $("name-error").textContent = ""; });
$("name-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = checkedName();
  if (!name) return;
  saveProfile(name, picker.look);
  if (create) return startDraft();
  shown = null;                // rita om allt, även om inget annat ändrats
  screen(null);
  if (!join(name)) connect();
  $("name").blur();
  if (step() === "name") history.back();
});

// ---------- Meddelanden från servern ----------

function refused(error) {
  sending = false;
  if (error === "unknown_word") {
    toast(t("message.unknownWord"));
    shakeRow(mine(view).marks.length);
  } else if (error === "bad_name") showNameForm();
  else if (error === "room_full") {
    toast(t("room.full"));
    quit();
  }
}

function receive(state) {
  view = state;
  clock = state.now - Date.now();
  retries = 0;
  $("connection").hidden = true;
  if (state.phase === "playing") drawRivals(state);
  if ($("leave-drawer").open) drawLeave();
  if (!canAbort(state)) $("abort-drawer").close();   // matchen tog slut under tiden
  draw();
}

/** Någon annan har gissat. Lägger in raden i läget vi redan har. */
function receiveGuess({ now, id, marks, done, won }) {
  if (!view) return;
  const players = view.players.map((p) => (p.id === id ? { ...p, marks: [...p.marks, marks], done, won } : p));
  receive({ ...view, now, players });
}

/** Knappen när man tittar: en soffa som går till lobbyn. För admin avbryter den matchen för alla, och den som kom in sent går dit själv. */
function drawHome(state) {
  const aborts = !!state && canAbort(state);
  const alone = !!state && sitsOut(state);
  $("home").classList.toggle("abort", aborts || alone);
  for (const id of ["home", "watch-abort"]) setLabel($(id), aborts || alone ? t("room.toLobby") : t("game.home"));
  if (state?.phase === "playing" && !inLobby(state)) $("home").hidden = playing(state);
}

/** Ritar det senaste läget. Kommer ett nytt under en animation ritas det efteråt. */
async function draw() {
  if (drawing) return;
  drawing = true;
  const id = visit;
  while (view !== shown) {
    // Admin kan gå till lobbyn innan alla har sett vem som vann. De andra följer med strax efter att ettan har kommit upp på pallen.
    const held = () => view.phase === "lobby" && view.admin !== view.me.id && !winnerSeen();
    if (held()) {
      while (held()) {
        await wait(100);
        if (id !== visit) return;
      }
      if (presenting) await wait(1500);
      if (id !== visit) return;
    }
    const [before, state] = [shown, view];
    shown = state;
    drawHome(state);
    // Blir man admin i lobbyn, före de andra, är det nu den nya adminens tur att ta med sig alla dit
    if (isAhead(state) && state.admin === state.me.id) send({ type: "lobby" });
    if (state.phase === "lobby" && ["playing", "roundEnd"].includes(before?.phase) && state.admin !== state.me.id) {
      toast(t("room.aborted", { name: adminName(state) }));
    }
    if (!before && !$("name-form").hidden) screen(null);
    document.body.classList.toggle("admin", state.admin === state.me.id);   // för testpanelen, se src/dev-panel.html
    // Storbildsläget gäller bara matchen och resultatet, så att inställningarna inte hoppar.
    // Den som kom in sent har det bara under rundan.
    const bigScreen = (on) => document.body.classList.toggle("watching", on);
    bigScreen(spectates(state) && !inLobby(state));
    if (inLobby(state)) {
      // Webbläsarens bakåtknapp, som frågar om att avbryta, har redan backat till till exempel inställningarna. Efter en match är steget alltid lobbyn.
      if (before && !inLobby(before) && step() !== "lobby") goTo("lobby");
      drawLobby(before, state);
    }
    else {
      // Starttiden också, för runda 1 i en ny match kan komma direkt efter runda 1 i den förra
      const sameRound = before && !inLobby(before) && before.round === state.round && before.startsAt === state.startsAt;
      if (state.phase === "playing" && !sameRound) drawRound(state);
      if (sameRound && before.phase === "playing") await drawGuess(before, state);
      if (id !== visit) return;
      // Ge publiken en chans att se den sista gissningen
      if (sameRound && before.phase === "playing" && spectates(before) && state.phase !== "playing") {
        bigScreen(true);
        drawWatch(state);
        await wait(1500);
        if (id !== visit) return;
        bigScreen(state.me.watches);
        if (inLobby(state)) {        // gick till lobbyn under tiden
          drawLobby(state, state);
          continue;
        }
      }
      if (state.phase === "playing" && spectates(state)) {
        drawWatch(state);
        if (watchStart(state) !== watchFrom) {
          await wait(1500);        // så att publiken hinner se den sista i gruppen klara ordet
          if (id !== visit) return;
          watchFrom = watchStart(state);
          drawWatch(state);
        }
      } else if (state.phase === "playing") drawTurn(state);
      else if (before?.phase !== state.phase || !sameRound) {
        // När rundan tar slut. Och när man laddar om sidan efter matchen, om man inte har sett prispallen:
        // mobilen laddar ofta om av sig själv när skärmen har varit låst.
        const missed = state.phase === "finished" && memory.get("podium") !== state.startsAt;
        drawStandings(state, (sameRound && before.phase === "playing") || missed);
        $("standings-title").focus({ preventScroll: true });
      } else drawStandings(state);
    }
  }
  drawing = false;
}

// ---------- Lobby ----------

/** Knapparna byggs en gång. Sedan ändras bara vilka som är valda, så att fokus inte tappas. */
function buildLobby() {
  if (code) {
    drawCode($("room-code"), code);
    if (!demo) setLabel($("room-code"), `${t("room.title", { code })}. ${t("room.share")}`);   // koden är också knappen som bjuder in
  }

  const setting = (name, label, options) => {
    const choices = el("div", { className: "choices" }, ...options.map(([value, ...content]) => {
      const button = el("button", { type: "button" }, ...content);
      button.dataset.value = value;
      return button;
    }));
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-label", label);
    const row = el("div", { className: "setting" }, el("span", { textContent: label }), choices);
    row.dataset.setting = name;
    return row;
  };
  // Ett frågetecken efter rubriken. `info` är valen med en förklaring var.
  const explained = (row, info) => {
    const button = el("button", { type: "button", className: "info", textContent: "?" });
    setLabel(button, t("room.infoMore", { name: row.firstChild.textContent }));
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => (button.getAttribute("aria-expanded") === "true" ? hideInfo() : showInfo(row, button, info)));
    row.firstChild.append(button);
    return row;
  };
  // Språken är för många för en rad. Knappen visar det valda och öppnar en låda.
  const langSetting = (name, label) => {
    const row = setting(name, label, [[""]]);
    row.querySelector("button").classList.add("pick");
    row.querySelector("button").setAttribute("aria-haspopup", "dialog");
    return row;
  };
  $("settings").replaceChildren(
    explained(setting("langMode", t("room.langMode"), [["same", t("room.same")], ["free", t("room.free")]]),
      [[t("room.same"), t("room.infoSame")], [t("room.free"), t("room.infoFree")]]),
    langSetting("lang", t("room.wordLang")),
    setting("rounds", t("room.rounds"), [1, 3, 5].map((n) => [n, String(n)])),
    setting("minutes", t("room.minutes"), [2, 3, 5].map((n) => [n, t("room.min", { n })])),
    explained(setting("winBy", t("room.winBy"), [["speed", t("room.fastest")], ["guesses", t("room.fewest")]]),
      [[t("room.fastest"), t("room.infoFastest")], [t("room.fewest"), t("room.infoFewest")]]),
    explained(setting("hostPlays", t("room.host"), [["true", t("room.hostPlays")], ["false", t("room.hostWatches")]]),
      [[t("room.hostPlays"), t("room.infoPlays", { max: MAX_PLAYERS })], [t("room.hostWatches"), t("room.infoWatches", { max: MAX_AUDIENCE })]]),
    setting("botLevel", t("room.bots"), [["easy", t("room.botEasy")], ["medium", t("room.botMedium")], ["hard", t("room.botHard")]]),
  );
  const helpSetting = (name, mark, label) => {
    const row = setting(name, label, [0, 1, 2, 3].map((n) => [n, String(n)]));
    row.firstChild.prepend(chip(mark));
    return row;
  };
  $("head-start").replaceChildren(
    setting("headStart", t("room.headStart"), [["false", t("room.off")], ["true", t("room.on")]]),
    helpSetting("helpY", "y", t("room.yellow")),
    helpSetting("helpG", "g", t("room.green")),
  );
  $("help-where").textContent = t("room.helpWhere", { max: HELP_MAX });
  $("my-lang").replaceChildren(langSetting("myLang", t("room.yourLang")));
}

/** Ett val per språk. `name` är "lang" (hela rummet) eller "myLang" (bara jag), och `done` körs när man har valt. */
function langButtons(name, done) {
  const now = name === "lang" ? view.settings.lang : view.me.lang;
  return LANGS.map((lang) => {
    const button = el("button", { type: "button", lang, onclick: () => {
      setSetting(name, lang);
      done();
    } }, flag(lang), langName(lang));
    button.setAttribute("aria-pressed", lang === now);
    return button;
  });
}

/** Väljer spelspråk. På dator fälls språken ut under raden, och på mobil öppnas en låda. */
function openWordLang(name, pick) {
  if (desktop.matches) return unfoldLangs(name, pick);
  $("word-lang-title").textContent = name === "lang" ? t("room.wordLang") : t("room.yourLang");
  $("word-langs").replaceChildren(...langButtons(name, () => $("word-lang-drawer").close()));
  $("word-lang-drawer").showModal();
  $("word-langs").querySelector('[aria-pressed="true"]')?.focus();
}

/** Fällmenyn ligger ovanpå sidan, så att raderna under står still. Ett tryck till på knappen stänger den. */
function unfoldLangs(name, pick) {
  const open = pick.getAttribute("aria-expanded") === "true";
  foldLangs();
  if (open) return;
  const list = el("div", { className: "lang-list", popover: "manual" }, ...langButtons(name, () => {
    foldLangs();
    pick.focus();
  }));
  list.setAttribute("role", "group");
  list.setAttribute("aria-label", name === "lang" ? t("room.wordLang") : t("room.yourLang"));
  pick.closest(".setting").after(list);
  list.showPopover();
  placeLangs(list, pick);
  pick.removeAttribute("aria-haspopup");   // det är ingen dialog här
  pick.setAttribute("aria-expanded", "true");
}
/** Under knappen, med högerkanterna i linje. Ovanför om det är trångt nertill, där sidfoten är. */
function placeLangs(list, pick) {
  const AIR = 4;
  const box = pick.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const footer = pick.closest("#setup-step, #lobby-step").querySelector(".step-buttons").offsetHeight + 8;
  const below = innerHeight - footer - box.bottom - AIR;
  const above = box.top - AIR * 2;
  const up = list.offsetHeight > below && above > below;
  list.style.minWidth = `${box.width}px`;
  list.style.maxHeight = `${Math.max(up ? above : below, 120)}px`;
  list.style.left = `${Math.max(8, Math.min(box.right, width - 8) - list.offsetWidth) + scrollX}px`;
  list.style.top = `${(up ? box.top - AIR - list.offsetHeight : box.bottom + AIR) + scrollY}px`;
}
function foldLangs() {
  document.querySelector(".lang-list")?.remove();
  document.querySelector('.pick[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !document.querySelector(".lang-list")) return;
  const pick = document.querySelector('.pick[aria-expanded="true"]');
  foldLangs();
  pick?.focus();
});
// Ett tryck eller fokus någon annanstans stänger menyn. Knappen själv sköter sitt eget tryck.
for (const type of ["pointerdown", "focusin"]) document.addEventListener(type, (e) => {
  if (document.querySelector(".lang-list") && !e.target.closest?.('.lang-list, .pick[aria-expanded="true"]')) foldLangs();
});
addEventListener("resize", foldLangs);
/** Ändrar en inställning, och minns den till nästa rum. Bara det man själv har valt sparas. */
/** Bubblan med förklaringen. Bara en är öppen åt gången. */
function showInfo(row, button, info) {
  hideInfo();
  const close = el("button", { type: "button", className: "bubble-close", onclick: () => { hideInfo(); button.focus(); } });
  setLabel(close, t("room.close"));
  close.innerHTML = '<svg width="24" height="24" aria-hidden="true"><use href="#i-close"/></svg>';
  // Första raden får bubblan under sig. De andra får den över, så att den inte hamnar bakom sidfoten.
  const box = el("div", { className: `bubble info-box ${row.previousElementSibling ? "" : "up"}` },
    ...info.map(([name, text]) => el("p", {}, el("b", { textContent: name }), ` – ${text}`)), close);
  box.style.setProperty("--arrow", `${button.offsetLeft + button.offsetWidth / 2}px`);
  row.append(box);
  box.scrollIntoView({ block: "nearest" });   // på mobil scrollar alternativen för sig, och då kan bubblan hamna utanför
  button.setAttribute("aria-expanded", "true");
}
function hideInfo() {
  document.querySelector(".info-box")?.remove();
  document.querySelector('.info[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
}
document.addEventListener("click", (e) => { if (!e.target.closest(".info, .info-box")) hideInfo(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideInfo(); });

function setSetting(name, value) {
  if (create) {
    receive(name === "myLang" ? { ...view, me: { ...view.me, lang: value } } : { ...view, settings: { ...view.settings, [name]: value } });
  } else if (!send(name === "myLang" ? { type: "lang", lang: value } : { type: "settings", settings: { [name]: value } })) return;
  memory.set("disco", { ...savedSettings(), [name]: value });
}

let origin = location.origin;
let sharePath = "/";
const shareLink = () => origin + sharePath;

/** På localhost skulle länken leda mobilen till sig själv. Då används datorns adress på wifi. */
async function findOrigin() {
  if (["localhost", "127.0.0.1"].includes(location.hostname) && origin === location.origin) {
    const { address } = await api("/api/lan").catch(() => ({}));
    if (address) origin = `http://${address}:${location.port}`;
  }
}

/** Rumskoden med en ruta per tecken, i lobbyn och i dialogen med QR-koden */
function drawCode(box, roomCode) {
  box.replaceChildren(...[...roomCode].map((letter) => el("span", { textContent: letter })));
  box.setAttribute("aria-label", t("room.title", { code: roomCode }));
}

/**
 * Dialogen med QR-kod och länk, för rummet i lobbyn och för hela spelet i Om. Utan `roomCode` visas adressen i stället för koden.
 * `id` är rutan som innehållet visas i: dialogen, eller den på /share. De ser likadana ut. Innehållet finns bara en gång och flyttas dit. */
export async function openShare({ title, id = "share-dialog", ...content }) {
  await findOrigin();
  const dialog = $(id);
  dialog.append($("share-body"), $("share-footer"));
  dialog.querySelector("h2").textContent = title;
  fillShare(content);
  if (!dialog.open) dialog.showModal();
}

/** QR-koden, rumskoden eller adressen, och knappen som kopierar länken */
function fillShare({ path, qrLabel, roomCode }) {
  sharePath = `${path}?s=${shareCode()}`;
  $("qr").setAttribute("aria-label", qrLabel);
  $("qr").innerHTML = renderSVG(shareLink(), { border: 2, whiteColor: "#fff1e0", blackColor: "#1f0b3d" });
  $("share-label").hidden = !roomCode;
  $("share-code").classList.toggle("address", !roomCode);
  if (roomCode) drawCode($("share-code"), roomCode);
  else {
    // Som adressfältet i en webbläsare
    $("share-code").innerHTML = '<svg width="22" height="22" aria-hidden="true"><use href="#i-globe"/></svg>';
    $("share-code").append(el("b", { className: "glide" }, el("span", { textContent: new URL(origin).host })));
    $("share-code").removeAttribute("aria-label");
  }
  clearTimeout(copyTimer);
  drawCopy("room.copyLink", "room.copyShort");
}
/** Texten på knappen i lobbyn, och den korta på den runda knappen i dialogen */
function drawCopy(text, short) {
  $("copy-text").textContent = t(text);
  $("copy-short").textContent = t(short);
}

const roomShare = () => ({ path: withLang(startLang, `/${code}`), qrLabel: t("room.qr"), roomCode: code });

/** På bred dator ligger samma innehåll direkt i lobbyns högra kolumn, i stället för dela-knappen. Rumskoden i #invite göms då av style.css. */
function placeShare() {
  const body = $("share-body");
  const inline = roomy.matches && !!code && !demo && !$("lobby-step").hidden;
  const placed = body.parentElement === $("lobby-info");
  if (!inline) return placed && $("share-dialog").append(body, $("share-footer"));
  const shown = `${code} ${shareCode()}`;
  if (placed && body.dataset.room === shown) return;   // lobbyn ritas om vid varje ändring
  $("share-dialog").close();
  $("lobby-info").prepend(body);
  body.dataset.room = shown;
  fillShare(roomShare());
  findOrigin().then(() => body.parentElement === $("lobby-info") && code && fillShare(roomShare()));   // på localhost byts adressen mot datorns
}

/** Så många gula och gröna får det bli tillsammans, samma som i src/room-state.ts */
const HELP_MAX = 4;
/** Så många får spela när värden tittar, samma som i src/room-state.ts */
export const MAX_AUDIENCE = 50;
export const MAX_PLAYERS = 10;
/** Så många bottar får admin lägga till, samma som i src/room-state.ts */
const MAX_BOTS = 3;
/** Samma former som på brädet: gul cirkel och grön fyrkant */
const chip = (mark) => el("i", { className: `chip ${mark}` });

/** Skon på spelarnas rader. Den i sidfoten är enklare, se #i-skate-stripes-color. */
const SKATE = '<svg class="skate" width="34" height="31" aria-hidden="true"><use href="#i-skate-color"/></svg>';

/** Admins knapp på varje rad i lobbyn: ska spelaren få hjälp? */
function helpToggle(p) {
  const button = el("button", { type: "button", className: "help-toggle", onclick: () => {
    memory.set("help-tip-closed", true);   // då har man hittat knappen
    send({ type: "help", player: p.id, on: !p.helped });
  } });
  button.innerHTML = SKATE;
  button.dataset.id = p.id;
  setLabel(button, `${t("room.headStart")}, ${p.name}`);
  button.setAttribute("aria-pressed", !!p.helped);
  return button;
}

/** Admins kryss på en bots rad i lobbyn */
function removeBot(p) {
  const button = el("button", { type: "button", className: "remove-bot", onclick: () => send({ type: "removeBot", player: p.id }) });
  button.innerHTML = '<svg width="18" height="18" aria-hidden="true"><use href="#i-close-small"/></svg>';
  setLabel(button, t("room.removeBot", { name: p.name }));
  return button;
}

$("add-bot").firstElementChild.addEventListener("click", () => send({ type: "addBot" }));

/**
 * Bubblan som pekar på skoknappen hos den första av de andra spelarna. Den ligger utanför listan, som annars klipper den,
 * och får därför sin plats här. Anropas när listan ritas om, scrollar eller byter storlek.
 */
function placeHelpTip() {
  const tip = $("help-tip");
  const list = $("players").getBoundingClientRect();
  const toggle = !memory.get("help-tip-closed") && $("players").querySelector("li:not(.me) > .help-toggle");
  const button = toggle && toggle.getBoundingClientRect();
  tip.hidden = !button || !button.width || button.bottom > list.bottom || button.top < list.top;   // knappen är bortscrollad
  if (tip.hidden) return;
  const step = $("lobby-step").getBoundingClientRect();
  // Knappens mitt och halva storlek. style.css lägger bubblan under knappen, eller till höger på liggande mobil.
  tip.style.setProperty("--x", `${button.left + button.width / 2 - step.left}px`);
  tip.style.setProperty("--y", `${button.top + button.height / 2 - step.top}px`);
  tip.style.setProperty("--half", `${button.width / 2}px`);
}
$("help-tip").querySelector("button").addEventListener("click", () => {
  memory.set("help-tip-closed", true);
  $("help-tip").hidden = true;
  $("players").querySelector("li:not(.me) > .help-toggle")?.focus();   // krysset man stod på försvinner
});

/** Visar för alla utom admin vem som får försprång. Admin ser det på skoknappen. */
function helpedMark() {
  const node = el("span", { className: "helped", title: t("room.helped") });
  node.setAttribute("role", "img");
  node.setAttribute("aria-label", t("room.helped"));
  node.innerHTML = SKATE;
  return node;
}

/** Visar att spelaren är en bot */
function botMark() {
  const node = el("span", { className: "bot-mark", title: t("room.bot") });
  node.setAttribute("role", "img");
  node.setAttribute("aria-label", t("room.bot"));
  node.innerHTML = '<svg width="34" height="31" aria-hidden="true"><use href="#i-bot-color"/></svg>';
  return node;
}

/** Pennan på min egen rad. Hela raden är knappen, så den läses inte upp. */
function editMark() {
  const node = el("span", { className: "edit-mark" });
  node.setAttribute("aria-hidden", "true");
  node.innerHTML = '<svg width="34" height="31"><use href="#i-edit-color"/></svg>';
  return node;
}

/** Språkets namn efter flaggan. Syns inte i lobbyn på liggande mobil, men läses upp. */
const langLabel = (lang) => el("span", { className: "lang-name", textContent: langName(lang) });

/** Flagga utan språkets namn bredvid. Namnet visas som ruta när man håller musen över. */
const flagOnly = (lang) => Object.assign(flag(lang), { title: langName(lang) });

/** Lobbyn ritas om vid varje ändring. En ny bild syns först när den har lästs in, så då blinkar flaggorna.
    Därför används samma bild igen så länge språket är detsamma. `place` är en spelares id eller namnet på platsen. */
const keptFlags = new Map();
function keptFlag(place, lang) {
  const kept = keptFlags.get(place);
  if (kept?.lang === lang) return kept.node;
  const node = flag(lang);
  keptFlags.set(place, { lang, node });
  return node;
}

/**
 * Rumskoden ligger i toppen, och ett tryck på den bjuder in. På liggande mobil finns den bara i lobbyn, ovanför inställningarna.
 * I inställningarna och försprånget gömmer style.css den där. På bred dator ligger den överst i lobbyns högra kolumn.
 */
function placeInvite() {
  const low = sideways.matches && !!code;   // innan rummet är skapat finns inget att dela
  const wide = roomy.matches && !!code;
  const info = wide || (low && !$("lobby-step").hidden) ? $("lobby-info") : null;
  const parent = info ?? document.querySelector("#game > header");
  if ($("invite").parentElement !== parent) info ? parent.prepend($("invite")) : parent.append($("invite"));
}

/** Admin ställer in rummet och eventuellt försprång, sedan väntar alla i lobbyn. Andra ser bara lobbyn. */
function drawLobby(before, state) {
  const { settings } = state;
  const isAdmin = state.admin === state.me.id;
  // På bred dator visas inställningarna och försprånget på samma sida, vilket av stegen man än står på
  const both = roomy.matches && isAdmin && ["settings", "head-start"].includes(step());
  const settingUp = both || (isAdmin && step() === "settings");
  const givingHeadStart = both || (isAdmin && step() === "head-start");
  $("lobby").classList.toggle("both", both);
  if (!before || $("name-form").hidden) screen("lobby");
  $("setup-step").hidden = !settingUp;
  if (!settingUp) hideInfo();
  $("head-start-step").hidden = !givingHeadStart;
  if (givingHeadStart && !both) memory.set("head-start-tip-closed", true);   // då har man hittat dit
  $("head-start-tip").hidden = !settingUp || both || !!settings.headStart || !!memory.get("head-start-tip-closed");
  $("help-where").classList.toggle("off", !settings.headStart);   // syns även när försprång är av, som raderna ovanför
  // Rummet skapas första gången man går till lobbyn. Till dess går knappen bara tillbaka till startsidan.
  document.querySelectorAll("#lobby .go-home").forEach((button) => {
    button.classList.toggle("draft", !!create);
    setLabel(button, create ? t("game.home") : t("room.leave"));
  });
  $("lobby-step").hidden = settingUp || givingHeadStart;
  placeInvite();
  placeShare();
  // Den som byter namn just nu har kvar rubriken Profil
  if ($("name-form").hidden) $("mode-title").textContent = settingUp ? t("room.settings") : givingHeadStart ? t("room.headStart") : t("room.lobby");

  // Steg 1: inställningar
  // Rum från före försprånget saknar de värdena
  const values = { ...settings, winBy: settings.winBy ?? "guesses", headStart: !!settings.headStart, helpY: settings.helpY ?? 1, helpG: settings.helpG ?? 0, botLevel: settings.botLevel ?? "medium", myLang: state.me.lang };
  document.querySelectorAll("#lobby .setting").forEach((row) => {
    const name = row.dataset.setting;
    if (name === "lang") {   // raden är kvar men avstängd när språket är valfritt, så att de andra inte hoppar
      row.classList.toggle("off", settings.langMode !== "same");
      row.querySelector(".pick").disabled = settings.langMode !== "same";
      if (settings.langMode !== "same" && row.nextElementSibling?.matches(".lang-list")) foldLangs();
    }
    if (name === "myLang") row.hidden = settings.langMode !== "free" || state.me.watches || isAhead(state);   // den som bara tittar gissar inte, och servern byter inte språk förrän admin är i lobbyn
    if (name === "myLang" && row.hidden && row.nextElementSibling?.matches(".lang-list")) foldLangs();
    if (name === "botLevel") row.hidden = demo;   // där är spelarna redan låtsas
    const isHelp = name === "helpY" || name === "helpG";
    if (isHelp) row.classList.toggle("off", !settings.headStart);   // syns men är avstängda, så att man ser vad försprång är
    const pick = row.querySelector(".pick");
    if (pick) {
      const lang = values[name];
      // På mobil står rubriken inuti knappen: hela på stående och den korta på liggande, se .pick-label i style.css
      const label = name === "myLang" ? [el("span", { className: "pick-label long", textContent: t("room.yourLang") }), el("span", { className: "pick-label", textContent: t("room.yourLangShort") })] : [];
      pick.replaceChildren(...label, keptFlag(name, lang), langLabel(lang));
      pick.setAttribute("aria-label", `${row.firstChild.textContent}: ${langName(lang)}`);
      return;
    }
    row.querySelectorAll(".choices button").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.value === String(values[name]));
      // Värden kan inte börja spela om de då blir för många. I demon går de som kom sist i stället.
      if (name === "hostPlays" && button.dataset.value === "true") button.disabled = !demo && !settings.hostPlays && state.players.length > MAX_PLAYERS;
      if (!isHelp) return;
      const total = Number(button.dataset.value) + values[name === "helpY" ? "helpG" : "helpY"];
      button.disabled = !settings.headStart || total < 1 || total > HELP_MAX;
    });
  });
  const friends = state.players.filter((p) => p.id !== state.me.id);

  // Steg 2: lobbyn
  // Admin först, sedan jag själv, sedan bottarna, och de andra i den ordning de kom
  const place = (p) => (p.id === state.admin ? 0 : p.id === state.me.id ? 1 : p.bot ? 2 : 3);
  // En värd som bara tittar är inte med i listan
  const ordered = state.players.filter((p) => settings.hostPlays || p.id !== state.admin).sort((a, b) => place(a) - place(b) || a.id - b.id);
  $("players-title").textContent = t("room.players", { n: ordered.length });
  const choosing = isAdmin && settings.headStart;
  // Listan ritas om vid varje ändring, så fokus på en skoknapp måste sättas tillbaka
  const focused = document.activeElement?.closest(".help-toggle")?.dataset.id;
  const botFocused = !!document.activeElement?.closest(".remove-bot, #add-bot");
  const bots = state.players.filter((p) => p.bot);
  const scrolled = $("players").scrollTop;
  $("players").replaceChildren(...ordered.map((p) => {
    const helped = settings.headStart && !choosing && p.helped;
    const notes = [!p.online && t("room.offline")].filter(Boolean);
    const face = p.id === state.admin ? adminFace(avatar(p)) : avatar(p);
    const content = [face, glidingName(p.name), el("small", { textContent: notes.join(", ") })];
    if (settings.langMode === "free") content.splice(1, 0, Object.assign(keptFlag(p.id, p.lang), { title: langName(p.lang) }));
    if (p.bot) content.push(botMark());
    if (p.id === state.me.id) content.push(editMark());
    if (helped) content.push(helpedMark());
    if (p.id !== state.me.id) return el("li", { className: p.bot ? "bot" : p.online ? "" : "away" }, ...content, ...(!isAdmin ? [] : p.bot ? [removeBot(p)] : choosing ? [helpToggle(p)] : []));
    // Min egen rad är en knapp där jag ändrar namn och figur
    const button = el("button", { type: "button", onclick: () => goTo("name") }, ...content);
    button.setAttribute("aria-label", `${[p.name, t("room.you"), ...notes, helped && t("room.helped"), p.id === state.admin && t("room.admin")].filter(Boolean).join(", ")}. ${t("room.rename")}`);
    return el("li", { className: "me" }, button, ...(choosing ? [helpToggle(p)] : []));
  }));
  // Det krävs två för att spela. Värden som tittar är inte med i listan, så den kan vara helt tom.
  if (ordered.length < 2) {
    const text = el("span", { textContent: ordered.length ? t("room.oneMore") : t("room.nobody") });
    // Listan ritas om vid varje ändring. Klockan avgör var texten är, så att den inte börjar om då.
    text.style.animationDelay = `-${performance.now() % 7000}ms`;
    $("players").append(el("li", { className: "nobody" }, text));
  }
  const full = ordered.length >= (settings.hostPlays ? MAX_PLAYERS : MAX_AUDIENCE);
  const canAddBot = isAdmin && !demo && bots.length < MAX_BOTS && !full;
  $("add-bot").hidden = !canAddBot;
  $("add-bot").firstElementChild.textContent = `+ ${t("room.addBot")}`;
  $("players").style.setProperty("--count", $("players").children.length);
  $("players").scrollTop = scrolled;
  stillNames($("players"));
  fadePlayers();
  if (focused) $("players").querySelector(`.help-toggle[data-id="${focused}"]`)?.focus();
  // Knappen man tryckte på kan vara borta. Då får den andra sorten fokus.
  if (botFocused) (canAddBot ? $("add-bot").firstElementChild : $("players").querySelector(".remove-bot"))?.focus({ preventScroll: true });
  const old = before?.phase === "lobby" ? before.settings : settings;
  const languageChanged = old.langMode !== settings.langMode || (settings.langMode === "same" && old.lang !== settings.lang);
  const summary = [
    [languageChanged, ...(settings.langMode === "same" ? [Object.assign(keptFlag("summary", settings.lang), { title: langName(settings.lang) }), langLabel(settings.lang)] : [t("room.sumFree")])],
    [old.rounds !== settings.rounds, t("room.sumRounds", { n: settings.rounds })],
    [old.minutes !== settings.minutes, t("room.sumMinutes", { n: settings.minutes })],
  ];
  summary.push([old.winBy !== settings.winBy, values.winBy === "speed" ? t("room.sumFastest") : t("room.sumFewest")]);
  if (bots.length) summary.push([(old.botLevel ?? "medium") !== values.botLevel, `${t("room.bots")}: ${{ easy: t("room.botEasy"), medium: t("room.botMedium"), hard: t("room.botHard") }[values.botLevel]}`]);
  if (!settings.hostPlays) summary.push([old.hostPlays, t("room.sumWatch")]);
  if (settings.headStart) {
    const chips = el("span", { className: "chips" }, ...["y", "g"].flatMap((mark) => Array.from({ length: values[mark === "y" ? "helpY" : "helpG"] }, () => chip(mark))));
    chips.setAttribute("role", "img");
    setLabel(chips, `${t("room.yellow")}: ${values.helpY}, ${t("room.green")}: ${values.helpG}`);
    summary.push([!old.headStart || old.helpY !== settings.helpY || old.helpG !== settings.helpG, t("room.headStart"), chips]);
  }
  $("summary").replaceChildren(...summary.map(([changed, ...content]) => el("li", { className: changed ? "changed" : "" }, ...content)));
  if (!isAdmin && summary.some(([changed]) => changed)) toast(t("room.changed", { name: settings.hostPlays ? adminName(state) : t("room.host") }));

  const here = friends.filter((p) => p.online).length;
  const onlyBots = !settings.hostPlays && !humanPlays(state);   // servern kräver att minst en människa spelar
  const tooFew = here < (settings.hostPlays ? 1 : 2) || onlyBots;
  $("edit-settings").hidden = $("start-box").hidden = !isAdmin;
  $("start-match").disabled = tooFew;
  hintSoon(isAdmin && tooFew && !settingUp && !givingHeadStart);
  $("start-hint").textContent = !here ? t("room.alone") : here < 2 ? t("room.needTwo") : t("room.needHuman");
  $("lobby-wait").hidden = isAdmin;
  const waitText = sitsOut(state) ? lateText(state) : t("room.waitStart", { name: settings.hostPlays ? adminName(state) : t("room.host") });
  setWaiting($("lobby-wait"), waitText);
  // Den som kom in mitt i en runda väntar inte på admin, så där står texten kvar
  drawWaiter($("lobby-waiter"), adminLook(state), !isAdmin && !sitsOut(state) && waitText);
  placeWait();
  tightenChoices();
  fitPlayers();   // sist, för det som ligger under listan påverkar hur hög den får vara
}

/**
 * Ett val med text på två rader behåller bredden som om texten stod på en, så att det blir tomt på sidorna.
 * Här blir det lika brett som den längsta raden. Ett i taget, för nästa val i raden kan få plats när det förra har blivit smalare.
 */
function tightenChoices() {
  const range = document.createRange();
  for (const button of document.querySelectorAll("#settings .choices button:not(.pick), #head-start .choices button")) {
    button.style.width = button.style.flex = "";
    if (!button.offsetWidth) continue;   // steget visas inte
    range.selectNodeContents(button);
    const lines = [...range.getClientRects()];
    if (new Set(lines.map((line) => Math.round(line.top))).size < 2) continue;
    const { paddingLeft, paddingRight } = getComputedStyle(button);
    button.style.flex = "none";
    button.style.width = `${Math.ceil(Math.max(...lines.map((line) => line.width)) + parseFloat(paddingLeft) + parseFloat(paddingRight)) + 1}px`;
  }
}
addEventListener("resize", tightenChoices);
document.fonts?.ready.then(tightenChoices);   // typsnittet kan komma efter att raderna har mätts

// Plattan där man väntar på admin: bubblan med hela texten visas i 4 sekunder, eller tills man trycker igen eller någon annanstans
let tipTimer;
document.addEventListener("click", (e) => {
  const plate = e.target.closest?.(".wait-plate");
  const show = plate?.nextElementSibling.hidden;
  clearTimeout(tipTimer);
  const hide = () => document.querySelectorAll(".wait-tip").forEach((tip) => { tip.hidden = true; });
  hide();
  if (!show) return;
  plate.nextElementSibling.hidden = false;
  tipTimer = setTimeout(hide, 4000);
});

/** "Väntar på..." läses bara upp, för den runda plattan visar det. Den som kom in mitt i en runda ser texten i stället, i sidfoten eller, på liggande mobil, under inställningarna. */
function placeWait() {
  const parent = sideways.matches ? $("lobby-info") : $("start-box").parentElement;
  if ($("lobby-wait").parentElement !== parent) parent.append($("lobby-wait"));
}

/** Är någon av de andra en människa som är ansluten? Då kan en värd som tittar starta. */
const humanPlays = (state) => state.players.some((p) => !p.bot && p.online && p.id !== state.me.id);

let hintTimer;
/** Bubblan ovanför Starta väntar en sekund, så att den inte blinkar till innan alla hunnit ansluta */
function hintSoon(wanted) {
  if (wanted && (hintTimer || !$("start-hint").hidden)) return;
  clearTimeout(hintTimer);
  hintTimer = undefined;
  $("start-hint").hidden = true;
  if (wanted) hintTimer = setTimeout(() => { hintTimer = undefined; $("start-hint").hidden = false; }, 1000);
}

/**
 * Får inte alla spelare plats slutar listan en bit in på en rad, så att man ser att det finns fler. Annars kan den råka sluta mellan två rader.
 * style.css bestämmer hur hög listan får vara, och raderna är olika höga, så här mäts de.
 */
const LAST_ROW = .7;   // så mycket av den sista raden syns
/** `whole` är så många hela rader som alltid ska synas före den som tonas ut, och `all` hur kort listan är när den alltid visas hel. Får de inte plats scrollar sidan. */
function fitList(list, whole = 0, all = 0) {
  const scrolled = list.scrollTop;
  list.style.maxHeight = list.style.minHeight = "";
  if (list.children.length <= all) {
    if (list.scrollHeight > list.clientHeight) list.style.minHeight = `${list.scrollHeight}px`;
  } else if (list.scrollHeight - list.clientHeight > 2) {
    const start = list.getBoundingClientRect().top - list.scrollTop;
    const rows = [...list.children].map((row) => row.getBoundingClientRect());
    const fits = rows.filter((row) => row.top - start + row.height * LAST_ROW <= list.clientHeight).length;
    const last = rows[Math.min(rows.length, Math.max(fits, whole && whole + 1)) - 1];
    if (last) {
      list.style.maxHeight = list.style.minHeight = `${last.top - start + last.height * LAST_ROW}px`;
      list.style.setProperty("--cut", `${last.height * LAST_ROW}px`);   // bara den sista raden tonas ut
    }
  }
  list.scrollTop = scrolled;
  fadeList(list);
}
/** Listan tonar ut nertill när det finns fler att scrolla fram, och upptill när man har scrollat förbi några */
function fadeList(list) {
  list.classList.toggle("more", list.scrollHeight - list.scrollTop - list.clientHeight > 2);
  list.classList.toggle("above", list.scrollTop > 2);
}

function fitPlayers() {
  // Admin har fler knappar i lobbyn än de andra, så där får en rad mindre plats
  fitList($("players"), desktop.matches ? 0 : view?.admin === view?.me.id ? 2 : 3, 3);   // är man ensam räknas raden om att fler behövs
  fadeList($("summary"));
  placeHelpTip();
}
addEventListener("resize", fitPlayers);
// Sammanfattningen i lobbyn och alternativen i inställningarna scrollar för sig på mobil
for (const list of [$("summary"), $("settings")]) {
  list.addEventListener("scroll", () => fadeList(list), { passive: true });
  new ResizeObserver(() => fadeList(list)).observe(list);
}

/** Poänglistan scrollar för sig, som spelarna i lobbyn. Min egen rad visas i mitten tills man själv har scrollat. */
let scrolledScores = false;
function fitScores() {
  const list = $("scores");
  fitList(list);
  const me = list.querySelector("[data-me]");
  if (!me || scrolledScores || list.scrollHeight - list.clientHeight <= 2) return;
  const [box, row] = [list.getBoundingClientRect(), me.getBoundingClientRect()];
  list.scrollTop += row.top - box.top - (box.height - row.height) / 2;
  fadeList(list);
}
for (const type of ["wheel", "touchmove", "pointerdown", "keydown"]) $("scores").addEventListener(type, () => { scrolledScores = true; }, { passive: true });
$("scores").addEventListener("scroll", () => fadeList($("scores")), { passive: true });
addEventListener("resize", fitScores);

function fadePlayers() {
  fadeList($("players"));
  placeHelpTip();
}
$("players").addEventListener("scroll", fadePlayers, { passive: true });
new ResizeObserver(() => { stillNames($("players")); fadePlayers(); }).observe($("players"));
for (const title of [$("podium-title"), $("standings-title")]) new ResizeObserver(() => fitWinner(title)).observe(title);
document.fonts?.ready.then(() => [$("podium-title"), $("standings-title")].forEach(fitWinner));   // typsnittet kan komma efter att namnet har mätts
for (const list of [$("rivals"), $("scores"), $("podium-steps")]) new ResizeObserver(() => stillNames(list)).observe(list);

$("lobby").addEventListener("click", (e) => {
  const button = e.target.closest(".choices button");
  if (!button) return;
  const name = button.closest(".setting").dataset.setting;
  if (button.classList.contains("pick")) return openWordLang(name, button);
  const raw = button.dataset.value;
  const value = ["rounds", "minutes", "helpY", "helpG"].includes(name) ? Number(raw) : ["hostPlays", "headStart"].includes(name) ? raw === "true" : raw;
  setSetting(name, value);
});
document.querySelectorAll("#lobby .to-lobby").forEach((button) => button.addEventListener("click", () => (create ? create(view.settings) : goTo("lobby"))));
$("edit-head-start").addEventListener("click", () => goTo("head-start"));
$("head-start-tip").querySelector("button").addEventListener("click", () => {
  memory.set("head-start-tip-closed", true);
  $("head-start-tip").hidden = true;
  $("edit-head-start").focus();   // krysset man stod på försvinner
});
$("head-start-settings").addEventListener("click", () => goTo("settings"));
$("edit-settings").addEventListener("click", () => goTo("settings"));
$("start-match").addEventListener("click", () => send({ type: "start" }));
for (const id of ["room-code", "share-room"]) $(id).addEventListener("click", () =>
  openShare({ title: t("room.share"), ...roomShare() }));
let copyTimer;
for (const id of ["copy-link", "share-copy"]) $(id).addEventListener("click", async () => {
  // Svaret visas på knappen, eftersom meddelanden hamnar bakom dialogen
  try {
    await copy(shareLink());
    drawCopy("room.linkCopied", "room.linkCopied");
  } catch { drawCopy("message.shareFail", "room.copyFailShort"); }
  clearTimeout(copyTimer);     // ett nytt tryck börjar om tiden
  copyTimer = setTimeout(() => drawCopy("room.copyLink", "room.copyShort"), 5000);
});
$("share-close").addEventListener("click", (e) => e.currentTarget.closest("dialog").close());

// ---------- Match ----------

/** Bokstäver på rätt plats som jag fått från start */
const given = (state) => state.me.hint?.green ?? "";

/** Raden man skriver på, med hjälpen man fått */
function startRow(state) {
  const { done, marks } = mine(state);
  if (!done && !spectates(state)) drawRow(marks.length, current, undefined, given(state));
  setActiveRow(done ? null : marks.length);
}

/** När den som kom in sent får vara med */
const lateText = (state) => (state.round < state.settings.rounds ? t("room.late") : t("room.lateLast"));

function drawRound(state) {
  current = "";
  sending = false;
  for (const id of ["share-dialog", "account-drawer", "profile-drawer"]) $(id).close();   // de två sista kan ligga över namnsidan
  screen("play");
  const watches = spectates(state);
  $("watch").hidden = $("watch-status").hidden = $("watch-footer").hidden = !watches;
  $("board").hidden = $("rivals").hidden = watches;
  $("watch-late").hidden = !isLate(state);
  $("watch-late").textContent = lateText(state);
  $("watch").replaceChildren();
  $("watch-more").hidden = true;
  watchFrom = watchStart(state);
  if (watches) $("keyboard").hidden = $("waiting").hidden = true;
  $("mode-title").textContent = t("room.round", { n: state.round, max: state.settings.rounds });
  drawBoard(state.me.maxGuesses, state.settings.length);
  const { marks } = mine(state);
  marks.forEach((row, r) => drawRow(r, state.me.guesses[r], row));
  tick();                      // före startRow, så att markören inte syns under nedräkningen
  startRow(state);
  drawKeyboard(state.me.keyboard);
  colorKeys({ guesses: state.me.guesses, marks, hint: state.me.hint });
}

/** Tänder min senaste gissning, om det har kommit en */
async function drawGuess(before, state) {
  const [r, me] = [mine(before).marks.length, mine(state)];
  if (me.marks.length <= r) return;
  const id = visit;
  current = "";
  // Fler än en kan ha kommit om anslutningen varit borta
  for (let i = r; i < me.marks.length - 1; i++) drawRow(i, state.me.guesses[i], me.marks[i]);
  const last = me.marks.length - 1;
  await revealRow(last, state.me.guesses[last], me.marks[last]);
  if (id !== visit) return;
  sending = false;
  startRow(state);
  colorKeys({ guesses: state.me.guesses, marks: me.marks, hint: state.me.hint });
  if (me.won) await party();
  else if (state.phase !== "playing") await wait(900);
}

/** Tangentbordet, eller varför man väntar */
function drawTurn(state) {
  const me = mine(state);
  $("keyboard").hidden = me.done;
  $("waiting").hidden = !me.done;
  if (demo) {                  // när man är klar byts ögat mot spolknappen
    $("peek").hidden = me.done;
    $("skip").hidden = !me.done;
  }
  if (me.done) $("waiting").textContent = me.won ? t("room.solvedWait") : t("room.lostWait");
}

function mini(player) {
  const box = el("div", { className: "mini" });
  for (let r = 0; r < player.maxGuesses; r++) {
    const marks = player.marks[r] ?? " ".repeat(view.settings.length);
    box.append(el("div", {}, ...[...marks].map((mark) => el("i", { className: mark.trim() }))));
  }
  box.setAttribute("aria-hidden", "true");
  return box;
}

// ---------- Titta: värden, och den som kom in sent ----------

/** Hur nära ordet någon är: den bästa raden, där rätt plats väger mest. Klarat på få gissningar är bäst. */
function closeness(player) {
  if (player.won) return 1000 - player.marks.length;
  const score = (row) => [...row].reduce((sum, mark) => sum + (mark === "g" ? 10 : mark === "y" ? 1 : 0), 0);
  // Den som gissat utan träff är ändå före den som inte har börjat
  return player.marks.length ? 0.5 + Math.max(...player.marks.map(score)) : 0;
}

/** Den som kommit längst först */
const byCloseness = (a, b) => closeness(b) - closeness(a) || a.marks.length - b.marks.length || a.id - b.id;

/** Så många bräden får plats i vyn. Resten räknas bara. */
const WATCH_MAX = 10;
let watchFrom = 0;             // hur många bräden före de som visas

/** När de 10 första har klarat ordet är det dags för nästa 10, och så vidare */
function watchStart(state) {
  const players = state.players.filter((p) => p.inRound);
  const groups = Math.floor(players.filter((p) => p.won).length / WATCH_MAX);
  return Math.min(groups, Math.max(0, Math.ceil(players.length / WATCH_MAX) - 1)) * WATCH_MAX;
}

/** Den som har slut på gissningar kan inte klättra mer, och hamnar efter dem som fortfarande spelar */
const isOut = (p) => p.done && !p.won;

/** De 10 bräden som är aktuella, med den som kommit längst först */
function drawWatch(state) {
  const box = $("watch");
  const players = state.players.filter((p) => p.inRound).sort((a, b) => isOut(a) - isOut(b) || byCloseness(a, b));
  const group = players.slice(watchFrom, watchFrom + WATCH_MAX);
  const before = new Map([...box.children].map((card) => [card.dataset.id, card.getBoundingClientRect()]));
  box.replaceChildren(...group.map((p) => {
    const card = el("figure", { className: `card ${p.won ? "solved" : ""} ${p.online ? "" : "away"}` },
      el("figcaption", {}, avatar(p), el("span", { textContent: p.name })), mini(p));
    card.dataset.id = p.id;
    card.setAttribute("aria-label", `${p.name}, ${p.marks.length}/${p.maxGuesses}`);
    return card;
  }));
  $("watch-status").textContent = t("room.progress", { n: players.filter((p) => p.won).length, total: players.length });
  const more = players.length - WATCH_MAX;
  $("watch-more").hidden = more <= 0;
  $("watch-more").textContent = more <= 0 ? "" : !watchFrom ? t("room.more", { n: more })
    : t("room.range", { from: watchFrom + 1, to: watchFrom + group.length, total: players.length });
  fitWatch();
  if (calm.matches) return;
  // Låt korten glida till sin nya plats
  for (const card of box.children) {
    const [old, now] = [before.get(card.dataset.id), card.getBoundingClientRect()];
    if (!old || (old.x === now.x && old.y === now.y)) continue;
    card.animate([{ transform: `translate(${old.x - now.x}px, ${old.y - now.y}px)` }, { transform: "none" }], { duration: 500, easing: "ease-in-out" });
  }
}

/** Väljer antal rader så att rutorna blir så stora som möjligt, och fördelar brädena jämnt: 5 + 5, eller 4 + 3 */
function fitWatch() {
  const box = $("watch");
  const count = box.children.length;
  if (box.hidden || !count) return;
  // Mellanrum, kortets luft på sidorna, höjden på kortets luft och namn, och luft ovanför sidfoten. Lägre på liggande mobil, se .card i style.css.
  const low = matchMedia("(max-height: 500px) and (orientation: landscape)").matches;
  const [GAP, PAD, HEAD, FOOT] = low ? [8, 16, 38, 12] : [12, 24, 62, 22];
  const width = box.clientWidth;
  const height = innerHeight - box.getBoundingClientRect().top - scrollY - FOOT - $("watch-footer").offsetHeight - (low ? 0 : document.querySelector("#game > header").offsetHeight) - ($("watch-more").hidden ? 0 : $("watch-more").offsetHeight + 12);
  const rowsPerBoard = Math.max(...shown.players.map((p) => p.maxGuesses));
  let best = { cell: 0, rows: count };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const cell = Math.min(
      ((width - GAP * (columns - 1)) / columns - PAD) / (shown.settings.length * 1.15),
      ((height - GAP * (rows - 1)) / rows - HEAD) / (rowsPerBoard * 1.15),
    );
    if (cell > best.cell) best = { cell, rows };
  }
  box.style.setProperty("--cell", `${Math.max(7, Math.min(90, best.cell))}px`);
  // Varje bräde tar två spalter, så att en kortare rad kan börja en halv plats in och stå i mitten
  const { rows } = best;
  const columns = Math.ceil(count / rows);
  box.style.gridTemplateColumns = `repeat(${columns * 2}, auto)`;
  let next = 0;
  for (let row = 0; row < rows; row++) {
    const inRow = Math.floor(count / rows) + (row < count % rows ? 1 : 0);
    for (let i = 0; i < inRow; i++) box.children[next++].style.gridArea = `${row + 1} / ${columns - inRow + 1 + i * 2} / auto / span 2`;
  }
}
addEventListener("resize", () => shown && spectates(shown) && fitWatch());

const phone = matchMedia("(max-width: 599px), (max-height: 500px) and (orientation: landscape)");
const sideways = matchMedia("(max-height: 500px) and (orientation: landscape)");
/** Dator, samma villkor som i style.css */
const desktop = matchMedia("(min-width: 600px) and (min-height: 501px)");
desktop.addEventListener("change", foldLangs);
/** Bred dator, samma villkor som i style.css */
const roomy = matchMedia("(min-width: 960px) and (min-height: 501px)");
/** Så många motståndare syns på mobil medan man spelar. I liggande läge står två på var sida om brädet. */
const phoneRivals = () => sideways.matches ? 4 : 3;

/** Motståndarnas bräden. På mobil bara de som kommit längst. */
function drawRivals(state) {
  let rivals = state.players.filter((p) => p.inRound && p.id !== state.me.id);
  if (phone.matches) rivals = rivals.sort(byCloseness).slice(0, phoneRivals());
  $("rivals").replaceChildren(...rivals.map((p) => {
    const box = el("figure", { className: `rival ${p.won ? "solved" : ""} ${p.online ? "" : "away"}` }, mini(p), el("figcaption", {}, avatar(p), glidingName(p.name)));
    box.setAttribute("aria-label", `${p.name}, ${p.marks.length}/${p.maxGuesses}`);
    return box;
  }));
  stillNames($("rivals"));
}
for (const query of [phone, sideways]) query.addEventListener("change", () => shown && drawRivals(shown));
sideways.addEventListener("change", placeInvite);
sideways.addEventListener("change", placeWait);
roomy.addEventListener("change", () => view && inLobby(view) && drawLobby(view, view));

export function press(key) {
  if (shown?.phase !== "playing" || drawing || sending || now() < shown.startsAt) return;
  const me = mine(shown);
  if (!me.inRound || me.done) return;
  const { length } = shown.settings;
  if (key === "Enter") {
    if (current.length < length) {
      toast(t("message.short"));
      return shakeRow(me.marks.length);
    }
    sending = send({ type: "guess", word: current, round: shown.round });
    return;
  }
  if (key === "Backspace") current = current.slice(0, -1);
  else current = typeLetter(current, key, shown.me, length);
  drawRow(me.marks.length, current, undefined, given(shown));
}

// Ögat i demon säger vad ordet är
$("peek").addEventListener("click", () => {
  $("peek").blur();            // annars trycker Enter på ögat i stället för att gissa
  const word = socket?.words?.()[shown?.me.lang]?.word;
  if (word) toast(t("demo.word", { word }));
});
$("skip").addEventListener("click", () => send({ type: "skip" }));

/** Så länge är klockan stor ovanför brädet i slutet av rundan */
const FINAL_SECONDS = 15;

function tick() {
  const inMatch = shown?.phase === "playing" && !inLobby(shown);
  const before = inMatch ? shown.startsAt - now() : 0;
  const started = !$("count").hidden && before <= 0;
  $("count").hidden = before <= 0;
  if (!inMatch) return;
  if (started && mine(shown).inRound) startRow(shown);   // nu ska markören synas
  if (before > 0) {
    const text = String(Math.min(3, Math.ceil(before / 1000)));
    if ($("count").textContent !== text) $("count").replaceChildren(el("span", { textContent: text }));   // en ny ruta per siffra, se #count span i style.css
  }
  const { inRound, done } = mine(shown);
  $("skip").disabled = before > 0 || shown.me.endsAt - now() <= 5000;
  const left = Math.max(0, Math.min(shown.me.endsAt - now(), shown.settings.minutes * 60_000));
  const seconds = Math.ceil(left / 1000);
  $("timer").hidden = !inRound && !spectates(shown);
  $("timer").textContent = $("final-timer").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  $("timer").classList.toggle("low", seconds <= 20);
  // Den som redan är klar behöver ingen varning, utom i demon, där man kan ha spolat hit
  for (const id of ["timer", "final-timer"]) $(id).classList.toggle("alarm", seconds <= 10 && (demo || spectates(shown) || !done));
  // På slutet tar klockan motståndarnas plats, se .final i style.css. Finns inga motståndare ligger den kvar.
  $("game").classList.toggle("final", seconds <= FINAL_SECONDS && inRound && !$("rivals").hidden && $("rivals").childElementCount > 0);
}
setInterval(tick, 200);

// ---------- Resultat ----------

let scoring = 0;               // räknas upp när en poängräkning börjar eller avbryts
let counting = false;          // poängen räknas just nu
let presenting = false;        // från att matchen är slut tills prispallen är stängd

/** Alla som spelar, med plats. Lika poäng ger samma plats: 1, 1, 3. */
function ranking(state, scoreOf) {
  // Bara de som spelade rundan, alltså inte den som kom in mitt i den eller en värd som tittar
  const players = state.players.filter((p) => p.inRound).sort((a, b) => scoreOf(b) - scoreOf(a) || a.id - b.id);
  return players.map((p) => ({ p, score: scoreOf(p), place: 1 + players.filter((other) => scoreOf(other) > scoreOf(p)).length }));
}
const total = (p) => p.score;
/** Poängen före den här rundan */
const previous = (p) => p.score - p.points;

/**
 * Efter matchen har alla Till lobbyn i sidfoten, och man lämnar rummet därifrån. Mellan rundorna har admin soffan och nästa runda där,
 * och de andra ser vem man väntar på. Det är en rund platta, se drawWaiter i ui.js.
 */
function placeStandingsButtons(state) {
  const finished = state.phase === "finished";
  const isAdmin = state.admin === state.me.id;
  $("standings-abort").hidden = !isAdmin || finished;
}

/** `count` räknar upp poängen från förra rundan och låter raderna byta plats */
function drawStandings(state, count = false) {
  screen("standings");
  $("count").hidden = true;
  const finished = state.phase === "finished";
  const isAdmin = state.admin === state.me.id;

  $("mode-title").textContent = t("room.round", { n: state.round, max: state.settings.rounds });
  const answers = Object.entries(state.answers);
  $("standings-words").replaceChildren(...(state.settings.langMode === "free"
    ? answers.map(([lang, word]) => el("span", {}, Object.assign(flagOnly(lang), { alt: langName(lang) }), ...answerTiles(lang, word)))
    : answers.length ? [el("em", { textContent: t("room.wordWas") }), " ", ...answerTiles(...answers[0])] : []));

  placeStandingsButtons(state);
  $("continue").hidden = !isAdmin && !finished;   // till lobbyn kan alla gå
  const last = state.round === state.settings.rounds - 1;
  $("continue").querySelector(".full").textContent = finished ? t("room.again") : last ? t("room.last") : t("room.next");
  $("continue").querySelector(".short").textContent = last ? t("room.lastShort") : t("account.next");
  // Till lobbyn har lampor och pilar, som i inställningarna, och nästa runda en målflagga, som Starta. Se style.css.
  $("continue").classList.toggle("sofa-button", finished);
  $("continue").classList.toggle("flag-button", !finished);
  const onlyBots = isAdmin && !finished && state.me.watches && !demo && !humanPlays(state);
  $("continue").disabled = onlyBots;
  $("standings-wait").hidden = finished || (isAdmin && !onlyBots);
  $("standings-wait").classList.toggle("in-footer", !isAdmin);   // i sidfoten på dator och stående mobil, där admin har sin runda knapp
  const waitText = onlyBots ? t("room.needHuman") : state.settings.hostPlays ? t("room.waitNext", { name: adminName(state) }) : t("room.waitHost");
  setWaiting($("standings-wait"), waitText);
  drawWaiter($("standings-waiter"), adminLook(state), !isAdmin && !finished && waitText);

  if (count) scrolledScores = false;   // en ny runda är slut
  if (count) void present(state);
  else if (!counting) drawScores(state);   // annars ritas det senaste läget när räkningen är klar
}

/** "Runda 1 av 3". Står i sidfoten på dator, och här på mobil. På liggande mobil står första ordet på en egen rad. */
function drawRoundTitle(state) {
  const [word, ...rest] = t("room.round", { n: state.round, max: state.settings.rounds }).split(" ");
  $("standings-title").replaceChildren(el("span", { className: "round-word", textContent: `${word} ` }), rest.join(" "));
  $("standings-title").classList.add("round");
}

/** Rubriken efter matchen, på resultatet och prispallen, som delar att lägga i den */
function winnerTitle(state) {
  const ranked = ranking(state, total);
  const winners = ranked.filter(({ score, place }) => place === 1 && score > 0);
  return ranked.length <= 1 ? [t("room.over")]
    : winners.length !== 1 ? [t("room.draw")]
    : winners[0].p.id === state.me.id ? [t("room.youWon")] : wonBy(winners[0].p.name);
}

/** Det krävs två spelare, och att någon fick poäng */
function hasPodium(state) {
  const ranked = ranking(state, total);
  return ranked.length > 1 && ranked.some(({ score }) => score > 0);
}

/** Efter matchen kommer sidfotens knappar först när prispallen har öppnats, eller när det är klart att den inte visas */
const drawFooter = () => $("standings-footer").classList.toggle("waiting", presenting && !$("podium").open);

/** Rubriken och listan som de ska se ut till slut. Prispallen berättar vem som vann, så rubriken väntar tills den är stängd. */
function drawScores(state) {
  drawFooter();
  if (state.phase !== "finished" || presenting) drawRoundTitle(state);
  else {
    $("standings-title").classList.remove("round");
    // Rubriken visar prispallen igen
    $("standings-title").replaceChildren(...(hasPodium(state)
      ? [el("button", { type: "button", onclick: () => { presenting = showPodium(shown); } }, ...winnerTitle(state))]
      : winnerTitle(state)));
    fitWinner($("standings-title"));
  }
  fillScores(state, ranking(state, total));
}

function fillScores(state, ranked) {
  $("scores").classList.toggle("many", ranked.length > 9);   // plats för två siffror
  const scrolled = $("scores").scrollTop;
  $("scores").replaceChildren(...ranked.map((entry) => scoreRow(state, entry)));
  $("standings").style.setProperty("--count", ranked.length);   // luften ovanför rubriken beror på hur många de är
  $("scores").scrollTop = scrolled;
  stillNames($("scores"));
  fitScores();
}

function scoreRow(state, entry) {
  const { p } = entry;
  const free = state.settings.langMode === "free";
  const row = el("li", {},
    el("i", { className: "place" }),
    avatar(p),
    mini(p),
    el("div", { className: "who" }, glidingName(p.name), ...(free ? [flagOnly(p.lang)] : [])),
    el("span", { textContent: `+${p.points}` }),
    el("strong", { textContent: entry.score }));
  const how = p.won ? t("room.solvedIn", { n: p.marks.length }) : t("room.notSolved");
  const { place } = ranking(state, total).find((other) => other.p === p);
  row.setAttribute("aria-label", `${place}. ${p.name}${free ? `, ${langName(p.lang)}` : ""}, ${how}, ${t("room.points", { n: p.score })}`);
  row.dataset.id = p.id;
  if (p.id === state.me.id) row.dataset.me = "";   // ram runt min egen rad. Inte en klass, för setPlace skriver över dem.
  setPlace(row, entry);
  return row;
}

/** Siffran och medaljfärgen. Den som har 0 poäng får ingen medalj. */
function setPlace(row, { place, score }) {
  row.className = score > 0 ? ["", "top", "silver", "bronze"][place] ?? "" : "";
  row.querySelector(".place").textContent = place;
}

/** Direkt efter en runda: räkna poängen, och efter matchen visas prispallen en stund senare */
async function present(state) {
  const run = ++scoring;
  const stopped = () => run !== scoring;
  presenting = state.phase === "finished";
  drawFooter();
  const counts = !calm.matches && state.players.some((p) => p.points > 0);
  if (counts) {
    counting = true;
    await countScores(state, stopped);
    if (stopped()) return;
    counting = false;
  }
  drawScores(shown);           // det senaste, om något har ändrats under tiden
  if (state.phase !== "finished") return;
  await wait(counts ? 500 : 2000);   // räknas inget upp behövs tid att läsa listan
  if (stopped()) return;
  memory.set("podium", state.startsAt);   // sista rundans start skiljer matcherna åt
  presenting = showPodium(shown);
  if (!presenting) drawScores(shown);
}

/** Har man sett vem som vann matchen? Knappen på prispallen kommer när ettan står där. */
const winnerSeen = () => !presenting || ($("podium").open && !$("podium-close").classList.contains("waiting"));

let crowning;                  // väntar in ettan, innan knappen visas
/** De tre bästa, med ettan i mitten. Ger false om den inte visas: om man är ensam eller om ingen fick poäng. */
function showPodium(state) {
  if (!hasPodium(state)) return false;
  const ranked = ranking(state, total);
  // Trean får stå där även med 0 poäng, men bara om hen är ensam på platsen
  const thirds = ranked.filter(({ place }) => place === 3).length;
  const best = ranked.filter(({ score, place }) => (place === 3 ? thirds === 1 : score > 0)).slice(0, 3);
  // En i taget, sämst först, och en längre paus före ettan. Rubriken kommer samtidigt som ettan.
  const waits = [[400], [2000, 400], [3200, 1600, 400]][best.length - 1];
  $("podium").style.setProperty("--winner", `${waits[0]}ms`);
  $("podium-title").replaceChildren(el("span", {}, ...winnerTitle(state)));
  const steps = best.map(({ p, score, place }, i) => {
    const step = podiumStep(avatar(p), p.name, score, place);
    step.style.setProperty("--wait", `${waits[i]}ms`);
    return step;
  });
  const [first, second, third] = steps;
  // Är de bara två håller en tom plats ettan kvar i mitten
  $("podium-steps").replaceChildren(...(second ? [second, first, third ?? el("div", { className: "step" })] : [first]));
  if (!calm.matches) throwConfetti(waits[0]);
  $("podium-close").classList.toggle("waiting", !calm.matches);   // innan den öppnas, annars syns sidfoten glida ut först
  $("podium").showModal();
  drawFooter();                // bakom dialogen, så att knapparna är på plats när den stängs
  // Knappen kommer först när ettan står på pallen
  clearTimeout(crowning);
  crowning = setTimeout(() => {
    $("podium-close").classList.remove("waiting");
    $("podium-close").focus({ preventScroll: true });
  }, calm.matches ? 0 : waits[0] + 600);
  return true;
}

const CONFETTI = ["--amber", "--green", "--pink", "--sky", "--light"];
/** Mest i början, precis när ettan dyker upp efter `wait` ms */
function throwConfetti(wait) {
  $("confetti").replaceChildren(...Array.from({ length: 220 }, (_, i) => {
    const piece = el("i");
    const { style } = piece;
    style.left = `${Math.random() * 100}%`;
    style.background = `var(${CONFETTI[i % CONFETTI.length]})`;
    style.animationDuration = `${2.4 + Math.random() * 2}s`;
    style.animationDelay = `${wait + Math.random() ** 2 * 3000}ms`;
    style.setProperty("--drift", `${Math.random() * 160 - 80}px`);
    style.setProperty("--spin", `${Math.random() * 1400 - 700}deg`);
    return piece;
  }));
}
$("podium-close").addEventListener("click", () => $("podium").close());
/** En smäll med konfetti från punkten man tryckte på: utåt och uppåt, sedan faller den */
function burst(x, y) {
  if (calm.matches || $("confetti").children.length > 700) return;   // så att det inte hackar
  for (let i = 0; i < 40; i++) {
    const piece = el("i", { className: "burst" });
    piece.style.background = `var(${CONFETTI[i % CONFETTI.length]})`;
    $("confetti").append(piece);
    const angle = Math.random() * 2 * Math.PI;
    const reach = 50 + Math.random() * 130;
    const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach - 60];
    const spin = Math.random() * 1000 - 500;
    piece.animate([
      { transform: `translate(${x}px, ${y}px) scale(.4)`, easing: "cubic-bezier(.1, .7, .3, 1)" },
      { transform: `translate(${x + dx}px, ${y + dy}px) rotate(${spin / 2}deg)`, opacity: 1, offset: .35, easing: "cubic-bezier(.5, 0, .9, .6)" },
      { transform: `translate(${x + dx * 1.4}px, ${y + dy + 380}px) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: 1300 + Math.random() * 700, fill: "both" }).onfinish = () => piece.remove();
  }
}
// Ett tryck utanför stänger inte, för hela skärmen ger konfetti
$("podium").addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) burst(e.clientX, e.clientY); });
$("podium").addEventListener("close", () => {
  presenting = false;
  clearTimeout(crowning);
  $("confetti").replaceChildren();
  if (shown?.phase === "finished" && !$("standings").hidden) drawScores(shown);   // nu får rubriken säga vem som vann
});

/** Listan börjar som efter förra rundan. Sedan räknas poängen upp, och raderna glider till sina nya platser. */
async function countScores(state, stopped) {
  // Rubriken får inte avslöja vinnaren i förväg
  drawRoundTitle(state);
  const start = ranking(state, previous);
  fillScores(state, start);
  const list = $("scores");
  const rows = new Map([...list.children].map((row) => [Number(row.dataset.id), row]));
  // I första rundan har ingen någon plats än
  if (start.every(({ score }) => score === 0)) for (const row of rows.values()) row.querySelector(".place").textContent = "";
  await wait(900);

  const COUNT = 1100;
  const from = performance.now();
  for (let done = 0; done < 1 && !stopped();) {
    await wait(30);
    if (stopped()) return;
    done = Math.min(1, (performance.now() - from) / COUNT);
    const eased = 1 - (1 - done) ** 3;
    for (const { p, score } of start) rows.get(p.id).lastChild.textContent = Math.round(score + p.points * eased);
  }
  await wait(350);
  if (stopped()) return;

  const old = new Map([...rows].map(([id, row]) => [id, row.getBoundingClientRect().top]));
  const end = ranking(state, total);
  for (const entry of end) {
    const row = rows.get(entry.p.id);
    setPlace(row, entry);
    list.append(row);
  }
  for (const [id, row] of rows) {
    const move = old.get(id) - row.getBoundingClientRect().top;
    if (!move) continue;
    row.classList.toggle("rising", move > 0);   // den som går om glider ovanpå de andra
    row.animate([{ transform: `translateY(${move}px)` }, { transform: "none" }], { duration: 800, easing: "cubic-bezier(.3, 0, .2, 1)" });
  }
  await wait(850);
}
$("continue").addEventListener("click", () => (shown.phase === "finished" ? leaveResults() : send({ type: "start" })));
