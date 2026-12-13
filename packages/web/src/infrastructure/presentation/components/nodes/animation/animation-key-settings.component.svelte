<script lang="ts">
  import { t } from "../../../../localization";
  import { numberField, useKeySettings } from "../../../hooks";
  import type { SelectedKey } from "../../../hooks";
  import type { ViewNodeOf } from "../../../state";

  // the selected key's own row: its frame and value, both typed, and remove. The markup draws the hook's state; the
  // hook (animation-key-settings.hook.svelte.ts) writes the toast.
  let {
    id,
    data,
    setData,
    selected = $bindable(),
  }: {
    id: string;
    data: ViewNodeOf<"animation">["data"];
    setData: (next: Partial<ViewNodeOf<"animation">["data"]>) => void;
    selected: SelectedKey | null;
  } = $props();

  const settings = useKeySettings({
    id: () => id,
    data: () => data,
    setData: (next) => setData(next),
    selected: () => selected,
    select: (next) => (selected = next),
  });
</script>

{#if settings.selected && settings.selectedKey}
  {@const key = settings.selectedKey}
  <div class="animation__settings">
    <label class="field__label_ai-generated" for="{id}-key-frame">{t("animation.keyFrame")}</label>
    <input
      id="{id}-key-frame"
      class="nodrag input_ai-generated input-sm_ai-generated animation__number"
      type="number"
      min="0"
      value={key.frame}
      disabled={settings.locked}
      onchange={numberField(() => key.frame, settings.parseKeyFrame, settings.moveSelectedKey)}
    />
    <label class="field__label_ai-generated" for="{id}-key-value">{t("animation.keyValue")}</label>
    <input
      id="{id}-key-value"
      class="nodrag input_ai-generated input-sm_ai-generated animation__number"
      type="number"
      step="any"
      min={settings.selectedBounds?.min}
      max={settings.selectedBounds?.max}
      value={Number(key.value.toFixed(4))}
      disabled={settings.locked}
      onchange={numberField(() => key.value, settings.clampToParam, settings.setSelectedValue)}
    />
    <button
      class="btn_ai-generated btn-sm_ai-generated"
      type="button"
      disabled={settings.locked}
      onclick={settings.removeSelected}>{t("animation.removeKey")}</button
    >
  </div>
{/if}
