import en from "./en.localization.json";

// The user-facing texts of the ui, one file per locale (arch-txt-01). A flat key names where it is shown;
// `{name}` is a placeholder — t() refuses to return a text whose placeholder got no value.

export type TextKey = keyof typeof en;
export type TextParams = Record<string, string | number>;

const PLACEHOLDER = /\{(\w+)\}/g;

export const t = (key: TextKey, params: TextParams = {}): string =>
  en[key].replace(PLACEHOLDER, (_, name: string) => {
    if (!(name in params)) throw new Error(`localization: "${key}" has no param "${name}"`);
    return String(params[name]);
  });

// every locale of the app, for the consistency check (localization.util.test.ts)
export const locales = { en };
