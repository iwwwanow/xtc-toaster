<script lang="ts">
  import { Handle, Position } from "@xyflow/svelte";
  import { INTERPOLATIONS } from "@xtc-toaster/contract";
  import { t } from "../../../../localization";
  import { useAnimationChannels } from "../../../hooks";
  import type { SelectedKey, TrackGroup } from "../../../hooks";
  import { getEditorSession } from "../../../state";
  import type { ViewNodeOf } from "../../../state";

  // the channels: one row a track, grouped by the node it animates. The markup draws the hook's rows; the hook
  // (animation-channels.hook.svelte.ts) owns the track edits and the row drags.
  let {
    id,
    data,
    groups,
    collapsed,
    toggleGroup,
    setData,
    remeasure,
    selected = $bindable(),
  }: {
    id: string;
    data: ViewNodeOf<"animation">["data"];
    groups: TrackGroup[];
    collapsed: { has(group: string): boolean };
    toggleGroup: (group: string) => void;
    setData: (next: Partial<ViewNodeOf<"animation">["data"]>) => void;
    remeasure: () => void;
    selected: SelectedKey | null;
  } = $props();

  const session = getEditorSession();
  const channels = useAnimationChannels({
    id: () => id,
    data: () => data,
    groups: () => groups,
    collapsed: () => collapsed,
    toggleGroup: (group) => toggleGroup(group),
    setData: (next) => setData(next),
    remeasure: () => remeasure(),
    selected: () => selected,
    select: (next) => (selected = next),
  });
</script>

<!-- outside the scroll: it would clip the handles, they stick out of the node's frame -->
<div class="animation__channels">
  <div class="animation__row animation__head">
    <button
      class="nodrag btn_ai-generated btn-sm_ai-generated btn-dashed_ai-generated"
      type="button"
      title={t("animation.addTrackTitle")}
      data-track-drop
      disabled={channels.locked}
      onclick={channels.onaddtrack}>{t("animation.addTrack")}</button
    >
  </div>
  {#each channels.groups as group (group.id)}
    {@const open = !channels.collapsed.has(group.id)}
    <!-- TODO(uiu): hand-written — a group of tracks in the node frame's look (.frame), nested -->
    <fieldset class="animation__group">
      <legend class="animation__group-legend">
        <button
          class="nodrag animation__toggle"
          type="button"
          title={open ? t("animation.collapse") : t("animation.expand")}
          aria-expanded={open}
          onclick={() => channels.toggle(group.id)}
          ><span class="animation__toggle-mark">{open ? "▾" : "▸"}</span>{group.name}{open ? "" : ` (${group.rows.length})`}</button
        >
      </legend>
      {#if !open}
        <!-- the hidden rows' inputs sit on the legend's line, one over another: their wires still land -->
        {#each group.rows as { track } (track.id)}
          <Handle type="target" position={Position.Left} id={track.id} class="animation__group-handle" />
        {/each}
      {:else}
        {#each group.rows as { track, index, name } (track.id)}
          <div
            class="nodrag animation__row"
            role="listitem"
            style:outline={channels.drag.over === index && channels.drag.dragged !== index ? "1px dashed currentColor" : "none"}
            style:opacity={channels.drag.dragged === index ? 0.4 : 1}
            ondragover={channels.drag.dragover(index)}
            ondrop={channels.drag.drop(index)}
          >
            <!-- the track's input, out of the node's left edge like a layers row's (past the group's frame too) -->
            <Handle type="target" position={Position.Left} id={track.id} class="animation__track-handle" />
            <span
              draggable={!channels.locked}
              role="button"
              tabindex="-1"
              title={t("animation.reorderTitle")}
              style="cursor: grab; user-select: none"
              ondragstart={channels.drag.start(index)}
              ondragend={channels.drag.end}>⠿</span
            >
            <span class="animation__name" title={name}>{name}</span>
            <!-- the track's curve between every two keys (interpolation, 19.11) -->
            <select
              class="select_ai-generated input-sm_ai-generated animation__curve"
              aria-label={t("animation.curveAria", { name })}
              title={t("animation.interpolationTitle")}
              value={track.interpolation ?? "linear"}
              disabled={channels.locked}
              onchange={channels.oncurve(track)}
            >
              {#each INTERPOLATIONS as interpolation (interpolation)}
                <option value={interpolation}>{interpolation.replaceAll("-", " ")}</option>
              {/each}
            </select>
            {#if channels.linked(track)}
              <button
                class="btn_ai-generated btn-sm_ai-generated"
                type="button"
                title={t("animation.addKeyTitle")}
                disabled={!channels.canAddKey(track)}
                onclick={() => channels.onaddkey(track)}>{t("animation.addKey")}</button
              >
            {/if}
            <button
              class="btn_ai-generated btn-sm_ai-generated"
              type="button"
              title={t("animation.removeTrackTitle")}
              disabled={channels.locked}
              onclick={() => channels.onremovetrack(track)}>×</button
            >
          </div>
        {/each}
      {/if}
    </fieldset>
  {/each}
</div>
