<script lang="ts">
  import { Handle, Position } from "@xyflow/svelte";
  import type { ParamBounds } from "@xtc-toaster/contract";
  import { t } from "../../../localization";
  import { useSlider } from "../../hooks";
  import { getEditorSession } from "../../state";
  import { fillPercent, formatValue } from "../../utils";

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
  // the field's behaviour is the hook's; this file is its markup
  const slider = useSlider({
    bounds: () => bounds,
    step: () => step,
    value: () => value,
    onchange: (next) => onchange(next),
    node: () => node,
    param: () => param,
  });
</script>

<!-- blender's node field: the label inside on the left, the value on the right, the row's whole width; drag it
     (shift — slower), ‹ › step it, a click types a value -->
<div class="param-field">
  {#if slider.editing && slider.animated === null}
    <!-- size 1: a text input is ~20 characters wide by itself and would widen the node's column — this way
         it takes the field's width (min-width in app.css) -->
    <input
      class="nodrag input_ai-generated input-sm_ai-generated drag-field__input"
      size="1"
      aria-label={label}
      value={slider.current}
      {@attach (input: HTMLInputElement) => (input.focus(), input.select())}
      onkeydown={slider.ontypekey}
      onblur={slider.onblur}
    />
  {:else}
    <div
      class="nodrag drag-field"
      class:drag-field_locked={slider.locked}
      title={slider.animated === null
        ? (hint ?? label)
        : slider.driver
          ? t("slider.driverHint", { hint: hint ?? label, driver: slider.driver })
          : t("slider.animatedHint", { hint: hint ?? label })}
      role="slider"
      tabindex={slider.locked ? -1 : 0}
      aria-label={label}
      aria-valuemin={slider.bounds.min}
      aria-valuemax={slider.bounds.max}
      aria-valuenow={slider.current}
      onpointerdown={slider.onpointerdown}
      onpointermove={slider.onpointermove}
      onpointerup={slider.onpointerup}
      onclick={slider.onclick}
      onpointercancel={slider.onpointercancel}
      onkeydown={slider.onkeydown}
    >
      <div class="drag-field__fill" style:width="{fillPercent(slider.current, slider.bounds)}%"></div>
      <!-- the arrows take the press themselves — it must not start a drag -->
      <button
        class="drag-field__arrow"
        type="button"
        tabindex="-1"
        aria-label={t("slider.decrease")}
        onpointerdown={(event) => event.stopPropagation()}
        onclick={() => slider.nudge(-1)}>‹</button
      >
      <span class="drag-field__label">{label}</span>
      <span class="drag-field__value">{formatValue(slider.current, slider.step)}</span>
      <button
        class="drag-field__arrow"
        type="button"
        tabindex="-1"
        aria-label={t("slider.increase")}
        onpointerdown={(event) => event.stopPropagation()}
        onclick={() => slider.nudge(1)}>›</button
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
