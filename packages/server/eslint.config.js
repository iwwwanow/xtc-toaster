import { service } from "@iwwwanow/eslint-config/service";

export default [
  ...service({
    root: import.meta.dirname,
    // layer barrels as tsconfig aliases, the same way `web/*` works in the web package
    aliases: ["server/*"],
    // lib publishes a subpath per layer: the outer layers reach the codec, `application` only the model
    deepImports: ["@xtc-toaster/lib/domain", "@xtc-toaster/lib/infrastructure"],
    // the domains model: application sees the contract, never lib (arch-bnd-03)
    applicationPackages: ["@xtc-toaster/contract"],
    // lib publishes a subpath per layer, boundaries resolves a live workspace subpath to a file and
    // lets it through, so the package is closed as a whole instead (1.12.0, arch-bnd-03)
    closedApplicationPackages: ["@xtc-toaster/lib"],
  }),
];
