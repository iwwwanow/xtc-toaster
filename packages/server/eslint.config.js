import { service } from "@iwwwanow/eslint-config/service";

export default [
  ...service({
    root: import.meta.dirname,
    // layer barrels as tsconfig aliases, the same way `web/*` works in the web package
    aliases: ["server/*"],
    // lib publishes a subpath per layer: the outer layers reach the codec, `application` only the model
    deepImports: ["@xtc-toaster/lib/domain", "@xtc-toaster/lib/infrastructure"],
    // debt (arch-bnd-03): the renderer lives in application until the domain/port split.
    applicationPackages: ["@xtc-toaster/lib/domain", "@xtc-toaster/contract"],
  }),
  {
    // arch-bnd-03 for lib's layers: `application` takes the model, never the codec (`canvas`, ffmpeg).
    // The shared config compares a workspace package by its name, so a layer subpath slips through
    // `applicationPackages` — the ban is explicit. The relative-climb patterns repeat the shared
    // service list: this block replaces the rule's options for `application` files.
    files: ["src/application/**/*.ts"],
    // a test may load a fixture through the real codec, as the adapter does
    ignores: ["src/application/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../**/application",
                "../**/application/**",
                "../**/domain",
                "../**/domain/**",
                "../**/infrastructure",
                "../**/infrastructure/**",
                "../**/entrypoints",
                "../**/entrypoints/**",
              ],
              message: "Межслойный импорт — через алиас слоя (server/*).",
            },
            {
              group: ["@xtc-toaster/lib/*", "!@xtc-toaster/lib/domain"],
              message: "application берёт только модель lib: I/O (canvas, ffmpeg) — в адаптере infrastructure.",
            },
          ],
        },
      ],
    },
  },
];
