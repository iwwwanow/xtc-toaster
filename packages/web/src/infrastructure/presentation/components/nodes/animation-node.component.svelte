<script lang="ts">
  import { t } from "../../../localization";
  import { useUpdateNodeInternals, type NodeProps } from "@xyflow/svelte";
  import { SvelteSet } from "svelte/reactivity";
  import {
    MoveKeyUseCase,
    ParamBoundsOfUseCase,
    RemoveKeyUseCase,
    SetKeyValueUseCase,
    TrackParamUseCase,
  } from "../../../../application";
  import { getEditorSession, type ViewNodeOf } from "../../state";
  import {
    clampToBounds,
    keyFrameFits,
    NODE_LABELS,
    numberField,
    selectedKeyOf,
    selectedTrackOf,
    TimelineZoom,
    trackGroups,
    wholeFrom,
    type SelectedKey,
  } from "../../hooks";
  import { AnimationChannels, AnimationTimeline, AnimationTransport } from "./animation";

  // the animation rules and the timeline's helpers; the store and the stage-5 DI take over the instances
  const moveKey = new MoveKeyUseCase();
  const paramBoundsOf = new ParamBoundsOfUseCase();
  const removeKey = new RemoveKeyUseCase();
  const setKeyValue = new SetKeyValueUseCase();
  const trackParam = new TrackParamUseCase();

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

  let locked = $derived(session.animationLocked);

  // the selected key; it is gone once its track or frame is
  let selected = $state<SelectedKey | null>(null);
  let selectedTrack = $derived(selectedTrackOf(data.tracks, selected));
  let selectedKey = $derived(selectedKeyOf(selectedTrack, selected));

  // typed values stop at the bounds of the linked param; an unlinked track has none
  let selectedBounds = $derived.by(() => {
    const param = selectedTrack && trackParam.execute(session.nodes, session.edges, id, selectedTrack.id);
    return param ? paramBoundsOf.execute(session.groups, param.node, param.param) : null;
  });
  const clampToParam = (value: number) => clampToBounds(value, selectedBounds);

  const moveSelectedKey = (frame: number) => {
    if (!selected) return;
    const tracks = moveKey.execute(data.tracks, selected.track, selected.frame, frame);
    if (!tracks) return;
    setData({ tracks });
    selected = { track: selected.track, frame };
  };

  // a frame another key of the track holds is refused: a typed number overwrites nothing
  const parseKeyFrame = (value: number) =>
    keyFrameFits(selectedTrack, selected, wholeFrom(0)(value));
  const setSelectedValue = (value: number) => {
    if (selected) setData({ tracks: setKeyValue.execute(data.tracks, selected.track, selected.frame, value) });
  };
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

  {#if selected && selectedKey}
    {@const key = selectedKey}
    <div class="animation__settings">
      <label class="field__label_ai-generated" for="{id}-key-frame">{t("animation.keyFrame")}</label>
      <input
        id="{id}-key-frame"
        class="nodrag input_ai-generated input-sm_ai-generated animation__number"
        type="number"
        min="0"
        value={key.frame}
        disabled={locked}
        onchange={numberField(() => key.frame, parseKeyFrame, moveSelectedKey)}
      />
      <label class="field__label_ai-generated" for="{id}-key-value">{t("animation.keyValue")}</label>
      <input
        id="{id}-key-value"
        class="nodrag input_ai-generated input-sm_ai-generated animation__number"
        type="number"
        step="any"
        min={selectedBounds?.min}
        max={selectedBounds?.max}
        value={Number(key.value.toFixed(4))}
        disabled={locked}
        onchange={numberField(() => key.value, clampToParam, setSelectedValue)}
      />
      <button
        class="btn_ai-generated btn-sm_ai-generated"
        type="button"
        disabled={locked}
        onclick={() => {
          setData({ tracks: removeKey.execute(data.tracks, selected!.track, key.frame) });
          selected = null;
        }}>{t("animation.removeKey")}</button
      >
    </div>
  {/if}
</fieldset>
