import {
  MoveKeyUseCase,
  ParamBoundsOfUseCase,
  RemoveKeyUseCase,
  SetKeyValueUseCase,
  trackParam,
} from "web/application";
import { getEditorSession } from "../state";
import type { ViewNodeOf } from "../state";
import { clampToBounds, keyFrameFits, selectedKeyOf, selectedTrackOf } from "./key-selection.hook";
import { wholeFrom } from "./number-field.hook";
import type { SelectedKey } from "./key-selection.hook";

type Data = ViewNodeOf<"animation">["data"];

// what the key's own row needs of the node it is drawn in: the toast's data and writer, the bound selection
interface KeySettingsProps {
  id: () => string;
  data: () => Data;
  setData: (next: Partial<Data>) => void;
  selected: () => SelectedKey | null;
  select: (next: SelectedKey | null) => void;
}

// The selected key's own row: its frame and value, both typed — the toast takes only a valid one — and remove. The
// value stops at the bounds of the param the track is linked to; a frame on another key is refused.
// `useKeySettings(props)` returns the one instance the markup reads.
export const useKeySettings = (props: KeySettingsProps): KeySettings => new KeySettings(props);

class KeySettings {
  readonly #props: KeySettingsProps;
  readonly #session = getEditorSession();
  readonly #moveKey = new MoveKeyUseCase();
  readonly #paramBoundsOf = new ParamBoundsOfUseCase();
  readonly #removeKey = new RemoveKeyUseCase();
  readonly #setKeyValue = new SetKeyValueUseCase();

  constructor(props: KeySettingsProps) {
    this.#props = props;
  }

  get locked() {
    return this.#session.animationLocked;
  }
  get selected() {
    return this.#props.selected();
  }
  get selectedTrack() {
    return selectedTrackOf(this.#props.data().tracks, this.selected);
  }
  get selectedKey() {
    return selectedKeyOf(this.selectedTrack, this.selected);
  }
  get selectedBounds() {
    const track = this.selectedTrack;
    const param = track && trackParam(this.#session.nodes, this.#session.edges, this.#props.id(), track.id);
    return param ? this.#paramBoundsOf.execute(this.#session.groups, param.node, param.param) : null;
  }

  // a frame another key of the track holds is refused: a typed number overwrites nothing
  parseKeyFrame = (value: number) => keyFrameFits(this.selectedTrack, this.selected, wholeFrom(0)(value));

  moveSelectedKey = (frame: number) => {
    const selected = this.selected;
    if (!selected) return;
    const tracks = this.#moveKey.execute(this.#props.data().tracks, selected.track, selected.frame, frame);
    if (!tracks) return;
    this.#props.setData({ tracks });
    this.#props.select({ track: selected.track, frame });
  };

  // typed values stop at the bounds of the linked param; an unlinked track has none
  clampToParam = (value: number) => clampToBounds(value, this.selectedBounds);

  setSelectedValue = (value: number) => {
    const selected = this.selected;
    if (selected)
      this.#props.setData({ tracks: this.#setKeyValue.execute(this.#props.data().tracks, selected.track, selected.frame, value) });
  };

  removeSelected = () => {
    const selected = this.selected;
    if (!selected) return;
    this.#props.setData({ tracks: this.#removeKey.execute(this.#props.data().tracks, selected.track, selected.frame) });
    this.#props.select(null);
  };
}
