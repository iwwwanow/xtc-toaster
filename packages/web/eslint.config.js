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
    namingOverrides: {
      "src/infrastructure/presentation/components/nodes/*": `@(index|${KEBAB}-node.component)`,
      "src/infrastructure/presentation/components/panels/*": `@(index|${KEBAB}-panel.component)`,
    },
  }),
];
