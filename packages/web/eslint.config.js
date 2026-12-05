import { fileURLToPath } from "node:url";
import boundaries from "eslint-plugin-boundaries";
import importX from "eslint-plugin-import-x";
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
          ],
        },
      ],
    },
  },
  {
    // A layer may import only the packages its own package.json declares (src/<layer>/package.json).
    // The rule picks the nearest package.json, so the per-layer split needs no extra options.
    // `web/*` are layer barrels resolved through tsconfig paths, not npm packages: internal, so the rule
    // skips them — their direction is boundaries/dependencies' business, not this rule's.
    // devDependencies are test-only (`@xtc-toaster/toasts` fixtures): source may not import them.
    // includeTypes is on since xyflow left `application` at stage 4: a type-only import needs a declared
    // package too.
    files: ["src/**/*.ts", "src/**/*.svelte"],
    ignores: ["src/**/*.test.ts"],
    plugins: { "import-x": importX },
    settings: { "import-x/resolver": resolver, "import-x/internal-regex": "^web/" },
    rules: {
      "import-x/no-extraneous-dependencies": [
        "error",
        { devDependencies: false, includeInternal: false, includeTypes: true },
      ],
    },
  },
  {
    // Tests wire fakes and toast fixtures across layers — devDependencies are theirs to import.
    files: ["src/**/*.test.ts"],
    plugins: { "import-x": importX },
    settings: { "import-x/resolver": resolver, "import-x/internal-regex": "^web/" },
    rules: {
      "import-x/no-extraneous-dependencies": [
        "error",
        { includeInternal: false, includeTypes: true },
      ],
    },
  },
];
