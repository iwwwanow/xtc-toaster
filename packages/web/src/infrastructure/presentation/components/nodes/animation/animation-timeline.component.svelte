<script lang="ts">
  import { t } from "../../../../localization";
  import { groupKeyFrames, rulerLabels, useTimeline } from "../../../hooks";
  import type { SelectedKey, TimelineZoom } from "../../../hooks";
  import type { ViewNodeOf } from "../../../state";

  // the timeline under the channels: the ruler and the playhead, a row of keys per track. The markup draws the hook's
  // data; the hook (animation-timeline.hook.svelte.ts) owns the scrubbing, the wheel and the key drags.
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

  const timeline = useTimeline({
    id: () => id,
    data: () => data,
    view: () => view,
    setData: (next) => setData(next),
    selected: () => selected,
    select: (next) => (selected = next),
  });
</script>

<div class="animation__timeline nowheel nodrag nopan" bind:clientWidth={view.width} {@attach timeline.wheel}>
  <div
    class="animation__content"
    style:--frame-width="{view.px}px"
    style:width="{view.end * view.px}px"
    role="group"
    aria-label={t("animation.keysAria")}
    bind:this={timeline.content}
    onpointermove={timeline.onkeysmove}
    onpointerup={timeline.onkeysup}
    onpointercancel={timeline.cancelKeys}
  >
    <div
      class="animation__row animation__ruler"
      class:animation__ruler_off={!timeline.canMove}
      role="slider"
      tabindex="-1"
      aria-label={t("animation.playheadAria")}
      aria-valuemin={timeline.win.first}
      aria-valuemax={timeline.win.last}
      aria-valuenow={timeline.frame}
      onpointerdown={timeline.onrulerdown}
      onpointermove={timeline.onrulermove}
      onpointerup={timeline.endScrub}
      onpointercancel={timeline.endScrub}
    >
      {#each rulerLabels(view.end, view.px) as frame (frame)}
        <span class="animation__label" style:left="{view.frameX(frame)}px">{frame}</span>
      {/each}
    </div>
    {#each timeline.shownGroups as group (group.id)}
      {@const open = !collapsed.has(group.id)}
      <!-- mirrors the group's fieldset: the summary row on the legend's line, then the tracks -->
      <div class="animation__group-keys">
        <div class="animation__row animation__keys animation__summary">
          {#each groupKeyFrames(group) as frame (frame)}
            <button
              class="animation__key animation__key_summary"
              class:animation__key_selected={timeline.selected?.frame === frame && group.rows.some(({ track }) => track.id === timeline.selected?.track)}
              class:animation__key_past={frame < timeline.win.first || frame > timeline.win.last}
              type="button"
              style:left="{view.frameX(frame)}px"
              aria-label={t("animation.groupKeysAria", { name: group.name, frame })}
              title={t("animation.groupKeysTitle", { frame, name: group.name })}
              onpointerdown={timeline.onkeypointerdown(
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
                  class:animation__key_selected={timeline.selected?.track === track.id && timeline.selected.frame === key.frame}
                  class:animation__key_past={key.frame < timeline.win.first || key.frame > timeline.win.last}
                  type="button"
                  style:left="{view.frameX(key.frame)}px"
                  aria-label={t("animation.keyAria", { frame: key.frame })}
                  title={t("animation.keyTitle", { frame: key.frame, value: key.value })}
                  onpointerdown={timeline.onkeypointerdown([track.id], key.frame, track.id)}
                ></button>
              {/each}
            </div>
          {/each}
        {/if}
      </div>
    {/each}
    <!-- outside the window: before start, past the end only as far as a key goes -->
    {#if timeline.win.first > 0}
      <div class="animation__past animation__past_before" style:width="{timeline.win.first * view.px}px"></div>
    {/if}
    <div class="animation__past" style:left="{(timeline.win.last + 1) * view.px}px"></div>
    <div class="animation__playhead" style:left="{view.frameX(timeline.frame)}px"></div>
  </div>
</div>
