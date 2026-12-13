<script lang="ts">
  import { ANIMATION_FPS } from "@xtc-toaster/contract";
  import { t } from "../../../../localization";
  import { numberField, useAnimationTransport, wholeFrom } from "../../../hooks";
  import type { TimelineZoom } from "../../../hooks";
  import type { ViewNodeOf } from "../../../state";

  // blender's timeline header: the transport, the frame and the window's range on the right. Text buttons instead of
  // its icons, the key in the title. The markup draws the hook's state; the hook
  // (animation-transport.hook.svelte.ts) moves the playhead and writes the toast.
  let { id, data, view }: { id: string; data: ViewNodeOf<"animation">["data"]; view: TimelineZoom } = $props();

  const transport = useAnimationTransport({
    id: () => id,
    data: () => data,
    view: () => view,
  });
</script>

<div class="animation__header">
  <div class="animation__transport">
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.startTitle")} disabled={!transport.canMove} onclick={() => transport.go(transport.win.first)}>{t("animation.start")}</button>
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.prevKeyTitle")} disabled={!transport.canMove || transport.prevKey === null} onclick={() => transport.go(transport.prevKey)}>{t("animation.prevKey")}</button>
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.frameBackTitle")} disabled={!transport.canMove} onclick={() => transport.go(transport.frame - 1)}>{t("animation.frameBack")}</button>
    <button
      class="nodrag btn_ai-generated btn-sm_ai-generated animation__play"
      type="button"
      title={transport.playing ? t("animation.stopTitle") : t("animation.playTitle")}
      disabled={!transport.playing && (transport.locked || !transport.canRender)}
      onclick={transport.togglePlay}>{transport.playing ? t("animation.stop") : t("animation.play")}</button
    >
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.frameForwardTitle")} disabled={!transport.canMove} onclick={() => transport.go(transport.frame + 1)}>{t("animation.frameForward")}</button>
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.nextKeyTitle")} disabled={!transport.canMove || transport.nextKey === null} onclick={() => transport.go(transport.nextKey)}>{t("animation.nextKey")}</button>
    <button class="nodrag btn_ai-generated btn-sm_ai-generated" type="button" title={t("animation.endTitle")} disabled={!transport.canMove} onclick={() => transport.go(transport.win.last)}>{t("animation.end")}</button>
  </div>
  <label class="field__label_ai-generated" for="{id}-frame">{t("animation.frame")}</label>
  <input
    id="{id}-frame"
    class="nodrag input_ai-generated input-sm_ai-generated animation__number"
    type="number"
    min={transport.win.first}
    max={transport.win.last}
    value={transport.frame}
    disabled={!transport.canMove}
    onchange={numberField(() => transport.frame, wholeFrom(transport.win.first, transport.win.last), transport.go)}
  />
  <label class="field__label_ai-generated" for="{id}-fps">{t("animation.fps")}</label>
  <input
    id="{id}-fps"
    class="nodrag input_ai-generated input-sm_ai-generated animation__number"
    type="number"
    min={ANIMATION_FPS.min}
    max={ANIMATION_FPS.max}
    value={data.fps}
    disabled={transport.locked}
    onchange={numberField(() => data.fps, wholeFrom(ANIMATION_FPS.min, ANIMATION_FPS.max), transport.setFps)}
  />
  <!-- the window, both ends included: start keeps the end, the end keeps the start -->
  <label class="field__label_ai-generated" for="{id}-start" title={t("animation.startInputTitle")}>{t("animation.start")}</label>
  <input
    id="{id}-start"
    class="nodrag input_ai-generated input-sm_ai-generated animation__number"
    type="number"
    min="0"
    max={transport.win.last}
    value={transport.win.first}
    disabled={transport.locked}
    onchange={numberField(() => transport.win.first, wholeFrom(0, transport.win.last), (first) => transport.setWindow(first, transport.win.last))}
  />
  <label class="field__label_ai-generated" for="{id}-end" title={t("animation.endInputTitle")}>{t("animation.end")}</label>
  <input
    id="{id}-end"
    class="nodrag input_ai-generated input-sm_ai-generated animation__number"
    type="number"
    min={transport.win.first}
    value={transport.win.last}
    disabled={transport.locked}
    onchange={numberField(() => transport.win.last, wholeFrom(transport.win.first), (last) => transport.setWindow(transport.win.first, last))}
  />
  <!-- the window goes round: a delay before start reads the cycle before — a trail loops seamlessly (19.11) -->
  <label class="nodrag checkbox_ai-generated" title={t("animation.cycleTitle")}>
    <input type="checkbox" checked={data.cycle === true} disabled={transport.locked} onchange={({ currentTarget }) => transport.setCycle(currentTarget.checked)} />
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
