import fileNames from "./rules/file-name.js";
import importBoundaries from "./rules/import-boundaries.js";

// Project rules, not a package: they encode the tree of docs/backlog/2026-11-30_web-architecture.md
export default {
  rules: {
    "file-name": fileNames,
    "import-boundaries": importBoundaries,
  },
};
