// Språk, adresser och regler som är gemensamma. Läses av både webbläsaren och servern (src/pages.ts), så inget här får kräva en webbläsare.
//
// Språket står först i alla adresser: /sv, /en/profile, /sv/K7PX. Se docs/features.md.

export const LANGS = ["sv", "en", "no", "fr", "es"];
/** Alla vyer utom rummen, som har sin kod som adress. En ny vy läggs till här och i app.js. */
export const VIEWS = ["/", "/daily", "/random", "/create", "/demo", "/join", "/language", "/about", "/share", "/profile", "/profile/change", "/account", "/account/signup", "/account/login", "/account/change-pin", "/account/delete"];
/** Namn i demon: ditt första, och låtsasspelarnas. Fungerar på alla språk, så de översätts inte. */
export const DEMO_NAMES = ["Alma", "Bruno", "Clara", "Diego", "Elsa", "Felix", "Greta", "Hugo", "Ines", "Jonas", "Kim", "Leo", "Maja", "Nils", "Olivia", "Pablo", "Rosa", "Sam", "Tilde", "Viktor", "Wilma", "Yasmin", "Zoé", "Åke"];
/** Landskoder som folk ofta skriver i stället för språkkoden */
const ALIASES = { se: "sv", gb: "en", us: "en", nb: "no", nn: "no", mx: "es" };
/** Språket när adressen saknar språk, eller har ett vi inte har */
export const FALLBACK = "en";
export const LOCALES = { sv: "sv_SE", en: "en_GB", no: "nb_NO", fr: "fr_FR", es: "es_ES" };

/** Rumskoden i en adress eller ett textfält, annars null. Samma tecken som i src/rooms.ts. */
export const codeFrom = (text) => text.trim().toUpperCase().match(/^[A-HJKMNP-Z2-9]{4}$/)?.[0] ?? null;

/**
 * Tar bort tecken som inte får finnas i ett namn som andra ser. Kvar blir bokstäver (även å, é, ñ och
 * liknande), siffror, mellanslag och ! ? & ( ) - .
 */
export const nameChars = (text) => text.normalize("NFC").replace(/\s/g, " ").replace(/[^A-Za-zÀ-ÖØ-öø-ž0-9 !?&().-]/g, "");
/** Minst två bokstäver, så att namnet går att läsa. Ü och andra bokstäver från nameChars räknas. */
export const isName = (name) => (name.match(/[A-Za-zÀ-ÖØ-öø-ž]/g) ?? []).length >= 2;

/**
 * "/en/daily" -> { prefix: "en", lang: "en", path: "/daily" }, "/de" -> { prefix: "de", lang: null, path: "/" }.
 * `prefix` är det som står i adressen och `lang` språket det betyder. En rumskod blir alltid versaler.
 */
export function splitPath(pathname) {
  const [, prefix = null, rest] = pathname.match(/^(?:\/([a-z]{2})(?=\/|$))?(.*?)\/*$/i);
  const code = prefix?.toLowerCase();
  const lang = ALIASES[code] ?? code;
  const room = codeFrom(rest.slice(1));
  return { prefix, lang: LANGS.includes(lang) ? lang : null, path: room ? `/${room}` : rest || "/" };
}

/** Webbläsarens språk, till exempel "nb-NO" -> "no". Har vi det inte blir det engelska. */
export const langFrom = (tag) => splitPath(`/${tag.split("-")[0]}`).lang ?? FALLBACK;

export const isPage = (path) => VIEWS.includes(path) || codeFrom(path.slice(1)) !== null;

/** Vad en delad länk gäller: ett rum eller hela spelet */
export const shareKind = (path) => (codeFrom(path.slice(1)) ? "room" : "game");
/** Koden i en delad länk, ?s=3fa9c1. Den som delar utloggad har "-". Null om länken inte är delad. */
export const shareFrom = (search) => new URLSearchParams(search).get("s")?.match(/^(?:[0-9a-f]{6}|-)$/)?.[0] ?? null;

/** ("sv", "/daily") -> "/sv/daily" */
export const withLang = (lang, path) => `/${lang}${path === "/" ? "" : path}`;
