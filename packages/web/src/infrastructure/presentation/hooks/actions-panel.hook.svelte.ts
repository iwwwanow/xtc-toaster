import { onDestroy } from "svelte";
import type { AnimationExport, AnimationLoop } from "@xtc-toaster/contract";
import type { Session } from "../state";
import { numberField as typedNumber } from "./number-field.hook";

type LoopMode = "default" | "reps" | "seconds";

// «clear graph» takes two clicks — no confirm(): the first arms it for a moment, the second clears
const ARMED_MS = 3000;
// the loop: reps or seconds or neither — the format's default: gif forever, mp4 one cycle
const LOOP_INITIAL = { reps: { reps: 3 }, seconds: { seconds: 15 } } as const satisfies Record<string, AnimationLoop>;

// The actions panel's behaviour, out of the markup: the armed clear, the export dropdown and its settings, the toast
// files. `useActionsPanel(session)` returns the one instance the markup reads and binds its file input to.
export const useActionsPanel = (session: Session): ActionsPanel => new ActionsPanel(session);

class ActionsPanel {
  // the import button opens this one — the component binds it (`bind:this`)
  fileInput = $state<HTMLInputElement>();
  armed = $state(false);
  // open / closed is ui only
  exportOpen = $state(false);
  // a typed number: the toast takes only a valid one, else the field shows the old one back
  readonly numberField = typedNumber;

  readonly #session: Session;
  #disarm: ReturnType<typeof setTimeout> | undefined;

  constructor(session: Session) {
    this.#session = session;
    onDestroy(() => clearTimeout(this.#disarm));
  }

  get settings(): AnimationExport {
    return this.#session.exportSettings;
  }

  set = (next: Partial<AnimationExport>) => {
    const merged = { ...this.settings, ...next };
    // a field set back to its default leaves the toast
    this.#session.setExportSettings(
      Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== undefined)),
    );
  };

  get loopMode(): LoopMode {
    const { loop } = this.settings;
    return !loop ? "default" : "reps" in loop ? "reps" : "seconds";
  }

  onloopmode = ({ currentTarget }: Event & { currentTarget: HTMLSelectElement }) => {
    const mode = currentTarget.value as LoopMode;
    this.set({ loop: mode === "default" ? undefined : LOOP_INITIAL[mode] });
  };

  onchange = async ({ currentTarget }: Event & { currentTarget: HTMLInputElement }) => {
    const file = currentTarget.files?.[0];
    // the same file can be picked again (after editing it, or after an error)
    currentTarget.value = "";
    if (file) await this.#session.importToast(file);
  };

  onimport = () => this.fileInput?.click();

  onclear = () => {
    clearTimeout(this.#disarm);
    if (!this.armed) {
      this.armed = true;
      this.#disarm = setTimeout(() => (this.armed = false), ARMED_MS);
      return;
    }
    this.armed = false;
    this.#session.clearGraph();
  };
}
