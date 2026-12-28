import { CALIPERS, FINISHES, INTERIORS, PAINTS, SIGNATURES, WHEELS, WHEEL_FINISHES } from "./content";

/** Selectable options in URL order. Append new fields at the end to keep old links valid. */
const FIELDS = [
  ["paint", PAINTS],
  ["finish", FINISHES],
  ["wheel", WHEELS],
  ["wheelFinish", WHEEL_FINISHES],
  ["signature", SIGNATURES],
  ["interior", INTERIORS],
  ["caliper", CALIPERS],
] as const;

export type SavedConfig = Record<(typeof FIELDS)[number][0], string>;
const KEY = "aerion:config";

export const encodeConfig = (config: SavedConfig) => FIELDS.map(([field]) => config[field]).join(".");

/** Links and storage are untrusted: unknown ids are dropped, never applied. */
export function decodeConfig(text: string | null | undefined): Partial<SavedConfig> {
  const result: Partial<SavedConfig> = {};
  if (!text) return result;
  const ids = text.split(".");
  FIELDS.forEach(([field, options], index) => {
    if (options.some((option) => option.id === ids[index])) result[field] = ids[index];
  });
  return result;
}

/** A shared link wins over the design saved in this browser. */
export function loadConfig(): Partial<SavedConfig> {
  if (typeof window === "undefined") return {};
  const shared = new URLSearchParams(window.location.search).get("c");
  if (shared) return decodeConfig(shared);
  try { return decodeConfig(window.localStorage.getItem(KEY)); } catch { return {}; }
}

export function saveConfig(config: SavedConfig) {
  // Once edited, the design is the visitor's own: a reload must not restore the shared link.
  if (window.location.search.includes("c=")) window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  try { window.localStorage.setItem(KEY, encodeConfig(config)); } catch { /* private mode: keep the session copy */ }
}

export function configLink(config: SavedConfig) {
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set("c", encodeConfig(config));
  url.hash = "configurator";
  return url.toString();
}
