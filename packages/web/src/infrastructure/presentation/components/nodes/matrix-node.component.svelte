<script lang="ts">
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { NODE_LABELS } from "../../hooks";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";

  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"matrix">> = $props();

  // a field left empty or unparsable keeps the old number — the graph only takes finite numbers
  const onchange = (index: number, { currentTarget }: Event & { currentTarget: HTMLInputElement }) => {
    const value = currentTarget.valueAsNumber;
    if (!Number.isFinite(value)) return void (currentTarget.value = String(data.matrix[index]));
    session.setNodeData(id, { matrix: data.matrix.map((old, i) => (i === index ? value : old)) });
  };
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.matrix}</h6></legend>
  <!-- raw 3×3, row-major, px of the image: [x, y, 1] · H — the last row is the translation -->
  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--GRID-GAP-4)">
    {#each data.matrix as value, index (index)}
      <input
        class="nodrag input_ai-generated input-sm_ai-generated"
        type="number"
        step="any"
        {value}
        disabled={session.locked}
        onchange={(event) => onchange(index, event)}
      />
    {/each}
  </div>
</fieldset>
