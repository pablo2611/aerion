/* Spanish source text is the key. The language is fixed before the app loads,
   so t() is synchronous and safe in module-level data; switching reloads. */
export const LANGUAGES = [
  { id: "es", name: "Español", speech: "es-ES" },
  { id: "en", name: "English", speech: "en-US" },
  { id: "pt", name: "Português", speech: "pt-BR" },
  { id: "fr", name: "Français", speech: "fr-FR" },
  { id: "de", name: "Deutsch", speech: "de-DE" },
] as const;
export type Lang = (typeof LANGUAGES)[number]["id"];
const KEY = "aerion:lang";
const valid = (value?: string | null) => LANGUAGES.find((item) => item.id === value?.slice(0, 2).toLowerCase())?.id;

function detect(): Lang {
  if (typeof window === "undefined") return "es";
  const fromUrl = valid(new URLSearchParams(window.location.search).get("lang"));
  if (fromUrl) return fromUrl;
  try { const saved = valid(window.localStorage.getItem(KEY)); if (saved) return saved; } catch { /* private mode */ }
  for (const candidate of navigator.languages ?? [navigator.language]) { const found = valid(candidate); if (found) return found; }
  return "en";
}

export const lang: Lang = detect();
export const speechLang = LANGUAGES.find((item) => item.id === lang)!.speech;
let words: Record<string, string> = {};

export async function loadLanguage() {
  const loaders: Record<string, () => Promise<{ default: Record<string, string> }>> = {
    en: () => import("./locales/en.json"), pt: () => import("./locales/pt.json"), fr: () => import("./locales/fr.json"),
    de: () => import("./locales/de.json"),
  };
  try { if (loaders[lang]) words = (await loaders[lang]()).default; } catch { /* offline: Spanish source text */ }
  document.documentElement.lang = lang;
}

export function t(text: string, values?: Record<string, string | number>) {
  let out = words[text] ?? text;
  if (values) for (const key in values) out = out.replaceAll(`{${key}}`, String(values[key]));
  return out;
}

export function changeLanguage(next: Lang) {
  try { window.localStorage.setItem(KEY, next); } catch { /* the URL still carries it */ }
  const url = new URL(window.location.href);
  url.searchParams.set("lang", next);
  window.location.assign(url);
  if (url.hash) window.location.reload();
}

export const formatNumber = (value: number, dec = 0) => {
  const [whole, fraction] = value.toFixed(dec).split(".");
  const [group, point] = lang === "en" ? [",", "."] : lang === "fr" ? ["\u202f", ","] : [".", ","];
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, group) + (fraction ? point + fraction : "");
};
