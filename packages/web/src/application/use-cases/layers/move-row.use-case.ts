// the row at `from` dropped at `to` (indexes before the move); the handle ids move with the rows.
// Layers rows and animation tracks alike
export class MoveRowUseCase {
  execute<Row>(rows: readonly Row[], from: number, to: number): Row[] {
    const moved = [...rows];
    const [row] = moved.splice(from, 1);
    if (row) moved.splice(to, 0, row);
    return moved;
  }
}
