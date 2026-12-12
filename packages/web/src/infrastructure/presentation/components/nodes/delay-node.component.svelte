<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position, useUpdateNodeInternals } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { DELAY_FRAMES } from "@xtc-toaster/contract";
  import { WithFreeRowUseCase } from "web/application";
  import { NODE_LABELS } from "../../hooks";
  import { delayRowLabel } from "../../hooks";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";
  import { Slider } from "../controls";

  const withFreeRow = new WithFreeRowUseCase();

  // param → a row → a track (a value, a factor): every param wired through plays `frames` later (graphAtFrame).
  // No pixels in or out
  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"delay">> = $props();

  // the handles are inside the rows — xyflow re-measures them once the rows change
  const updateNodeInternals = useUpdateNodeInternals();

  // always a free row at the bottom: a param wired into it makes the next. It lands in the same history step as the
  // link that asked for it — both settle within one save
  $effect(() => {
    const rows = withFreeRow.execute(data.rows, session.edges, id);
    if (rows === data.rows) return;
    session.setNodeData(id, { ...data, rows: [...rows] });
    queueMicrotask(() => updateNodeInternals(id));
  });
</script>

<fieldset class="frame">
  <legend><h6>{NODE_LABELS.delay}</h6></legend>
  <Slider
    label={t("param.frames")}
    hint={t("param.framesHint")}
    bounds={DELAY_FRAMES}
    step={1}
    value={data.frames}
    onchange={(frames) => session.setNodeData(id, { ...data, frames })}
  />
  {#each data.rows as row (row.id)}
    {@const name = delayRowLabel(session.nodes, session.edges, id, row.id, session.groups)}
    <div class="delay-row">
      <!-- in from a param, out to a track — both out of the node's edges, like a layers row's input -->
      <Handle
        type="target"
        position={Position.Left}
        id={row.id}
        style="left: calc(-1 * var(--GRID-GAP-2) - 1px - var(--handle-offset))"
      />
      <span class="delay-row__name" title={name}>{name}</span>
      <Handle
        type="source"
        position={Position.Right}
        id={row.id}
        style="right: calc(-1 * var(--GRID-GAP-2) - 1px - var(--param-handle-offset))"
      />
    </div>
  {/each}
</fieldset>
