import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ERROR_PARAMS } from "@xtc-toaster/contract";
import { EDITOR_TEXT_PARAMS } from "web/application";
import { t } from "./t.localization";
import type { TextKey } from "./t.localization";

const DIR = import.meta.dir;
const FILES = readdirSync(DIR).filter((name) => name.endsWith(".localization.json"));
const read = (file: string) => JSON.parse(readFileSync(resolve(DIR, file), "utf8")) as Record<string, string>;
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

// every message that crosses a layer boundary (arch-txt-02): the contract registry plus the editor's own keys
const registry: Record<string, readonly string[]> = { ...ERROR_PARAMS, ...EDITOR_TEXT_PARAMS };

// TODO(localization): part of this file re-checks at runtime what TypeScript could enforce at compile time.
//   A per-key param type on `t` (a template-literal type over `TextKey`) would make a missing or extra
//   placeholder a typecheck error, and typing the registry as keys of `TextKey` would cover its test too.
//   Study later how much of this file a typed `t` can delete; keep only what types cannot express:
//   the same keys and placeholders across locales, and the dead keys no component names.

describe("localization", () => {
  test("found", () => expect(FILES.length).toBeGreaterThan(0));

  test.each(FILES)("%s: every text is a non-empty string, its placeholders are well-formed", (file) => {
    const texts = read(file);
    for (const [key, text] of Object.entries(texts)) {
      expect(typeof text, key).toBe("string");
      expect(text.trim(), key).not.toBe("");
      // no stray braces: every `{` opens a placeholder and every `}` closes one
      expect(text.replace(/\{\w+\}/g, ""), key).not.toMatch(/[{}]/);
    }
  });

  test.each(FILES)("%s: the same keys and placeholders as en", (file) => {
    const base = read("en.localization.json");
    const texts = read(file);
    expect(Object.keys(texts).sort()).toEqual(Object.keys(base).sort());
    for (const key of Object.keys(base)) expect(placeholders(texts[key]!), key).toEqual(placeholders(base[key]!));
  });

  test("the message registry has a text here, with exactly its placeholders", () => {
    const texts = read("en.localization.json");
    for (const [key, params] of Object.entries(registry)) {
      const text = texts[key];
      expect(typeof text, key).toBe("string");
      expect(placeholders(text!), key).toEqual([...params].sort());
    }
  });

  test("a placeholder gets its value", () => {
    expect(t("selection.groupTitle")).toBe("the selected nodes into a group");
    expect(t("groupPanel.backTo", { name: "group 2" })).toBe("back to group 2");
  });

  test("a text may not miss its value", () => {
    expect(() => t("groupPanel.backTo")).toThrow('localization: "groupPanel.backTo" has no param "name"');
  });

  test("every key is used by a component or a hook", async () => {
    const source = readdirSync(resolve(DIR, "../.."), { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".ts") || name.endsWith(".svelte"))
      .filter((name) => !name.includes("localization"))
      .map((name) => readFileSync(resolve(DIR, "../..", name), "utf8"))
      .join("\n");
    const texts = read("en.localization.json");
    for (const key of Object.keys(texts) as TextKey[]) {
      // a registry key is reached through its message ({ key }), not a literal in a component
      if (key in registry) continue;
      expect(source.includes(`"${key}"`), `unused localization key "${key}"`).toBe(true);
    }
  });
});
