<script lang="ts">
  import { Handle, Position } from "@xyflow/svelte";
  import type { ParamBounds } from "@xtc-toaster/contract";
  import { t } from "../../../localization";
  import { getEditorSession } from "../../state";
  import { DRAG_THRESHOLD } from "../../utils";
  import { dragDelta, fillPercent, formatValue, parseTyped, snap } from "./slider.util";

  // `node` + `param` — a node's numeric param: gets a handle for the animation node's tracks. A node's pixel output
  // comes before its fieldset in the markup: xyflow gives a link without a sourceHandle the first handle it finds
  // `label` — short, it sits inside the field (`x %`); `hint` — its long form, the field's title
  type Props = {
    label: string;
    hint?: string;
    bounds: ParamBounds;
    step: number;
    value: number;
    onchange: (value: number) => void;
    node?: string;
    param?: string;
  };
  let { label, hint, bounds, step, value, onchange, node, param }: Props = $props();

  // the store of the editor this is drawn in (editor.context.ts)
  const session = getEditorSession();

  // a param with keys shows the value at the playhead and is edited in the animation node; one wired into a value or
  // a factor node shows what it gives and is edited there
  let animated = $derived(node !== undefined && param !== undefined ? session.animatedValue(node, param) : null);
  let driver = $derived(node !== undefined && param !== undefined ? session.driverOf(node, param) : null);
  let locked = $derived(session.locked || animated !== null);

  // shown while dragging, ahead of the graph; follows the prop whenever it changes
  let current = $derived(animated ?? value);

  // a change goes to the graph only when it is one — a drag back to the start renders nothing
  const commit = (next: number) => {
    current = next;
    if (next !== value) onchange(next);
  };

  // press → drag (past the threshold) or click (→ text input); `exact` keeps the unsnapped sum, so slow
  // shift moves still add up between the steps
  let press: { x: number; exact: number; dragging: boolean } | null = null;
  let editing = $state(false);

  const onpointerdown = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (locked || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press = { x: event.clientX, exact: current, dragging: false };
  };
  const onpointermove = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (!press) return;
    if (!press.dragging && Math.abs(event.clientX - press.x) < DRAG_THRESHOLD) return;
    press.dragging = true;
    const { width } = event.currentTarget.getBoundingClientRect();
    press.exact += dragDelta(event.clientX - press.x, width, bounds, event.shiftKey);
    press.x = event.clientX;
    current = snap(press.exact, bounds, step);
  };
  // release → graph change → render; no live render while dragging. A press that never moved opens the input
  // on click — opened on release, the same click's mouseup lands in the input and drops its selection
  let clicked = false;
  const onpointerup = () => {
    if (!press) return;
    if (press.dragging) commit(current);
    clicked = !press.dragging;
    press = null;
  };
  const onclick = () => {
    if (clicked) editing = true;
    clicked = false;
  };

  const nudge = (direction: -1 | 1) => !locked && commit(snap(current + direction * step, bounds, step));

  const onkeydown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      nudge(event.key === "ArrowLeft" ? -1 : 1);
    }
    if (event.key === "Enter" && !locked) editing = true;
  };

  // the text input: Enter / blur keeps, Esc drops; junk keeps the old value
  const type = (text: string) => {
    if (!editing) return; // Esc already closed it — the blur that follows changes nothing
    editing = false;
    const typed = parseTyped(text, bounds);
    if (typed !== null) commit(typed);
  };
  const ontypekey = (event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    if (event.key === "Enter") type(event.currentTarget.value);
    if (event.key === "Escape") editing = false;
  };
</script>

<!-- blender's node field: the label inside on the left, the value on the right, the row's whole width; drag it
     (shift — slower), ‹ › step it, a click types a value -->
<div class="param-field">
  {#if editing && animated === null}
    <!-- size 1: a text input is ~20 characters wide by itself and would widen the node's column — this way
         it takes the field's width (min-width in app.css) -->
    <input
      class="nodrag input_ai-generated input-sm_ai-generated drag-field__input"
      size="1"
      aria-label={label}
      value={current}
      {@attach (input: HTMLInputElement) => (input.focus(), input.select())}
      onkeydown={ontypekey}
      onblur={({ currentTarget }) => type(currentTarget.value)}
    />
  {:else}
    <div
      class="nodrag drag-field"
      class:drag-field_locked={locked}
      title={animated === null
        ? (hint ?? label)
        : driver
          ? t("slider.driverHint", { hint: hint ?? label, driver })
          : t("slider.animatedHint", { hint: hint ?? label })}
      role="slider"
      tabindex={locked ? -1 : 0}
      aria-label={label}
      aria-valuemin={bounds.min}
      aria-valuemax={bounds.max}
      aria-valuenow={current}
      {onpointerdown}
      {onpointermove}
      {onpointerup}
      {onclick}
      onpointercancel={() => (press = null)}
      {onkeydown}
    >
      <div class="drag-field__fill" style:width="{fillPercent(current, bounds)}%"></div>
      <!-- the arrows take the press themselves — it must not start a drag -->
      <button
        class="drag-field__arrow"
        type="button"
        tabindex="-1"
        aria-label={t("slider.decrease")}
        onpointerdown={(event) => event.stopPropagation()}
        onclick={() => nudge(-1)}>‹</button
      >
      <span class="drag-field__label">{label}</span>
      <span class="drag-field__value">{formatValue(current, step)}</span>
      <button
        class="drag-field__arrow"
        type="button"
        tabindex="-1"
        aria-label={t("slider.increase")}
        onpointerdown={(event) => event.stopPropagation()}
        onclick={() => nudge(1)}>›</button
      >
    </div>
  {/if}
  {#if node !== undefined && param !== undefined}
    <!-- out of the node's right edge (past the frame's padding and 1px border), closer than the node's own handles;
         inside a group — out of the left one: the group input its params are wired into stands left of everything -->
    {@const side = session.openGroup ? "left" : "right"}
    <Handle
      type="source"
      position={side === "left" ? Position.Left : Position.Right}
      id={param}
      style="{side}: calc(-1 * var(--GRID-GAP-2) - 1px - var(--param-handle-offset))"
    />
  {/if}
</div>
