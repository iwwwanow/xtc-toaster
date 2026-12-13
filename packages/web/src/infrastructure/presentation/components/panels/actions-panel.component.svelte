<script lang="ts">
  import { Panel } from "@xyflow/svelte";
  import { untrack } from "svelte";
  import { ANIMATION_FORMATS } from "@xtc-toaster/contract";
  import type { AnimationFormat } from "@xtc-toaster/contract";
  import { t } from "../../../localization";
  import { useActionsPanel } from "../../hooks";
  import type { Session } from "../../state";
  import { errorText } from "../../utils";

  let { session }: { session: Session } = $props();

  // the panel's behaviour is the hook's; this file is its markup
  const panel = useActionsPanel(untrack(() => session));
</script>

<Panel position="top-right" style="display: flex; flex-direction: column; align-items: stretch; gap: var(--GRID-GAP-4)">
  <div class="history-buttons">
    <button class="btn_ai-generated" title={t("actions.undoTitle")} disabled={!session.canUndo || session.exporting !== null} onclick={() => session.undo()}>{t("actions.undo")}</button>
    <button class="btn_ai-generated" title={t("actions.redoTitle")} disabled={!session.canRedo || session.exporting !== null} onclick={() => session.redo()}>{t("actions.redo")}</button>
  </div>
  <!-- the last render's failure lives on the output node too; the panel is always on screen -->
  {#if session.renderError}
    <div class="field__error_ai-generated">{errorText(session.renderError)}</div>
  {/if}
  <button class="btn_ai-generated" disabled={session.locked || !session.rendered} onclick={() => session.download()}>{t("actions.downloadPng")}</button>
  <!-- TODO(uiu): hand-written — uiu has no button group / dropdown: the render button and its ▾ side by side -->
  <div class="export-group">
    <span class="tooltip_ai-generated tooltip-left export-group__main">
      <button class="btn_ai-generated" disabled={!session.canExport} onclick={() => session.exportAnimation()}
        >{session.exporting
          ? t("actions.renderProgress", { frame: session.exporting.frame, frames: session.exporting.frames })
          : t("actions.render", { format: session.exportFormat })}</button
      >
      <span class="tooltip__content_ai-generated"
        >{t("actions.renderTitle", { format: session.exportFormat })}</span
      >
    </span>
    <button
      class="btn_ai-generated"
      aria-expanded={panel.exportOpen}
      title={panel.exportOpen ? t("actions.hideExportSettings") : t("actions.exportSettingsTitle")}
      onclick={() => (panel.exportOpen = !panel.exportOpen)}>{panel.exportOpen ? "▴" : "▾"}</button
    >
  </div>
  {#if panel.exportOpen}
    {@const locked = session.exporting !== null}
    {@const settings = panel.settings}
    <fieldset class="frame export-settings">
      <legend><h6>{t("actions.export")}</h6></legend>
      <label class="param">
        <span class="param__label field__label_ai-generated">{t("actions.format")}</span>
        <select
          class="select_ai-generated input-sm_ai-generated"
          value={session.exportFormat}
          disabled={locked}
          onchange={({ currentTarget }) => panel.set({ format: currentTarget.value as AnimationFormat })}
        >
          {#each ANIMATION_FORMATS as format (format)}
            <option value={format}>{format}</option>
          {/each}
        </select>
      </label>
      <label class="param">
        <span class="param__label field__label_ai-generated">{t("actions.loop")}</span>
        <select
          class="select_ai-generated input-sm_ai-generated"
          value={panel.loopMode}
          disabled={locked}
          onchange={panel.onloopmode}
        >
          <option value="default">{session.exportFormat === "gif" ? t("actions.forever") : t("actions.once")}</option>
          <option value="reps">{t("actions.reps")}</option>
          <option value="seconds">{t("actions.seconds")}</option>
        </select>
      </label>
      {#if settings.loop && "reps" in settings.loop}
        {@const { reps } = settings.loop}
        <label class="param">
          <span class="param__label field__label_ai-generated">{t("actions.reps")}</span>
          <input
            class="input_ai-generated input-sm_ai-generated"
            type="number"
            min="1"
            value={reps}
            disabled={locked}
            onchange={panel.numberField(
              () => reps,
              (value) => (Number.isInteger(value) && value >= 1 ? value : null),
              (reps) => panel.set({ loop: { reps } }),
            )}
          />
        </label>
      {:else if settings.loop}
        {@const loop = settings.loop}
        <label class="param">
          <!-- «secs», not «seconds»: the label column is as wide as its longest label (format) — a longer one
               would widen the panel -->
          <span class="param__label field__label_ai-generated" title={t("actions.secsTitle")}>{t("actions.secs")}</span>
          <input
            class="input_ai-generated input-sm_ai-generated"
            type="number"
            step="any"
            min="0"
            value={loop.seconds}
            disabled={locked}
            onchange={panel.numberField(
              () => loop.seconds,
              (value) => (value > 0 ? value : null),
              (seconds) => panel.set({ loop: { ...loop, seconds } }),
            )}
          />
        </label>
        <label
          class="checkbox_ai-generated"
          title={t("actions.wholeCyclesTitle")}
        >
          <input
            type="checkbox"
            checked={loop.wholeCycles !== false}
            disabled={locked}
            onchange={({ currentTarget }) => {
              const { wholeCycles: _, ...rest } = loop;
              panel.set({ loop: currentTarget.checked ? rest : { ...rest, wholeCycles: false } });
            }}
          />
          {t("actions.wholeCycles")}
        </label>
      {/if}
    </fieldset>
  {/if}
  {#if session.exportError}
    <div class="field__error_ai-generated">{session.exportError}</div>
  {/if}
  <!-- the sister asked what the .json is — a hint, the button label stays short -->
  <span class="tooltip_ai-generated tooltip-left">
    <button class="btn_ai-generated" onclick={() => session.exportToast()}>{t("actions.exportToast")}</button>
    <span class="tooltip__content_ai-generated">{t("actions.exportToastHint")}</span>
  </span>
  <span class="tooltip_ai-generated tooltip-left">
    <button class="btn_ai-generated" onclick={panel.onimport}>{t("actions.importToast")}</button>
    <span class="tooltip__content_ai-generated">{t("actions.importToastHint")}</span>
  </span>
  <input bind:this={panel.fileInput} type="file" accept="application/json,.json" hidden onchange={panel.onchange} />
  {#if session.importError}
    <div class="field__error_ai-generated">{session.importError}</div>
  {/if}
  <span class="tooltip_ai-generated tooltip-left">
    <button class="btn_ai-generated" onclick={panel.onclear}>{panel.armed ? t("actions.clearArmed") : t("actions.clear")}</button>
    <span class="tooltip__content_ai-generated">{t("actions.clearHint")}</span>
  </span>
</Panel>
