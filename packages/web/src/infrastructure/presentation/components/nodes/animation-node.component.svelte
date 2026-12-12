<script lang="ts">
  import { useUpdateNodeInternals } from "@xyflow/svelte";
  import type { NodeProps } from "@xyflow/svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { getEditorSession } from "../../state";
  import type { ViewNodeOf } from "../../state";
  import { NODE_LABELS, TimelineZoom, trackGroups } from "../../hooks";
  import type { SelectedKey } from "../../hooks";
  import {
    AnimationChannels,
    AnimationKeySettings,
    AnimationTimeline,
    AnimationTransport,
  } from "./animation";

  // the store of the editor this node is drawn in (editor.context.ts)
  const session = getEditorSession();
  let { id, data }: NodeProps<ViewNodeOf<"animation">> = $props();

  type Data = ViewNodeOf<"animation">["data"];
  const setData = (next: Partial<Data>) => session.setNodeData(id, { ...data, ...next });

  // the handles are inside the rows — xyflow re-measures them once the rows change
  const updateNodeInternals = useUpdateNodeInternals();
  const remeasure = () => queueMicrotask(() => updateNodeInternals(id));

  // tracks grouped by the node they animate (blender's channel groups); a collapsed group keeps its summary row,
  // its tracks' handles move onto the legend's line. Collapsing is ui only, not in the toast
  let groups = $derived(trackGroups(session.nodes, session.edges, id, data.tracks, session.groups));
  const collapsed = new SvelteSet<string>();
  const toggleGroup = (group: string) => {
    if (!collapsed.delete(group)) collapsed.add(group);
    remeasure();
  };

  // zoom — px a frame takes: fit (blender's View All) until Ctrl+wheel sets one; the header's `fit` goes back to fit.
  // The timeline draws by it, the transport resets it
  const view = new TimelineZoom(() => data);

  // the selected key; it is gone once its track or frame is
  let selected = $state<SelectedKey | null>(null);
</script>

<fieldset class="frame frame_span-6 animation">
  <legend><h6>{NODE_LABELS.animation}</h6></legend>

  <AnimationTransport {id} {data} {view} />

  <div class="animation__body">
    <AnimationChannels
      {id}
      {data}
      {groups}
      {collapsed}
      {toggleGroup}
      {setData}
      {remeasure}
      bind:selected
    />
    <AnimationTimeline {id} {data} {collapsed} {view} {setData} bind:selected />
  </div>

  <AnimationKeySettings {id} {data} {setData} bind:selected />
</fieldset>
