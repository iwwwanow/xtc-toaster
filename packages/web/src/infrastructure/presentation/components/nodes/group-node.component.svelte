<script lang="ts">
  import { t } from "../../../localization";
  import { Handle, Position } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { ExposedParamsUseCase } from "web/application";
  import { exposedParamLabel } from "../../hooks";
  import { getEditorSession } from "../../state";
  import { stepOf } from "../../utils";
  import type { ViewNodeOf } from "../../state";
  import { Slider } from "../controls";

  const exposedParams = new ExposedParamsUseCase();

  // A group's instance: its group's inside stands behind it (expanded for the render), one pixel input and output, a
  // field per exposed param — this instance's own value, else the inner node's — wired out like any param. Every
  // instance shares the inside: double click or `open` goes into it
  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"group">> = $props();

  let group = $derived(session.groups.find(({ id }) => id === data.group));
  let params = $derived(exposedParams.execute(session.groups, group));

  const open = () => session.openView(data.group);
  // a double click on a field types into it — only the frame itself opens the group
  const ondblclick = (event: MouseEvent) => {
    if (!(event.target instanceof Element) || !event.target.closest(".nodrag")) open();
  };
</script>

<Handle type="target" position={Position.Left} />
<Handle type="source" position={Position.Right} />
<!-- svelte-ignore a11y_no_noninteractive_element_interactions — `open` is the keyboard's way in -->
<fieldset class="frame" {ondblclick}>
  <legend><h6>{group?.name ?? t("label.group")}</h6></legend>
  {#each params as param (param.id)}
    {@const label = exposedParamLabel(param, session.groups, group?.nodes ?? [])}
    <Slider
      {label}
      hint={t("param.instanceHint", { label })}
      node={id}
      param={param.id}
      bounds={param.bounds}
      step={stepOf(param.bounds, param.type)}
      value={data.params?.[param.id] ?? param.value}
      onchange={(value) => session.setNodeData(id, { ...data, params: { ...data.params, [param.id]: value } })}
    />
  {/each}
  <button class="nodrag btn_ai-generated btn-sm_ai-generated" title={t("group.openTitle")} onclick={open}
    >{t("selection.open")}</button
  >
</fieldset>
