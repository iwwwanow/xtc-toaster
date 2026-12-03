import path from "node:path";

// kebab-case.scope.ext — the naming rules of docs/backlog/2026-11-30_web-architecture.md.
// A scope says what a file is, and the tree says where a scope may live: both halves are checked.
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// longest suffix first — `.repository.test.ts` before `.repository.ts`
const SCOPES = [
  { suffix: ".entity.ts", dirs: ["application/entities"] },
  { suffix: ".repository.test.ts", dirs: ["infrastructure/repositories"] },
  {
    suffix: ".repository.svelte.ts",
    dirs: ["infrastructure/repositories"],
  },
  {
    suffix: ".repository.ts",
    dirs: ["application/repositories", "infrastructure/repositories"],
  },
  { suffix: ".use-case.test.ts", dirs: ["application/use-cases"] },
  { suffix: ".use-case.ts", dirs: ["application/use-cases"] },
  { suffix: ".store.svelte.ts", dirs: ["presentation/state"] },
  { suffix: ".hook.svelte.ts", dirs: ["presentation/hooks"] },
  { suffix: ".hook.test.ts", dirs: ["presentation/hooks"] },
  { suffix: ".hook.ts", dirs: ["presentation/hooks"] },
  { suffix: ".context.ts", dirs: ["presentation/state"] },
  { suffix: ".util.test.ts", dirs: ["presentation"] },
  { suffix: ".util.ts", dirs: ["presentation"] },
  { suffix: ".component.svelte", dirs: ["presentation/components"] },
  { suffix: ".layout.svelte", dirs: ["presentation/layouts"] },
  { suffix: ".entrypoint.svelte", dirs: ["entrypoints"] },
  { suffix: ".entrypoint.ts", dirs: ["entrypoints"] },
];

// a directory that names its files by role beyond the scope
const DIRECTORY_NAMES = {
  "presentation/components/nodes": "-node.component.svelte",
  "presentation/components/panels": "-panel.component.svelte",
};

// TODO(stage 4–5): application/use-cases still has a flat module (history); animation, layers, delay, groups and
// graph are split. A plain `.ts` is allowed in its root until then, and in graph/'s root — the shared editor-model ↔
// toast mapping and the link id helper are not use cases. Any other subdirectory has only `<name>.use-case.ts` and
// its test.
const PLAIN_USE_CASE_MODULE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.test)?\.ts$/;
const PLAIN_USE_CASE_DIRS = ["application/use-cases", "application/use-cases/graph"];

const under = (dir, prefix) => dir === prefix || dir.startsWith(`${prefix}/`);
const report = (context, message) =>
  context.report({ loc: { line: 1, column: 1 }, message });

export default {
  meta: {
    type: "problem",
    docs: { description: "kebab-case names with a scope that matches the directory" },
  },
  create(context) {
    const src = context.settings.xtc?.src;
    if (!src) return {};
    const filename = context.physicalFilename || context.filename;
    const rel = path.relative(src, filename).split(path.sep).join("/");
    if (rel.startsWith("..") || path.isAbsolute(rel)) return {};

    const name = path.posix.basename(rel);
    const parent = path.posix.dirname(rel);
    const dir = parent === "." ? "" : parent;

    if (name === "index.ts") return {};
    if (name === "composition-root.ts") {
      if (dir !== "") report(context, `composition-root.ts belongs in src/, not ${dir}/`);
      return {};
    }
    if (name === "main.ts") {
      if (dir !== "entrypoints") report(context, `main.ts is the page entry, it lives in entrypoints/`);
      return {};
    }

    const part = name.split(".").find((segment) => !KEBAB.test(segment));
    if (part !== undefined) {
      report(context, `"${part}" is not kebab-case: ${name}`);
      return {};
    }

    const scope = SCOPES.find(({ suffix }) => name.endsWith(suffix));
    if (!scope) {
      if (PLAIN_USE_CASE_DIRS.includes(dir) && PLAIN_USE_CASE_MODULE.test(name)) return {};
      report(
        context,
        `${name} needs a scope: ${SCOPES.map(({ suffix }) => suffix).join(", ")}`,
      );
      return {};
    }
    if (name === scope.suffix) {
      report(context, `${name} has no name before ${scope.suffix}`);
      return {};
    }
    if (!scope.dirs.some((prefix) => under(dir, prefix))) {
      report(
        context,
        `${scope.suffix} does not belong in ${dir || "src/"}: ${scope.dirs.join(", ")}`,
      );
      return {};
    }
    const byDirectory = DIRECTORY_NAMES[dir];
    if (byDirectory !== undefined && !name.endsWith(byDirectory)) {
      report(context, `in ${dir}/ a file is named <name>${byDirectory}`);
    }
    return {};
  },
};
