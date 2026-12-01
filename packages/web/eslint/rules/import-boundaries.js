import { statSync } from "node:fs";
import path from "node:path";

// Layers and barrels (docs/backlog/2026-11-30_web-architecture.md):
// - another layer is imported through its barrel (`../../application`, not `../../application/use-cases/layers`);
// - inside presentation / infrastructure a directory is entered through its `index.ts`;
// - application imports only @xtc-toaster/contract — xyflow is type-only until stage 4–5 moves the model types.
const LAYERS = new Set(["application", "infrastructure", "presentation"]);
const CONTRACT = "@xtc-toaster/contract";

const isFile = (file) => {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
};

// `./x`, `../x`, `./index`, `../controls` — the file it means, or null when it resolves to nothing
const resolve = (from, source) => {
  const abs = path.resolve(path.dirname(from), source);
  for (const candidate of [abs, `${abs}.ts`, `${abs}.svelte`, path.join(abs, "index.ts")])
    if (isFile(candidate)) return candidate;
  return null;
};

const relIn = (src, file) => path.relative(src, file).split(path.sep).join("/");
const layerOf = (rel) => {
  const first = rel.split("/")[0];
  return LAYERS.has(first) ? first : null;
};
const dirOf = (rel) => {
  const dir = path.posix.dirname(rel);
  return dir === "." ? "" : dir;
};
const hasBarrel = (src, dir) => isFile(path.join(src, dir, "index.ts"));

// `import type { Edge }` and `import { type Edge }` — a type-only dependency
const typeOnly = (node) =>
  node.importKind === "type" ||
  (node.specifiers?.length > 0 && node.specifiers.every(({ importKind }) => importKind === "type"));

export default {
  meta: {
    type: "problem",
    docs: { description: "layer barrels, directory barrels and application's package ban" },
  },
  create(context) {
    const src = context.settings.xtc?.src;
    if (!src) return {};
    const filename = context.physicalFilename || context.filename;
    const importer = relIn(src, filename);
    if (importer.startsWith("..") || path.isAbsolute(importer)) return {};
    const importerLayer = layerOf(importer);
    // tests may reach for xyflow / toasts / node:* — the graph is checked against them
    const applicationFile =
      importerLayer === "application" && !/\.test\.ts$/.test(filename);

    const check = (node) => {
      const source = node.source?.value;
      if (typeof source !== "string") return;

      if (!source.startsWith(".")) {
        if (
          applicationFile &&
          source !== CONTRACT &&
          !(source === "@xyflow/svelte" && typeOnly(node))
        ) {
          // TODO(stage 4–5): FlowNode / FlowEdge / FlowPosition move to application/entities — xyflow leaves
          // application for good, and the type-only door closes
          context.report({
            node: node.source,
            message: `application imports only ${CONTRACT} (xyflow — type-only, until stage 4–5): ${source}`,
          });
        }
        return;
      }

      const target = resolve(filename, source);
      if (target === null) return;
      const targetRel = relIn(src, target);
      if (targetRel.startsWith("..") || path.isAbsolute(targetRel)) return;
      const targetLayer = layerOf(targetRel);
      if (targetLayer === null) return;

      if (importerLayer !== targetLayer) {
        if (targetRel !== `${targetLayer}/index.ts`)
          context.report({
            node: node.source,
            message: `import ${targetLayer} through its barrel: ${targetLayer}`,
          });
        return;
      }
      // TODO(stage 4–5): use cases compose each other directly — a barrel would cycle. Ports replace the composition
      if (targetLayer === "application") return;

      const targetDir = dirOf(targetRel);
      if (targetDir === dirOf(importer)) return;
      if (targetRel === `${targetDir}/index.ts`) return;
      if (hasBarrel(src, targetDir))
        context.report({
          node: node.source,
          message: `import ${targetDir}/ through its barrel: ${source.replace(/\/[^/]+$/, "")}`,
        });
    };

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression(node) {
        check({ ...node, source: node.source });
      },
    };
  },
};
