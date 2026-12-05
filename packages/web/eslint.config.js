import { fileURLToPath } from "node:url";
import boundaries from "eslint-plugin-boundaries";
import checkFile from "eslint-plugin-check-file";
import importX from "eslint-plugin-import-x";
import svelte from "eslint-plugin-svelte";
import ts from "typescript-eslint";

const root = fileURLToPath(new URL(".", import.meta.url));
const tsconfig = fileURLToPath(new URL("./tsconfig.json", import.meta.url));
const resolver = { typescript: { project: tsconfig } };

// Names: `kebab-case.scope.ext` (docs/backlog/2026-11-30_web-architecture.md). A scope says what a file is,
// the tree says where a scope may live — `check-file` keeps both halves config-only: the naming pattern allows
// a known scope anywhere, `folder-match-with-fex` pins every scope to its directories.
const KEBAB = "+([a-z0-9])*(@(-+([a-z0-9])))";
// `check-file` matches a naming pattern against the file name with its last extension stripped
// (`add-key.use-case.ts` → `add-key.use-case`), so scopes are spelled without the final `.ts` / `.svelte`.
const SCOPES = [
  "entity",
  "repository",
  "repository.svelte",
  "repository.test",
  "port",
  "port.test",
  "adapter",
  "adapter.test",
  "use-case",
  "use-case.test",
  "mapper",
  "mapper.test",
  "store.svelte",
  "hook",
  "hook.svelte",
  "hook.test",
  "context",
  "util",
  "util.test",
  "component",
  "layout",
  "entrypoint",
  "module",
];
// TODO(stage 5): use-cases/graph/ keeps one plain test that imports every test toast — not a use case.
const PLAIN = ["test-toasts.test"];
const SCOPED = `${KEBAB}.@(${SCOPES.join("|")})`;
// `check-file` validates only the files its patterns select, so the global pattern is the allowlist: every
// file is checked, and an unknown scope is a violation, not a skip.
const ANY_NAME = `@(${SCOPED}|${PLAIN.join("|")}|index|main)`;

// scope → the directories it may live in (micromatch on the folder path, trailing slash). The plugin validates
// both the key and the value as globs, hence `@(main).ts` / `@(src)/` for the two plain entry files.
const SCOPE_DIRS = {
  "*.entity.ts": "**/application/entities/",
  "*.repository.ts": "**/@(application|infrastructure)/repositories/",
  "*.repository.svelte.ts": "**/infrastructure/repositories/",
  "*.repository.test.ts": "**/infrastructure/repositories/",
  "*.port.ts": "**/application/ports/",
  "*.port.test.ts": "**/application/ports/",
  "*.adapter.ts": "**/infrastructure/adapters/",
  "*.adapter.test.ts": "**/infrastructure/adapters/",
  "*.use-case.ts": "**/application/use-cases/**",
  "*.use-case.test.ts": "**/application/use-cases/**",
  "*.mapper.ts": "**/application/mappers/",
  "*.mapper.test.ts": "**/application/mappers/",
  "*.module.ts": "**/composition/",
  "*.store.svelte.ts": "**/presentation/state/",
  "*.hook.ts": "**/presentation/hooks/",
  "*.hook.svelte.ts": "**/presentation/hooks/",
  "*.hook.test.ts": "**/presentation/hooks/",
  "*.context.ts": "**/presentation/state/",
  "*.util.ts": "**/@(presentation|application/shared)/**",
  "*.util.test.ts": "**/@(presentation|application/shared)/**",
  "*.component.svelte": "**/presentation/components/**",
  "*-node.component.svelte": "**/presentation/components/nodes/",
  "*-panel.component.svelte": "**/presentation/components/panels/",
  "*.layout.svelte": "**/presentation/layouts/",
  "*.entrypoint.ts": "**/entrypoints/",
  "*.entrypoint.svelte": "**/entrypoints/",
  "@(main).ts": "**/entrypoints/",
};

// The layers are elements for `eslint-plugin-boundaries`; `eslint-import-resolver-typescript` resolves
// `web/presentation` through tsconfig paths, so the resolver settings serve both plugins.
const ELEMENTS = [
  { type: "entrypoints", pattern: "src/entrypoints" },
  { type: "composition", pattern: "src/composition" },
  { type: "presentation", pattern: "src/presentation" },
  { type: "infrastructure", pattern: "src/infrastructure" },
  { type: "application", pattern: "src/application" },
];
const BOUNDARY_SETTINGS = {
  "boundaries/root-path": root,
  "boundaries/elements": ELEMENTS,
  "import/resolver": resolver,
  "import-x/resolver": resolver,
};
const IMPORT_X_SETTINGS = { "import-x/resolver": resolver };

