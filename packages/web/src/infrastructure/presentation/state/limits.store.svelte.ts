import type { ServerConfigPort } from "web/application";
import { t } from "../../localization";
import { countLayers } from "../utils";
import type { Session } from "./editor.store.svelte";

// The caps the server runs with (GET /api/config), read once at start: the editor shows them before the server would
// refuse a render, so the `+` that would go over the cap is off. A config that never arrived leaves no limit — the
// editor works as before and the server still answers error.layer_limit.
export class LimitsState {
  private readonly store: Session;
  readonly configPort: ServerConfigPort;

  private get session(): Session {
    return this.store;
  }

  constructor(session: Session) {
    this.store = session;
    this.configPort = session.serverConfigPort;
  }

  // null — no answer (a server that is down, a broken payload): nothing to enforce here
  renderMaxLayers = $state<number | null>(null);

  // the layers the render counts — the graph as render.store sends it, the groups expanded
  layerCount = $derived(countLayers(this.session.graph.renderGraph));

  canAddLayer = $derived(
    this.renderMaxLayers === null ||
      this.layerCount < this.renderMaxLayers,
  );

  // why the `+` is off; null while it is on
  addLayerTitle = $derived(
    this.renderMaxLayers !== null && this.layerCount >= this.renderMaxLayers
      ? t("layers.limitTitle", { max: this.renderMaxLayers })
      : null,
  );

  // a failed read is a log, not an error on screen: the editor stays usable without the cap
  async load(): Promise<void> {
    try {
      const { renderMaxLayers } = await this.configPort.load();
      this.renderMaxLayers = renderMaxLayers;
    } catch (error) {
      console.error("server config unavailable", error);
    }
  }
}
