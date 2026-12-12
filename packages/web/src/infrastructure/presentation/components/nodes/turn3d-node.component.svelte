<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { PARAMS } from "@xtc-toaster/contract";
  import { NODE_LABELS } from "../../hooks";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";
  import { Slider } from "../controls";

  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"turn3d">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.turn3d}</h6></legend>
  <Slider
    label={t("param.angle")}
    node={id}
    param="angle"
    bounds={PARAMS.turn3d.angle}
    step={1}
    value={data.angle}
    onchange={(angle) => session.setNodeData(id, { ...data, angle })}
  />
  <Slider
    label={t("param.focal")}
    hint={t("param.focalHint")}
    node={id}
    param="focalLength"
    bounds={PARAMS.turn3d.focalLength}
    step={1}
    value={data.focalLength}
    onchange={(focalLength) => session.setNodeData(id, { ...data, focalLength })}
  />
</fieldset>
