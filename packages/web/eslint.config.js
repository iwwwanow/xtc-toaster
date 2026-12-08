import { KEBAB } from "@iwwwanow/eslint-config/naming";
import { web } from "@iwwwanow/eslint-config/web";

// Layer boundaries, names and scopes are the shared web profile of iwwwanow/architecture; the project
// passes only its own parameters: the contract package `application` may import, tsconfig aliases used
// as internal layer barrels, deep imports of packages without an exports map, and graph node naming.
export default [
  ...web({
    root: import.meta.dirname,
    applicationPackages: ["@xtc-toaster/contract"],
    aliases: ["web/*"],
    deepImports: ["elkjs/**"],
    // arch-nam-01/02 until @iwwwanow/eslint-config 1.8.0 ships the same scope; removed in phase 5 of the plan
    scopeDirs: {
      "*.localization.ts": "**/{infrastructure,application}/localization/",
      "*.localization.test.ts": "**/{infrastructure,application}/localization/",
    },
    namingOverrides: {
      "src/infrastructure/presentation/components/nodes/*": `@(index|${KEBAB}-node.component)`,
      "src/infrastructure/presentation/components/panels/*": `@(index|${KEBAB}-panel.component)`,
    },
  }),
  // arch-nam-04 until @iwwwanow/eslint-config 1.8.0 ships the same rule; removed in phase 5 of the plan
  {
    files: ["src/**/*.ts", "src/**/*.svelte"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../**/application",
                "../**/application/**",
                "../**/infrastructure",
                "../**/infrastructure/**",
                "../**/entrypoints",
                "../**/entrypoints/**",
              ],
              message:
                "Межслойный импорт — через алиас слоя (web/application, web/infrastructure, web/entrypoints).",
            },
          ],
        },
      ],
    },
  },
];
