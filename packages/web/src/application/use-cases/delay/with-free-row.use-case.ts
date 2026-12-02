import type { DelayRow } from "@xtc-toaster/contract";
import type { FlowEdge } from "../../entities";

// A delay's rows: one free row at the bottom. Pure — the node applies the result to its data.

// always one free row at the bottom, no + button: a param wired into it makes the next one. Rows with a link stay
// where they are, a free one between them too; free rows at the bottom collapse into one. The same array back
// when nothing changes — the node writes only a real change
export class WithFreeRowUseCase {
  execute(
    rows: readonly DelayRow[],
    edges: readonly FlowEdge[],
    nodeId: string,
  ): readonly DelayRow[] {
    let end = rows.length;
    while (end > 0 && !this.isLinked(edges, nodeId, rows[end - 1]!.id)) end--;
    const next = [
      ...rows.slice(0, end),
      rows[end] ?? { id: this.nextRowId(rows) },
    ];
    return next.length === rows.length &&
      next.every((row, index) => row === rows[index])
      ? rows
      : next;
  }

  private isLinked(
    edges: readonly FlowEdge[],
    nodeId: string,
    rowId: string,
  ): boolean {
    return edges.some(
      ({ source, sourceHandle, target, targetHandle }) =>
        (target === nodeId && targetHandle === rowId) ||
        (source === nodeId && sourceHandle === rowId),
    );
  }

  // a row id is its handles' id (the in and the out), like a layers row
  private nextRowId(rows: readonly DelayRow[]): string {
    let n = rows.length + 1;
    while (rows.some(({ id }) => id === `row-${n}`)) n++;
    return `row-${n}`;
  }
}
