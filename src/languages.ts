export type Lang = "sv" | "en" | "no" | "fr" | "es";

interface Language {
  /** Tangentbordets rader. Bara dessa bokstäver är tillåtna. */
  keyboard: string[];
  /** Varianter som räknas som en annan bokstav. Alltid per språk, se docs/features.md. */
  replace: Record<string, string>;
}

export const languages: Record<Lang, Language> = {
  sv: { keyboard: ["QWERTYUIOPÅ", "ASDFGHJKLÖÄ", "ZXCVBNM"], replace: { É: "E" } },
  en: { keyboard: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"], replace: {} },
  no: {
    keyboard: ["QWERTYUIOPÅ", "ASDFGHJKLØÆ", "ZXCVBNM"],
    replace: { É: "E", È: "E", Ê: "E", Ó: "O", Ò: "O", Ô: "O", À: "A", Ü: "U", Ä: "Æ", Ö: "Ø" },
  },
  fr: {
    keyboard: ["AZERTYUIOP", "QSDFGHJKLM", "WXCVBN"],
    replace: {
      À: "A", Â: "A", Ä: "A", Ç: "C", É: "E", È: "E", Ê: "E", Ë: "E", Î: "I", Ï: "I",
      Ô: "O", Ö: "O", Ù: "U", Û: "U", Ü: "U", Ÿ: "Y", Œ: "OE", Æ: "AE",
    },
  },
  es: {
    keyboard: ["QWERTYUIOP", "ASDFGHJKLÑ", "ZXCVBNM"],
    replace: { Á: "A", É: "E", Í: "I", Ó: "O", Ú: "U", Ü: "U" },
  },
};

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && Object.hasOwn(languages, value);
}

export function normalize(word: string, lang: Lang): string {
  const { replace } = languages[lang];
  return Array.from(word.normalize("NFC").toUpperCase(), (c) => replace[c] ?? c).join("");
}
