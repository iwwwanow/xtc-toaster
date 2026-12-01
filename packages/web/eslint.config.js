import { fileURLToPath } from "node:url";
import boundaries from "eslint-plugin-boundaries";
import svelte from "eslint-plugin-svelte";
import ts from "typescript-eslint";
import xtc from "./eslint/index.js";

const root = fileURLToPath(new URL(".", import.meta.url));
const tsconfig = fileURLToPath(new URL("./tsconfig.json", import.meta.url));
const resolver = { typescript: { project: tsconfig } };

// Architecture lint (stage 2 of docs/backlog/2026-11-30_web-architecture.md): names, layer barrels, dependency
// direction, application's package ban. Svelte's own recommended set is not on — the ui is redrawn by hand, and general rules would land as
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
  {
    // dependency direction: entrypoints → all, presentation/infrastructure → application, application → itself.
    // Tests wire fakes across layers and are out of the rule.
    files: ["src/**/*.ts", "src/**/*.svelte"],
    ignores: ["src/**/*.test.ts"],
    plugins: { boundaries },
    settings: {
      "boundaries/root-path": root,
      "boundaries/elements": [
        { type: "entrypoints", pattern: "src/entrypoints" },
        { type: "presentation", pattern: "src/presentation" },
        { type: "infrastructure", pattern: "src/infrastructure" },
        { type: "application", pattern: "src/application" },
      ],
      "import/resolver": resolver,
      "import-x/resolver": resolver,
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          policies: [
            {
              from: { element: { type: "entrypoints" } },
              allow: {
                to: {
                  element: {
                    type: ["entrypoints", "presentation", "infrastructure", "application"],
                  },
                },
              },
            },
            {
              from: { element: { type: "presentation" } },
              allow: { to: { element: { type: ["presentation", "application"] } } },
            },
            {
              from: { element: { type: "infrastructure" } },
              allow: { to: { element: { type: ["infrastructure", "application"] } } },
            },
            {
              from: { element: { type: "application" } },
              allow: { to: { element: { type: "application" } } },
            },
            // TODO(stage 5–6): the store and the layout still call infrastructure — DI removes these two policies
            {
              from: {
                element: {
                  type: "presentation",
                  fileInternalPath: "state/editor.store.svelte.ts",
                },
              },
              allow: { to: { element: { type: "infrastructure" } } },
            },
            {
              from: {
                element: {
                  type: "presentation",
                  fileInternalPath: "layouts/workspace.layout.svelte",
                },
              },
              allow: { to: { element: { type: "infrastructure" } } },
            },
          ],
        },
      ],
    },
  },
];
