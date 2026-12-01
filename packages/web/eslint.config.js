import { fileURLToPath } from "node:url";
import svelte from "eslint-plugin-svelte";
import ts from "typescript-eslint";
import xtc from "./eslint/index.js";

// Architecture lint (stage 2 of docs/backlog/2026-11-30_web-architecture.md): names, layer barrels, application's
// package ban. Svelte's own recommended set is not on — the ui is redrawn by hand, and general rules would land as
// a second, unrelated pile of edits. The plugin is here for the parser and comment directives.
export default [
  { ignores: ["dist/**"] },
  ...svelte.configs["flat/base"],
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser: ts.parser },
  },
  {
    files: ["src/**/*.svelte"],
    languageOptions: { parserOptions: { parser: ts.parser } },
  },
  {
    files: ["src/**/*.ts", "src/**/*.svelte"],
    plugins: { xtc },
    settings: { xtc: { src: fileURLToPath(new URL("./src", import.meta.url)) } },
    rules: {
      "xtc/file-name": "error",
      "xtc/import-boundaries": "error",
    },
  },
];
