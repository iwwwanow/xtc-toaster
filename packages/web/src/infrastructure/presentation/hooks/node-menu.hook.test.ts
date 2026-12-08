import { describe, expect, test } from "bun:test";
import { CreateNodeUseCase, FlowMapper } from "../../../application";
import { NODE_LABELS } from "./labels.hook";
import {
  isMenuNodeType,
  MENU_NODE_TYPES,
  NODE_CATEGORIES,
  NODE_HINTS,
} from "./node-menu.hook";

const ids = () => {
  let n = 0;
  return { generate: () => `n${++n}` };
};
const createNode = new CreateNodeUseCase(ids());

describe("the left menu", () => {
  test("every menu type in exactly one category", () => {
    const listed = NODE_CATEGORIES.flatMap(
      ({ types }) => types as readonly string[],
    );
    expect(listed.toSorted()).toEqual([...MENU_NODE_TYPES].toSorted());
  });

  test("every menu type has a label and a hint", () => {
    expect(MENU_NODE_TYPES.every((type) => NODE_LABELS[type])).toBe(true);
    expect(MENU_NODE_TYPES.every((type) => NODE_HINTS[type])).toBe(true);
  });

  test("only menu types pass the drop check — input, output and a group's instance don't", () => {
    expect(isMenuNodeType("blur")).toBe(true);
    expect(isMenuNodeType("value")).toBe(true);
    expect(isMenuNodeType("input")).toBe(false);
    expect(isMenuNodeType("group")).toBe(false);
    expect(isMenuNodeType("group:g1")).toBe(false);
  });

  // every menu node, dropped as is, is a valid graph node — the server accepts it
  test.each(MENU_NODE_TYPES)("a dropped %s passes the contract", (type) => {
    const nodes = [createNode.execute(type, { x: 0, y: 0 })];
    expect(() => FlowMapper.toGraph(nodes, [])).not.toThrow();
  });
});
