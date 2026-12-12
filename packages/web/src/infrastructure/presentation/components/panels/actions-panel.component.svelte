<script lang="ts">
  import { Panel } from "@xyflow/svelte";
  import { onDestroy } from "svelte";
  import { ANIMATION_FORMATS } from "@xtc-toaster/contract";
  import type { AnimationFormat, AnimationLoop } from "@xtc-toaster/contract";
  import { t } from "../../../localization";
  import type { Session } from "../../state";

  let { session }: { session: Session } = $props();

  let fileInput: HTMLInputElement;

  const onchange = async ({ currentTarget }: Event & { currentTarget: HTMLInputElement }) => {
    const file = currentTarget.files?.[0];
    // the same file can be picked again (after editing it, or after an error)
    currentTarget.value = "";
    if (file) await session.importToast(file);
  };

  // «clear graph» takes two clicks — no confirm(): the first arms it for a moment, the second clears
  const ARMED_MS = 3000;
  let armed = $state(false);
  let disarm: ReturnType<typeof setTimeout> | undefined;
  const onclear = () => {
    clearTimeout(disarm);
    if (!armed) {
      armed = true;
      disarm = setTimeout(() => (armed = false), ARMED_MS);
      return;
    }
    armed = false;
    session.clearGraph();
  };
  onDestroy(() => clearTimeout(disarm));

  // the export dropdown: open / closed is ui only
  let exportOpen = $state(false);
  let settings = $derived(session.exportSettings);
  const set = (next: Partial<typeof settings>) => {
    const merged = { ...settings, ...next };
    // a field set back to its default leaves the toast
    session.setExportSettings(Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== undefined)));
  };

  // the loop: reps or seconds or neither — the format's default: gif forever, mp4 one cycle
  type LoopMode = "default" | "reps" | "seconds";
  const LOOP_INITIAL = { reps: { reps: 3 }, seconds: { seconds: 15 } } as const satisfies Record<string, AnimationLoop>;
  let loopMode = $derived<LoopMode>(!settings.loop ? "default" : "reps" in settings.loop ? "reps" : "seconds");
  const onloopmode = ({ currentTarget }: Event & { currentTarget: HTMLSelectElement }) => {
    const mode = currentTarget.value as LoopMode;
    set({ loop: mode === "default" ? undefined : LOOP_INITIAL[mode] });
  };

  // a typed number: the toast takes only a valid one, else the field shows the old one back
  const numberField =
    (current: () => number, parse: (value: number) => number | null, apply: (value: number) => void) =>
    ({ currentTarget }: Event & { currentTarget: HTMLInputElement }) => {
      const value = currentTarget.valueAsNumber;
      const parsed = Number.isFinite(value) ? parse(value) : null;
      currentTarget.value = String(parsed ?? current());
      if (parsed !== null) apply(parsed);
    };
</script>

<Panel position="top-right" style="display: flex; flex-direction: column; align-items: stretch; gap: var(--GRID-GAP-4)">
  <div class="history-buttons">
    <button class="btn_ai-generated" title={t("actions.undoTitle")} disabled={!session.canUndo || session.exporting !== null} onclick={() => session.undo()}>{t("actions.undo")}</button>
    <button class="btn_ai-generated" title={t("actions.redoTitle")} disabled={!session.canRedo || session.exporting !== null} onclick={() => session.redo()}>{t("actions.redo")}</button>
  </div>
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
      aria-expanded={exportOpen}
      title={exportOpen ? t("actions.hideExportSettings") : t("actions.exportSettingsTitle")}
      onclick={() => (exportOpen = !exportOpen)}>{exportOpen ? "▴" : "▾"}</button
    >
  </div>
  {#if exportOpen}
    {@const locked = session.exporting !== null}
    <fieldset class="frame export-settings">
      <legend><h6>{t("actions.export")}</h6></legend>
      <label class="param">
        <span class="param__label field__label_ai-generated">{t("actions.format")}</span>
        <select
          class="select_ai-generated input-sm_ai-generated"
          value={session.exportFormat}
          disabled={locked}
          onchange={({ currentTarget }) => set({ format: currentTarget.value as AnimationFormat })}
        >
          {#each ANIMATION_FORMATS as format (format)}
            <option value={format}>{format}</option>
          {/each}
        </select>
      </label>
      <label class="param">
        <span class="param__label field__label_ai-generated">{t("actions.loop")}</span>
        <select class="select_ai-generated input-sm_ai-generated" value={loopMode} disabled={locked} onchange={onloopmode}>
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
            onchange={numberField(
              () => reps,
              (value) => (Number.isInteger(value) && value >= 1 ? value : null),
              (reps) => set({ loop: { reps } }),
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
            onchange={numberField(
              () => loop.seconds,
              (value) => (value > 0 ? value : null),
              (seconds) => set({ loop: { ...loop, seconds } }),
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
              set({ loop: currentTarget.checked ? rest : { ...rest, wholeCycles: false } });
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
    <button class="btn_ai-generated" onclick={() => fileInput.click()}>{t("actions.importToast")}</button>
    <span class="tooltip__content_ai-generated">{t("actions.importToastHint")}</span>
  </span>
  <input bind:this={fileInput} type="file" accept="application/json,.json" hidden {onchange} />
  {#if session.importError}
    <div class="field__error_ai-generated">{session.importError}</div>
  {/if}
  <span class="tooltip_ai-generated tooltip-left">
    <button class="btn_ai-generated" onclick={onclear}>{armed ? t("actions.clearArmed") : t("actions.clear")}</button>
    <span class="tooltip__content_ai-generated">{t("actions.clearHint")}</span>
  </span>
</Panel>
