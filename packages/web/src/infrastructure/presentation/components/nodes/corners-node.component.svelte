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
  let { id, data }: NodeProps<ViewNodeOf<"corners">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<fieldset class="frame">
  <legend><h6>{NODE_LABELS.corners}</h6></legend>
  <Slider
    label={t("param.topLeftX")}
    hint={t("param.topLeftXHint")}
    node={id}
    param="topLeftX"
    bounds={PARAMS.corners.topLeftX}
    step={1}
    value={data.topLeftX}
    onchange={(topLeftX) => session.setNodeData(id, { ...data, topLeftX })}
  />
  <Slider
    label={t("param.topLeftY")}
    hint={t("param.topLeftYHint")}
    node={id}
    param="topLeftY"
    bounds={PARAMS.corners.topLeftY}
    step={1}
    value={data.topLeftY}
    onchange={(topLeftY) => session.setNodeData(id, { ...data, topLeftY })}
  />
  <Slider
    label={t("param.topRightX")}
    hint={t("param.topRightXHint")}
    node={id}
    param="topRightX"
    bounds={PARAMS.corners.topRightX}
    step={1}
    value={data.topRightX}
    onchange={(topRightX) => session.setNodeData(id, { ...data, topRightX })}
  />
  <Slider
    label={t("param.topRightY")}
    hint={t("param.topRightYHint")}
    node={id}
    param="topRightY"
    bounds={PARAMS.corners.topRightY}
    step={1}
    value={data.topRightY}
    onchange={(topRightY) => session.setNodeData(id, { ...data, topRightY })}
  />
  <Slider
    label={t("param.bottomRightX")}
    hint={t("param.bottomRightXHint")}
    node={id}
    param="bottomRightX"
    bounds={PARAMS.corners.bottomRightX}
    step={1}
    value={data.bottomRightX}
    onchange={(bottomRightX) => session.setNodeData(id, { ...data, bottomRightX })}
  />
  <Slider
    label={t("param.bottomRightY")}
    hint={t("param.bottomRightYHint")}
    node={id}
    param="bottomRightY"
    bounds={PARAMS.corners.bottomRightY}
    step={1}
    value={data.bottomRightY}
    onchange={(bottomRightY) => session.setNodeData(id, { ...data, bottomRightY })}
  />
  <Slider
    label={t("param.bottomLeftX")}
    hint={t("param.bottomLeftXHint")}
    node={id}
    param="bottomLeftX"
    bounds={PARAMS.corners.bottomLeftX}
    step={1}
    value={data.bottomLeftX}
    onchange={(bottomLeftX) => session.setNodeData(id, { ...data, bottomLeftX })}
  />
  <Slider
    label={t("param.bottomLeftY")}
    hint={t("param.bottomLeftYHint")}
    node={id}
    param="bottomLeftY"
    bounds={PARAMS.corners.bottomLeftY}
    step={1}
    value={data.bottomLeftY}
    onchange={(bottomLeftY) => session.setNodeData(id, { ...data, bottomLeftY })}
  />
</fieldset>
