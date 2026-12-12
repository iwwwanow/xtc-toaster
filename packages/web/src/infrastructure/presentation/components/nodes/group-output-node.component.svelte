<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import type { ViewNodeOf } from "../../state";

  // inside a group: the picture its instance gives out — pixels only, the exposed params are the group input's rows;
  // one per group, never deleted
  let {}: NodeProps<ViewNodeOf<"groupOutput">> = $props();
</script>

<Handle type="target" position={Position.Left} />
<fieldset class="frame">
  <legend><h6>{t("group.output")}</h6></legend>
  <div class="field__hint_ai-generated">{t("group.outputHint")}</div>
</fieldset>
