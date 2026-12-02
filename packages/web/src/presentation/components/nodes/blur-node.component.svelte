<script lang="ts">
  import { Handle, Position, type NodeProps } from "@xyflow/svelte";
  import { PARAMS } from "@xtc-toaster/contract";
  import { NODE_LABELS } from "../../../application";
  import { session, type ViewNodeOf } from "../../state";
  import { Slider } from "../controls";

  let { id, data }: NodeProps<ViewNodeOf<"blur">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.blur}</h6></legend>
  <Slider
    label="radius px"
    hint="radius, px"
    node={id}
    param="radius"
    bounds={PARAMS.blur.radius}
    step={1}
    value={data.radius}
    onchange={(radius) => session.setNodeData(id, { ...data, radius })}
  />
</fieldset>
