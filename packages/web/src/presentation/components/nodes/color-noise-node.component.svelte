<script lang="ts">
  import { Handle, Position, type NodeProps } from "@xyflow/svelte";
  import { PARAMS } from "@xtc-toaster/contract";
  import { NODE_LABELS } from "../../hooks";
  import { getEditorSession, type ViewNodeOf } from "../../state";
  import { Slider } from "../controls";

  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"colorNoise">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.colorNoise}</h6></legend>
  <Slider
    label="deviation"
    hint="deviation coefficient, 0–1"
    node={id}
    param="deviationCoefficient"
    bounds={PARAMS.colorNoise.deviationCoefficient}
    step={0.01}
    value={data.deviationCoefficient}
    onchange={(deviationCoefficient) => session.setNodeData(id, { deviationCoefficient })}
  />
</fieldset>
