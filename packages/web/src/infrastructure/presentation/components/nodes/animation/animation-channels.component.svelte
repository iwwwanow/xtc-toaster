<script lang="ts">
  import { Handle, Position } from "@xyflow/svelte";
  import { INTERPOLATIONS } from "@xtc-toaster/contract";
  import type { AnimationTrack, Interpolation } from "@xtc-toaster/contract";
  import {
    AddKeyUseCase,
    AddTrackUseCase,
    KeyValueAtUseCase,
    MoveRowUseCase,
    SetTrackInterpolationUseCase,
    trackLink,
  } from "web/application";
  import { t } from "../../../../localization";
  import { RowDrag } from "../../../hooks";
  import type { SelectedKey, TrackGroup } from "../../../hooks";
  import { getEditorSession } from "../../../state";
  import type { ViewNodeOf } from "../../../state";

  // the channels: one row a track, grouped by the node it animates. Editing a track (its curve, a key, the row's
  // order) is a rule of the toast; collapsing a group is ui only.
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

  type Data = ViewNodeOf<"animation">["data"];

  const addKey = new AddKeyUseCase();
  const addTrack = new AddTrackUseCase();
  const keyValueAt = new KeyValueAtUseCase();
  const moveRow = new MoveRowUseCase();
  const setTrackInterpolation = new SetTrackInterpolationUseCase();

  const session = getEditorSession();
  let locked = $derived(session.animationLocked);

  // the handles are inside the rows — xyflow re-measures them once the rows change
  const setTracks = (tracks: AnimationTrack[]) => {
    setData({ tracks });
    remeasure();
  };

  const groupOf = (index: number) =>
    groups.find(({ rows }) => rows.some((row) => row.index === index))?.id;

  // a track is dragged inside its group only — across groups the order means nothing
  const drag = new RowDrag(
    "application/x-xtc-animation-track",
    (from, to) => setTracks(moveRow.execute(data.tracks, from, to)),
    (from, to) => groupOf(from) === groupOf(to),
  );

  const addKeyAt = (track: AnimationTrack) => {
    const value = keyValueAt.execute(track, session.frame, session.trackParamValue(id, track.id));
    if (value === null) return;
    setData({ tracks: addKey.execute(data.tracks, track.id, session.frame, value) });
    selected = { track: track.id, frame: session.frame };
  };
</script>

<!-- outside the scroll: it would clip the handles, they stick out of the node's frame -->
<div class="animation__channels">
  <div class="animation__row animation__head">
    <button
      class="nodrag btn_ai-generated btn-sm_ai-generated btn-dashed_ai-generated"
      type="button"
      title={t("animation.addTrackTitle")}
      data-track-drop
      disabled={locked}
      onclick={() => setTracks(addTrack.execute(data.tracks))}>{t("animation.addTrack")}</button
    >
  </div>
  {#each groups as group (group.id)}
    {@const open = !collapsed.has(group.id)}
    <!-- TODO(uiu): hand-written — a group of tracks in the node frame's look (.frame), nested -->
    <fieldset class="animation__group">
      <legend class="animation__group-legend">
        <button
          class="nodrag animation__toggle"
          type="button"
          title={open ? t("animation.collapse") : t("animation.expand")}
          aria-expanded={open}
          onclick={() => toggleGroup(group.id)}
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
          {@const linked = trackLink(session.edges, id, track.id) !== undefined}
          <div
            class="nodrag animation__row"
            role="listitem"
            style:outline={drag.over === index && drag.dragged !== index ? "1px dashed currentColor" : "none"}
            style:opacity={drag.dragged === index ? 0.4 : 1}
            ondragover={drag.dragover(index)}
            ondrop={drag.drop(index)}
          >
            <!-- the track's input, out of the node's left edge like a layers row's (past the group's frame too) -->
            <Handle type="target" position={Position.Left} id={track.id} class="animation__track-handle" />
            <span
              draggable={!locked}
              role="button"
              tabindex="-1"
              title={t("animation.reorderTitle")}
              style="cursor: grab; user-select: none"
              ondragstart={drag.start(index)}
              ondragend={drag.end}>⠿</span
            >
            <span class="animation__name" title={name}>{name}</span>
            <!-- the track's curve between every two keys (interpolation, 19.11) -->
            <select
              class="select_ai-generated input-sm_ai-generated animation__curve"
              aria-label={t("animation.curveAria", { name })}
              title={t("animation.interpolationTitle")}
              value={track.interpolation ?? "linear"}
              disabled={locked}
              onchange={({ currentTarget }) =>
                setData({ tracks: setTrackInterpolation.execute(data.tracks, track.id, currentTarget.value as Interpolation) })}
            >
              {#each INTERPOLATIONS as interpolation (interpolation)}
                <option value={interpolation}>{interpolation.replaceAll("-", " ")}</option>
              {/each}
            </select>
            {#if linked}
              <button
                class="btn_ai-generated btn-sm_ai-generated"
                type="button"
                title={t("animation.addKeyTitle")}
                disabled={locked || track.keys.some((key) => key.frame === session.frame)}
                onclick={() => addKeyAt(track)}>{t("animation.addKey")}</button>
              >
            {/if}
            <button
              class="btn_ai-generated btn-sm_ai-generated"
              type="button"
              title={t("animation.removeTrackTitle")}
              disabled={locked}
              onclick={() => {
                session.removeTrack(id, track.id);
                remeasure();
              }}>×</button
            >
          </div>
        {/each}
      {/if}
    </fieldset>
  {/each}
</div>
