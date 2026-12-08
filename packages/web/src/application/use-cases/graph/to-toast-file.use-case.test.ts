import { describe, expect, test } from "bun:test";
import { toast2signac } from "@xtc-toaster/toasts";
import { FlowMapper } from "../../mappers/flow.mapper";
import { ToToastFileUseCase } from "./to-toast-file.use-case";

const toToastFile = new ToToastFileUseCase();

const IMAGE_ID = "3f6c1a52-8e0b-4c1d-9a7e-2b5f4d6e8a90";
const withImage = () => {
  const { nodes, edges } = FlowMapper.toFlow(toast2signac);
  return {
    nodes: nodes.map((node) =>
      node.type === "input" ? { ...node, data: { imageId: IMAGE_ID } } : node,
    ),
    edges,
  };
};

describe("toToastFile", () => {
  test("export drops the picture and ui fields — the graph only", () => {
    const { nodes, edges } = withImage();
    const file = JSON.parse(toToastFile.execute(nodes, edges));
    expect(file).toEqual({ ...toast2signac });
    expect(JSON.stringify(file)).not.toContain(IMAGE_ID);
  });

  test("no export settings — no field in the toast", () => {
    const { nodes, edges } = FlowMapper.toFlow(toast2signac);
    expect(
      JSON.parse(toToastFile.execute(nodes, edges, {})),
    ).not.toHaveProperty("export");
  });

  test("the export settings go into the toast", () => {
    const { nodes, edges } = FlowMapper.toFlow(toast2signac);
    const settings = {
      format: "mp4" as const,
      loop: { seconds: 2.5, wholeCycles: false },
    };
    expect(JSON.parse(toToastFile.execute(nodes, edges, settings))).toHaveProperty(
      "export",
      settings,
    );
  });
});
