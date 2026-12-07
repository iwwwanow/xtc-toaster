<script lang="ts">
  import { t } from "../../../localization";
  import { useUpdateNodeInternals, type NodeProps } from "@xyflow/svelte";
  import { tick } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { timelineWindow } from "@xtc-toaster/contract";
  import {
    MoveKeyUseCase,
    MoveKeysUseCase,
    ParamBoundsOfUseCase,
    RemoveKeyUseCase,
    SetKeyValueUseCase,
    TimelineEndUseCase,
    TrackParamUseCase,
  } from "../../../../application";
  import { getEditorSession, type ViewNodeOf } from "../../state";
  import {
    blockedFrames,
    clampToBounds,
    dragKeyTo,
    frameAt,
    groupKeyFrames,
    keyFrameFits,
    localX,
    movePlayhead,
    NODE_LABELS,
    numberField,
    rulerLabels,
    selectedKeyOf,
    selectedTrackOf,
    TimelineZoom,
    trackGroups,
    wholeFrom,
    type SelectedKey,
  } from "../../hooks";
  import { DRAG_THRESHOLD } from "../controls";
  import { AnimationChannels, AnimationTransport } from "./animation";

  // the animation rules and the timeline's helpers; the store and the stage-5 DI take over the instances
  const moveKey = new MoveKeyUseCase();
  const moveKeys = new MoveKeysUseCase();
  const paramBoundsOf = new ParamBoundsOfUseCase();
  const removeKey = new RemoveKeyUseCase();
  const setKeyValue = new SetKeyValueUseCase();
  const timelineEnd = new TimelineEndUseCase();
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

  let end = $derived(timelineEnd.execute(data));
  // the window (19.11, blender's start / end): what plays, renders, exports and, with `cycle`, goes round
  let win = $derived(timelineWindow(data));
  // zoom — px a frame takes: fit (blender's View All) until Ctrl+wheel sets one; the header's `fit` goes back to fit
  const view = new TimelineZoom(() => end);

  let locked = $derived(session.animationLocked);
  // the playhead moves while a render runs (latest-wins), not during an export
  let canMove = $derived(session.connected && session.exporting === null);

  // scrubbing, blender's: press on the ruler and drag — every whole frame passed is rendered (latest-wins)
  let scrubbing = false;
  const go = (frame: number | null) => movePlayhead(session, data, frame, canMove);
  const scrubTo = (event: PointerEvent & { currentTarget: HTMLElement }) =>
    go(frameAt(localX(event.clientX, event.currentTarget), view.px));
  const onrulerdown = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (!canMove || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrubbing = true;
    scrubTo(event);
  };
  const onrulermove = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (scrubbing) scrubTo(event);
  };

  // the wheel over the timeline scrolls it sideways (the node's own area takes it from the canvas — nowheel, and
  // there is nothing to scroll vertically); Ctrl+wheel zooms around the cursor's frame. Not passive: it must stop
  // the browser's own Ctrl+wheel page zoom
  const wheel = (element: HTMLElement) => {
    const onwheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        if (event.deltaX === 0) element.scrollLeft += event.deltaY;
        return;
      }
      event.preventDefault();
      const cursor = localX(event.clientX, element);
      const at = (element.scrollLeft + cursor) / view.px;
      view.step(event.deltaY < 0 ? 1 : -1);
      void tick().then(() => (element.scrollLeft = at * view.px - cursor));
    };
    element.addEventListener("wheel", onwheel, { passive: false });
    return () => element.removeEventListener("wheel", onwheel);
  };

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
  // Dragging keys: a diamond of a track, or a summary diamond — every key its group has on that frame. Pressed, the
  // pointer is caught by the timeline's content (the diamonds are re-keyed by frame as they move); past
  // DRAG_THRESHOLD it's a drag, else a click that selects. Shown moved while dragging, written on release — one
  // render, not one per frame passed
  let content = $state<HTMLElement>();
  type KeyDrag = { ids: string[]; from: number; to: number; x: number; dragging: boolean; blocked: Set<number>; select: string | null };
  let keyDrag = $state<KeyDrag | null>(null);
  let shownTracks = $derived(
    keyDrag?.dragging && keyDrag.to !== keyDrag.from
      ? (moveKeys.execute(data.tracks, keyDrag.ids, keyDrag.from, keyDrag.to) ?? data.tracks)
      : data.tracks,
  );
  let shownGroups = $derived(trackGroups(session.nodes, session.edges, id, shownTracks, session.groups));

  const onkeydown = (ids: string[], frame: number, select: string | null) => (event: PointerEvent) => {
    if (locked || event.button !== 0 || !content) return;
    event.stopPropagation();
    content.setPointerCapture(event.pointerId);
    keyDrag = { ids, from: frame, to: frame, x: event.clientX, dragging: false, blocked: blockedFrames(data.tracks, ids, frame), select };
  };
  const onkeysmove = (event: PointerEvent) => {
    if (!keyDrag || !content) return;
    if (!keyDrag.dragging && Math.abs(event.clientX - keyDrag.x) < DRAG_THRESHOLD) return;
    keyDrag.dragging = true;
    keyDrag.to = dragKeyTo(keyDrag.blocked, keyDrag.to, frameAt(localX(event.clientX, content), view.px));
  };
  const onkeysup = () => {
    const drag = keyDrag;
    keyDrag = null;
    if (!drag) return;
    if (!drag.dragging) {
      if (drag.select) selected = { track: drag.select, frame: drag.from };
      return;
    }
    const tracks = drag.to === drag.from ? null : moveKeys.execute(data.tracks, drag.ids, drag.from, drag.to);
    if (!tracks) return;
    setData({ tracks });
    // the selected key goes with it
    if (selected && drag.ids.includes(selected.track) && selected.frame === drag.from) selected = { ...selected, frame: drag.to };
    else if (drag.select) selected = { track: drag.select, frame: drag.to };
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
    <div class="animation__timeline nowheel nodrag nopan" bind:clientWidth={view.width} {@attach wheel}>
      <div
        class="animation__content"
        style:--frame-width="{view.px}px"
        style:width="{end * view.px}px"
        role="group"
        aria-label={t("animation.keysAria")}
        bind:this={content}
        onpointermove={onkeysmove}
        onpointerup={onkeysup}
        onpointercancel={() => (keyDrag = null)}
      >
        <div
          class="animation__row animation__ruler"
          class:animation__ruler_off={!canMove}
          role="slider"
          tabindex="-1"
          aria-label={t("animation.playheadAria")}
          aria-valuemin={win.first}
          aria-valuemax={win.last}
          aria-valuenow={session.frame}
          onpointerdown={onrulerdown}
          onpointermove={onrulermove}
          onpointerup={() => (scrubbing = false)}
          onpointercancel={() => (scrubbing = false)}
        >
          {#each rulerLabels(end, view.px) as frame (frame)}
            <span class="animation__label" style:left="{view.frameX(frame)}px">{frame}</span>
          {/each}
        </div>
        {#each shownGroups as group (group.id)}
          {@const open = !collapsed.has(group.id)}
          <!-- mirrors the group's fieldset: the summary row on the legend's line, then the tracks -->
          <div class="animation__group-keys">
            <div class="animation__row animation__keys animation__summary">
              {#each groupKeyFrames(group) as frame (frame)}
                <button
                  class="animation__key animation__key_summary"
                  class:animation__key_selected={selected?.frame === frame && group.rows.some(({ track }) => track.id === selected?.track)}
                  class:animation__key_past={frame < win.first || frame > win.last}
                  type="button"
                  style:left="{view.frameX(frame)}px"
                  aria-label={t("animation.groupKeysAria", { name: group.name, frame })}
                  title={t("animation.groupKeysTitle", { frame, name: group.name })}
                  onpointerdown={onkeydown(
                    group.rows.map(({ track }) => track.id),
                    frame,
                    null,
                  )}
                ></button>
              {/each}
            </div>
            {#if open}
              {#each group.rows as { track } (track.id)}
                <div class="animation__row animation__keys">
                  {#if track.keys.length > 1}
                    {@const frames = track.keys.map((key) => key.frame)}
                    <div
                      class="animation__span"
                      style:left="{view.frameX(Math.min(...frames))}px"
                      style:width="{(Math.max(...frames) - Math.min(...frames)) * view.px}px"
                    ></div>
                  {/if}
                  {#each track.keys as key (key.frame)}
                    <button
                      class="animation__key"
                      class:animation__key_selected={selected?.track === track.id && selected.frame === key.frame}
                      class:animation__key_past={key.frame < win.first || key.frame > win.last}
                      type="button"
                      style:left="{view.frameX(key.frame)}px"
                      aria-label={t("animation.keyAria", { frame: key.frame })}
                      title={t("animation.keyTitle", { frame: key.frame, value: key.value })}
                      onpointerdown={onkeydown([track.id], key.frame, track.id)}
                    ></button>
                  {/each}
                </div>
              {/each}
            {/if}
          </div>
        {/each}
        <!-- outside the window: before start, past the end only as far as a key goes -->
        {#if win.first > 0}
          <div class="animation__past animation__past_before" style:width="{win.first * view.px}px"></div>
        {/if}
        <div class="animation__past" style:left="{(win.last + 1) * view.px}px"></div>
        <div class="animation__playhead" style:left="{view.frameX(session.frame)}px"></div>
      </div>
    </div>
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
