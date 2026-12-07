import { service } from "@iwwwanow/eslint-config/service";

export default service({
  root: import.meta.dirname,
  // debt (arch-bnd-03): the renderer lives in application until the domain/port split.
  applicationPackages: ["@xtc-toaster/lib", "@xtc-toaster/contract"],
});
