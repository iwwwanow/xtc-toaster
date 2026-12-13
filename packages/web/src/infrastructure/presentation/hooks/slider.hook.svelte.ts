import type { ParamBounds } from "@xtc-toaster/contract";
import { getEditorSession } from "../state";
import { DRAG_THRESHOLD } from "../utils";
import { dragDelta, parseTyped, snap } from "../utils";

// what a slider needs of its field: the bounds and the step of the param, its stored value and the writer
interface SliderProps {
  bounds: () => ParamBounds;
  step: () => number;
  value: () => number;
  onchange: (value: number) => void;
  node: () => string | undefined;
  param: () => string | undefined;
}

// Blender's node field: drag it (shift — slower), ‹ › step it, a click types a value. The press keeps the
// unsnapped sum (`exact`), so slow shift moves still add up between the steps; a press that never moved opens the
// input on click. `useSlider(props)` returns the one instance the markup reads.
export const useSlider = (props: SliderProps): Slider => new Slider(props);

class Slider {
  editing = $state(false);

  // shown while dragging, ahead of the graph; follows the inputs whenever they change
  #current = $state(0);
  #press: { x: number; exact: number; dragging: boolean } | null = null;
  // opened on release: the same click's mouseup would land in the input and drop its selection
  #clicked = false;

  readonly #props: SliderProps;
  readonly #session = getEditorSession();

  constructor(props: SliderProps) {
    this.#props = props;
    this.#current = this.animated ?? props.value();
    // the value at the playhead or the stored one — a drag's own value is dropped once either changes
    $effect(() => {
      this.#current = this.animated ?? this.#props.value();
    });
  }

  // a param with keys shows the value at the playhead and is edited in the animation node; one wired into a value or
  // a factor node shows what it gives and is edited there
  get animated() {
    const node = this.#props.node();
    const param = this.#props.param();
    return node !== undefined && param !== undefined ? this.#session.animatedValue(node, param) : null;
  }
  get driver() {
    const node = this.#props.node();
    const param = this.#props.param();
    return node !== undefined && param !== undefined ? this.#session.driverOf(node, param) : null;
  }
  get locked() {
    return this.#session.locked || this.animated !== null;
  }
  get current() {
    return this.#current;
  }
  get bounds() {
    return this.#props.bounds();
  }
  get step() {
    return this.#props.step();
  }

  // a change goes to the graph only when it is one — a drag back to the start renders nothing
  commit = (next: number) => {
    this.#current = next;
    if (next !== this.#props.value()) this.#props.onchange(next);
  };

  onpointerdown = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (this.locked || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    this.#press = { x: event.clientX, exact: this.#current, dragging: false };
  };

  onpointermove = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    const press = this.#press;
    if (!press) return;
    if (!press.dragging && Math.abs(event.clientX - press.x) < DRAG_THRESHOLD) return;
    press.dragging = true;
    const { width } = event.currentTarget.getBoundingClientRect();
    press.exact += dragDelta(event.clientX - press.x, width, this.bounds, event.shiftKey);
    press.x = event.clientX;
    this.#current = snap(press.exact, this.bounds, this.step);
  };

  // release → graph change → render; no live render while dragging
  onpointerup = () => {
    const press = this.#press;
    if (!press) return;
    if (press.dragging) this.commit(this.#current);
    this.#clicked = !press.dragging;
    this.#press = null;
  };

  onpointercancel = () => {
    this.#press = null;
  };

  onclick = () => {
    if (this.#clicked) this.editing = true;
    this.#clicked = false;
  };

  nudge = (direction: -1 | 1) => !this.locked && this.commit(snap(this.#current + direction * this.step, this.bounds, this.step));

  onkeydown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      this.nudge(event.key === "ArrowLeft" ? -1 : 1);
    }
    if (event.key === "Enter" && !this.locked) this.editing = true;
  };

  // the text input: Enter / blur keeps, Esc drops; junk keeps the old value
  type = (text: string) => {
    if (!this.editing) return; // Esc already closed it — the blur that follows changes nothing
    this.editing = false;
    const typed = parseTyped(text, this.bounds);
    if (typed !== null) this.commit(typed);
  };

  ontypekey = (event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    if (event.key === "Enter") this.type(event.currentTarget.value);
    if (event.key === "Escape") this.editing = false;
  };

  onblur = ({ currentTarget }: Event & { currentTarget: HTMLInputElement }) => this.type(currentTarget.value);
}
