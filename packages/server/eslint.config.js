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
  }),
];
