<script lang="ts">
  import {
    MoveKeyUseCase,
    ParamBoundsOfUseCase,
    RemoveKeyUseCase,
    SetKeyValueUseCase,
    TrackParamUseCase,
  } from "../../../../../application";
  import { t } from "../../../../localization";
  import {
    clampToBounds,
    keyFrameFits,
    numberField,
    selectedKeyOf,
    selectedTrackOf,
    wholeFrom,
    type SelectedKey,
  } from "../../../hooks";
  import { getEditorSession, type ViewNodeOf } from "../../../state";

  // the selected key's own row: its frame and value, both typed — the toast takes only a valid one — and remove.
  // The value stops at the bounds of the param the track is linked to; a frame on another key is refused.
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

  const moveKey = new MoveKeyUseCase();
  const paramBoundsOf = new ParamBoundsOfUseCase();
  const removeKey = new RemoveKeyUseCase();
  const setKeyValue = new SetKeyValueUseCase();
  const trackParam = new TrackParamUseCase();

  const session = getEditorSession();
  let locked = $derived(session.animationLocked);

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

  // a frame another key of the track holds is refused: a typed number overwrites nothing
  const parseKeyFrame = (value: number) =>
    keyFrameFits(selectedTrack, selected, wholeFrom(0)(value));
  const setSelectedValue = (value: number) => {
    if (selected) setData({ tracks: setKeyValue.execute(data.tracks, selected.track, selected.frame, value) });
  };
</script>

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
