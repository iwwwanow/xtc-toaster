<script lang="ts">
  import { ANIMATION_FPS, timelineWindow } from "@xtc-toaster/contract";
  import { t } from "../../../../localization";
  import {
    clampPlayhead,
    movePlayhead,
    nextKeyFrame,
    numberField,
    prevKeyFrame,
    wholeFrom,
    windowFrom,
  } from "../../../hooks";
  import type { TimelineZoom } from "../../../hooks";
  import { getEditorSession } from "../../../state";
  import type { ViewNodeOf } from "../../../state";

  // blender's timeline header: the transport, the frame and the window's range on the right. Text buttons instead of
  // its icons, the key in the title.
  let { id, data, view }: { id: string; data: ViewNodeOf<"animation">["data"]; view: TimelineZoom } = $props();

  type Data = ViewNodeOf<"animation">["data"];

  const session = getEditorSession();
  const setData = (next: Partial<Data>) => session.setNodeData(id, { ...data, ...next });

  let win = $derived(timelineWindow(data));
  let locked = $derived(session.animationLocked);
  // the playhead moves while a render runs (latest-wins), not during an export
  let canMove = $derived(session.connected && session.exporting === null);

  // the transport: every move stops play and stays in the window; null — nowhere to go
  const go = (frame: number | null) => movePlayhead(session, data, frame, canMove);
  let prevKey = $derived(prevKeyFrame(data, session.frame));
  let nextKey = $derived(nextKeyFrame(data, session.frame));

  // a new window from its first and last frame; start 0 leaves the toast (setNodeData — setData would keep the field)
  const setWindow = (first: number, last: number) => {
    const { start: _, ...rest } = data;
    session.setNodeData(id, { ...rest, ...windowFrom(first, last) });
  };
  // off leaves the toast — setData merges, it would keep the old field
  const setCycle = (on: boolean) => {
    const { cycle: _, ...rest } = data;
    session.setNodeData(id, on ? { ...rest, cycle: true } : rest);
  };
</script>

<div class="animation__header">
  <div class="animation__transport">
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.startTitle")} disabled={!canMove} onclick={() => go(win.first)}>{t("animation.start")}</button>
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.prevKeyTitle")} disabled={!canMove || prevKey === null} onclick={() => go(prevKey)}>{t("animation.prevKey")}</button>
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.frameBackTitle")} disabled={!canMove} onclick={() => go(session.frame - 1)}>{t("animation.frameBack")}</button>
    <button
      class="nodrag btn_ai-generated btn-sm_ai-generated animation__play"
      type="button"
      title={session.playing ? t("animation.stopTitle") : t("animation.playTitle")}
      disabled={!session.playing && (locked || !session.canRender)}
      onclick={() => session.togglePlay()}>{session.playing ? t("animation.stop") : t("animation.play")}</button
    >
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.frameForwardTitle")} disabled={!canMove} onclick={() => go(session.frame + 1)}>{t("animation.frameForward")}</button>
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.nextKeyTitle")} disabled={!canMove || nextKey === null} onclick={() => go(nextKey)}>{t("animation.nextKey")}</button>
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.endTitle")} disabled={!canMove} onclick={() => go(win.last)}>{t("animation.end")}</button>
  </div>
  <label class="field__label_ai-generated" for="{id}-frame">{t("animation.frame")}</label>
  <input
    id="{id}-frame"
    class="nodrag input_ai-generated input-sm_ai-generated animation__number"
    type="number"
    min={win.first}
    max={win.last}
    value={session.frame}
    disabled={!canMove}
    onchange={numberField(() => session.frame, wholeFrom(win.first, win.last), go)}
  />
  <label class="field__label_ai-generated" for="{id}-fps">{t("animation.fps")}</label>
  <input
    id="{id}-fps"
    class="nodrag input_ai-generated input-sm_ai-generated animation__number"
    type="number"
    min={ANIMATION_FPS.min}
    max={ANIMATION_FPS.max}
    value={data.fps}
    disabled={locked}
    onchange={numberField(() => data.fps, wholeFrom(ANIMATION_FPS.min, ANIMATION_FPS.max), (fps) => setData({ fps }))}
  />
  <!-- the window, both ends included: start keeps the end, the end keeps the start -->
  <label class="field__label_ai-generated" for="{id}-start" title={t("animation.startInputTitle")}>{t("animation.start")}</label>
  <input
    id="{id}-start"
    class="nodrag input_ai-generated input-sm_ai-generated animation__number"
    type="number"
    min="0"
    max={win.last}
    value={win.first}
    disabled={locked}
    onchange={numberField(() => win.first, wholeFrom(0, win.last), (first) => setWindow(first, win.last))}
  />
  <label class="field__label_ai-generated" for="{id}-end" title={t("animation.endInputTitle")}>{t("animation.end")}</label>
  <input
    id="{id}-end"
    class="nodrag input_ai-generated input-sm_ai-generated animation__number"
    type="number"
    min={win.first}
    value={win.last}
    disabled={locked}
    onchange={numberField(() => win.last, wholeFrom(win.first), (last) => setWindow(win.first, last))}
  />
  <!-- the window goes round: a delay before start reads the cycle before — a trail loops seamlessly (19.11) -->
  <label class="nodrag checkbox_ai-generated" title={t("animation.cycleTitle")}>
    <input type="checkbox" checked={data.cycle === true} disabled={locked} onchange={({ currentTarget }) => setCycle(currentTarget.checked)} />
    {t("animation.cycle")}
  </label>
  <button
    class="nodrag btn_ai-generated btn-sm_ai-generated"
    type="button"
    title={t("animation.fitTitle")}
    disabled={view.zoom === null}
    onclick={() => view.reset()}>{t("animation.fit")}</button
  >
</div>