// Architecture lint (stage 2 of docs/backlog/2026-11-30_web-architecture.md): names, layer barrels, dependency
// direction. Svelte's own recommended set is not on — the ui is redrawn by hand, and general rules would land as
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
    plugins: { "check-file": checkFile },
    rules: {
      "check-file/filename-naming-convention": [
        "error",
        {
          "src/**/*": ANY_NAME,
          // a directory that names its files by role beyond the scope
          [`src/presentation/components/nodes/*`]: `@(index|${KEBAB}-node.component)`,
          [`src/presentation/components/panels/*`]: `@(index|${KEBAB}-panel.component)`,
        },
      ],
      "check-file/folder-match-with-fex": ["error", SCOPE_DIRS],
    },
  },
  {
    // Dependency direction and entry points: entrypoints → composition → all layers; presentation /
    // infrastructure → application, application → itself. A cross-layer import goes through the layer's
    // `index.ts`; within a layer, `import-x/no-internal-modules` below enforces the directory barrels.
    // Tests are handled after this block: they may cross layers freely, but their imports still go through barrels.
    files: ["src/**/*.ts", "src/**/*.svelte"],
    ignores: ["src/**/*.test.ts"],
    plugins: { boundaries },
    settings: BOUNDARY_SETTINGS,
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          // packages are checked too: `application` imports only @xtc-toaster/contract, the rest — any
          // external or core package
          checkAllOrigins: true,
          policies: [
            {
              from: { element: { type: "entrypoints" } },
              allow: {
                to: {
                  element: {
                    type: ["composition", "presentation", "infrastructure", "application"],
                    fileInternalPath: "index.ts",
                  },
                },
              },
            },
            {
              // the only place that picks concrete implementations (arch-bnd-05)
              from: { element: { type: "composition" } },
              allow: {
                to: [
                  {
                    element: {
                      type: ["presentation", "infrastructure", "application"],
                      fileInternalPath: "index.ts",
                    },
                  },
                  { module: { origin: ["external", "core"] } },
                ],
              },
            },
            {
              from: { element: { type: "presentation" } },
              allow: { to: { element: { type: "application", fileInternalPath: "index.ts" } } },
            },
            {
              from: { element: { type: "infrastructure" } },
              allow: { to: { element: { type: "application", fileInternalPath: "index.ts" } } },
            },
            {
              from: { element: { type: "application" } },
              allow: {
                to: { module: { origin: "external", source: "@xtc-toaster/contract" } },
              },
            },
            {
              from: { element: { type: ["entrypoints", "presentation", "infrastructure"] } },
              allow: { to: { module: { origin: ["external", "core"] } } },
            },
          ],
        },
      ],
    },
  },
  {
    // Tests wire fakes across layers and use toast fixtures: any direction, any package — but imports still go
    // through layer and directory barrels.
    files: ["src/**/*.test.ts"],
    plugins: { boundaries },
    settings: BOUNDARY_SETTINGS,
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          checkAllOrigins: true,
          policies: [
            {
              from: { element: { type: ["entrypoints", "composition", "presentation", "infrastructure", "application"] } },
              allow: {
                to: [
                  {
                    element: {
                      type: ["entrypoints", "composition", "presentation", "infrastructure", "application"],
                      fileInternalPath: "index.ts",
                    },
                  },
                  { module: { origin: ["external", "core"] } },
                ],
              },
            },
          ],
        },
      ],
    },
  },
  {
    // Directory barrels inside presentation / infrastructure: a directory with `index.ts` is entered through it.
    // `application` composes its modules directly (a barrel would cycle) — the TODO of stage 4–5 is still open.
    // `web/*` are layer barrels resolved through tsconfig paths; deep externals and stylesheets are not modules.
    files: ["src/**/*.ts", "src/**/*.svelte"],
    plugins: { "import-x": importX },
    settings: IMPORT_X_SETTINGS,
    rules: {
      "import-x/no-internal-modules": [
        "error",
        {
          allow: [
            "web/*",
            "svelte/*",
            "elkjs/**",
            "**/*.css",
            "**/presentation/**/index.ts",
            "**/infrastructure/**/index.ts",
            "**/application/**",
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
    settings: { ...IMPORT_X_SETTINGS, "import-x/internal-regex": "^web/" },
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
    settings: { ...IMPORT_X_SETTINGS, "import-x/internal-regex": "^web/" },
    rules: {
      "import-x/no-extraneous-dependencies": [
        "error",
        { includeInternal: false, includeTypes: true },
      ],
    },
  },
];
