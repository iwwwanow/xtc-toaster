<script lang="ts">
  import { tick } from "svelte";
  import { timelineWindow } from "@xtc-toaster/contract";
  import { MoveKeysUseCase } from "../../../../../application";
  import { t } from "../../../../localization";
  import {
    blockedFrames,
    dragKeyTo,
    frameAt,
    groupKeyFrames,
    localX,
    movePlayhead,
    rulerLabels,
    trackGroups,
    type SelectedKey,
    type TimelineZoom,
  } from "../../../hooks";
  import { getEditorSession, type ViewNodeOf } from "../../../state";
  import { DRAG_THRESHOLD } from "../../controls";

  // the timeline under the channels: the ruler and the playhead, a row of keys per track. Zooming and scrolling are
  // ui only; moving the playhead and dragging a key are the toast's — the timeline writes them back.
  let {
    id,
    data,
    collapsed,
    view,
    setData,
    selected = $bindable(),
  }: {
    id: string;
    data: ViewNodeOf<"animation">["data"];
    collapsed: { has(group: string): boolean };
    view: TimelineZoom;
    setData: (next: Partial<ViewNodeOf<"animation">["data"]>) => void;
    selected: SelectedKey | null;
  } = $props();

  const moveKeys = new MoveKeysUseCase();

  const session = getEditorSession();
  let win = $derived(timelineWindow(data));
  let canMove = $derived(session.connected && session.exporting === null);
  let locked = $derived(session.animationLocked);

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

  const onkeypointerdown = (ids: string[], frame: number, select: string | null) => (event: PointerEvent) => {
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
</script>

<div class="animation__timeline nowheel nodrag nopan" bind:clientWidth={view.width} {@attach wheel}>
  <div
    class="animation__content"
    style:--frame-width="{view.px}px"
    style:width="{view.end * view.px}px"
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
      {#each rulerLabels(view.end, view.px) as frame (frame)}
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
              onpointerdown={onkeypointerdown(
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
                  onpointerdown={onkeypointerdown([track.id], key.frame, track.id)}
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
